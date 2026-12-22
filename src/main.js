const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { LedgerDatabase } = require('./database');
const { getCurrencyMeta, fetchLiveExchangeRates } = require('./world-currencies');
const { parseCsv } = require('./csv');
const firebaseAuth = require('./firebase-auth');

let database;
let mainWindow;
let syncServer;
const SYNC_PORT = 4789;
const connectedDevices = new Map();
const selectedBankStatements = new Map();

function handle(channel, operation) {
  ipcMain.handle(channel, async (_event, payload) => {
    try {
      return await operation(payload);
    } catch (error) {
      return { __ledgerDeskError: error instanceof Error ? error.message : 'The request failed.' };
    }
  });
}

function activeCompanyId() {
  const state = database.getWorkspaceState();
  if (!state.activeCompany) {
    throw new Error('Create or select a company first.');
  }
  return state.activeCompany.id;
}

function registerHandlers() {
  handle('workspace:load', () => database.getWorkspaceState());
  handle('company:create', (input) => database.createCompany(input));
  handle('company:set-active', (companyId) => database.setActiveCompany(companyId));
  handle('company:update-gst', (input) => database.updateCompanyGST(activeCompanyId(), input));
  handle('ledger:create', (input) => database.createLedger(activeCompanyId(), input));
  handle('ledger:update', (input) => database.updateLedger(activeCompanyId(), input.id, input));
  handle('party:create', (input) => database.createParty(activeCompanyId(), input));
  handle('party:update', (input) => database.updateParty(activeCompanyId(), input.id, input));
  handle('item:create', (input) => database.createItem(activeCompanyId(), input));
  handle('item:update', (input) => database.updateItem(activeCompanyId(), input.id, input));
  handle('stock-journal:create', (input) => database.createStockJournal(activeCompanyId(), input));
  handle('stock-journal:update', (input) => database.updateStockJournal(activeCompanyId(), input.id, input));
  handle('voucher:create', (input) => database.createVoucher(activeCompanyId(), input));
  handle('tax-invoice:create', (input) => database.createTaxInvoice(activeCompanyId(), input));
  handle('sales-order:create', (input) => database.createSalesOrder(activeCompanyId(), input));
  handle('sales-order:cancel', (orderId) => database.cancelSalesOrder(activeCompanyId(), orderId));
  handle('fulfillment-document:create', (input) => database.createFulfillmentDocument(activeCompanyId(), input));
  handle('fulfillment-document:cancel', (documentId) => database.cancelFulfillmentDocument(activeCompanyId(), documentId));
  handle('voucher:get', (voucherId) => database.getVoucher(activeCompanyId(), voucherId));
  handle('voucher:update', (input) => database.updateVoucher(activeCompanyId(), input.id, input));
  handle('tax-invoice:update', (input) => database.updateTaxInvoice(activeCompanyId(), input.id, input));
  handle('bill:settle', (input) => database.createBillSettlement(activeCompanyId(), input));
  handle('voucher:cancel', (voucherId) => database.cancelVoucher(activeCompanyId(), voucherId));
  handle('books:day-book', (range) => database.getDayBook(activeCompanyId(), range));
  handle('books:ledger', (input) => database.getLedgerStatement(activeCompanyId(), input));
  handle('books:cash-bank', (input) => database.getCashBankBook(activeCompanyId(), input));
  handle('reports:cash-flow', (input) => database.getCashFlowReport(activeCompanyId(), input));
  handle('reports:gst-summary', () => database.getGstSummary(activeCompanyId()));
  handle('bank-reconciliation:get', (input) => database.getBankReconciliation(activeCompanyId(), input));
  handle('bank-reconciliation:match', (input) => database.reconcileBankTransaction(activeCompanyId(), input));
  handle('bank-reconciliation:unlink', (statementLineId) => database.unlinkBankTransaction(activeCompanyId(), statementLineId));

  handle('bank-statement:choose-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select bank statement CSV',
      properties: ['openFile'],
      filters: [{ name: 'CSV file', extensions: ['csv'] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const filePath = result.filePaths[0];
    const bytes = fs.readFileSync(filePath);
    if (bytes.length > 20 * 1024 * 1024) throw new Error('Choose a CSV file smaller than 20 MB.');
    let text;
    if (bytes.length > 1 && bytes[0] === 0xff && bytes[1] === 0xfe) text = bytes.subarray(2).toString('utf16le');
    else text = bytes.toString('utf8');
    const records = parseCsv(text);
    if (records.length < 2 || records[0].length < 2) throw new Error('The CSV needs a header row and at least one data row.');
    if (records.length > 50001) throw new Error('Import up to 50,000 bank transactions at a time.');
    const token = randomUUID();
    selectedBankStatements.clear();
    selectedBankStatements.set(token, {
      fileName: path.basename(filePath),
      fileHash: createHash('sha256').update(bytes).digest('hex'),
      headers: records[0].map((value, index) => String(value || '').trim() || 'Column ' + (index + 1)),
      rows: records.slice(1)
    });
    return {
      token,
      fileName: path.basename(filePath),
      headers: records[0].map((value, index) => String(value || '').trim() || 'Column ' + (index + 1)),
      rowCount: records.length - 1,
      preview: records.slice(1, 7)
    };
  });

  handle('bank-statement:import', (input) => {
    const token = String(input?.token || '');
    const selected = selectedBankStatements.get(token);
    if (!selected) throw new Error('Choose the bank statement CSV again before importing.');
    const result = database.importBankStatement(activeCompanyId(), {
      ...input,
      fileName: selected.fileName,
      fileHash: selected.fileHash,
      rows: selected.rows
    });
    selectedBankStatements.delete(token);
    return result;
  });

  handle('backup:save', async () => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save LedgerDesk backup',
      defaultPath: 'LedgerDesk-Backup.sqlite',
      filters: [{ name: 'SQLite database', extensions: ['sqlite', 'db'] }]
    });
    if (result.canceled || !result.filePath) return null;
    database.backupTo(result.filePath);
    return result.filePath;
  });

  handle('sync:info', () => ({
    port: SYNC_PORT,
    listening: Boolean(syncServer && syncServer.listening),
    addresses: localLanAddresses(),
    hostname: os.hostname(),
    connectedCount: connectedDevices.size,
    connectedDevices: Array.from(connectedDevices.values())
  }));

  handle('vouchers:export', async () => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export vouchers',
      defaultPath: 'vouchers.csv',
      filters: [{ name: 'CSV file', extensions: ['csv'] }]
    });
    if (result.canceled || !result.filePath) return null;
    database.exportVouchersCsv(activeCompanyId(), result.filePath);
    return result.filePath;
  });

  handle('voucher-numbering:update', (input) => database.updateVoucherNumbering(activeCompanyId(), input));
  handle('cost-centre:create', (input) => database.createCostCentre(activeCompanyId(), input));
  handle('cost-centre:update', (input) => database.updateCostCentre(activeCompanyId(), input.id, input));
  handle('reports:cost-centre', (input) => database.getCostCentreReport(activeCompanyId(), input));
  handle('budget:create', (input) => database.createBudget(activeCompanyId(), input));
  handle('reports:budget', () => database.getBudgetReport(activeCompanyId()));
  handle('reports:comparative-trial', (input) => database.getComparativeTrialBalance(activeCompanyId(), input));
  handle('reports:comparative-pl', (input) => database.getComparativeProfitAndLoss(activeCompanyId(), input));
  handle('currency:create', (input) => database.createCurrency(activeCompanyId(), input));
  handle('currency:update-rate', (input) => database.updateCurrencyRate(activeCompanyId(), input.id, input.rate));
  handle('currency:update-details', (input) => database.updateCurrencyDetails(activeCompanyId(), input.id, input));
  ipcMain.handle('currency:sync-live', async () => {
    try {
      const companyId = activeCompanyId();
      const workspace = database.getWorkspaceState();
      const baseCode = workspace.activeCompany?.currency || 'INR';
      const live = await fetchLiveExchangeRates(baseCode);
      const result = database.syncLiveCurrencies(companyId, live.rates, getCurrencyMeta);
      return {
        ok: true,
        data: {
          workspace: result.workspace,
          count: result.count,
          base: live.base,
          source: live.source,
          updatedAt: live.updatedAt
        }
      };
    } catch (error) {
      return { ok: false, error: error.message || 'Live currency sync failed.' };
    }
  });
  handle('stock-group:create', (input) => database.createStockGroup(activeCompanyId(), input));
  handle('stock-group:update', (input) => database.updateStockGroup(activeCompanyId(), input.id, input));
  handle('recurring:create', (input) => database.createRecurringTemplate(activeCompanyId(), input));
  handle('recurring:toggle', (templateId) => database.toggleRecurringTemplate(activeCompanyId(), templateId));
  handle('recurring:process', (input) => database.processRecurringVouchers(activeCompanyId(), input?.asAtDate));
  handle('vouchers:search', (input) => database.searchVouchers(activeCompanyId(), input));
  handle('reports:group-summary', () => database.getGroupSummary(activeCompanyId()));
  handle('reports:monthly-summary', (input) => database.getMonthlySummary(activeCompanyId(), input));
  handle('auth:get-session', () => firebaseAuth.getSession());
  handle('auth:sign-in-email', (input) => firebaseAuth.signInWithEmail(input?.email, input?.password));
  handle('auth:sign-up-email', (input) => firebaseAuth.signUpWithEmail(input?.email, input?.password, input?.displayName));
  handle('auth:reset-password', (input) => firebaseAuth.sendPasswordReset(input?.email));
  handle('auth:sign-in-apple', () => firebaseAuth.signInWithApple(mainWindow));
  handle('auth:sign-out', () => firebaseAuth.signOut());
  handle('cloud:status', () => firebaseAuth.cloudGetMetadata());
  handle('cloud:upload', () => {
    const state = database.getWorkspaceState();
    const bytes = Buffer.from(database.database.export());
    return firebaseAuth.cloudUploadDatabase(bytes, state.activeCompany?.name || '');
  });
  handle('cloud:download', async () => {
    const backup = await firebaseAuth.cloudDownloadDatabase();
    const workspace = database.replaceDatabaseBytes(backup.bytes);
    return { workspace, meta: { exists: true, updatedAt: backup.updatedAt, device: backup.device, companyName: backup.companyName, sizeBytes: backup.bytes.length } };
  });
  handle('app:check-update', async () => {
    const currentVersion = app.getVersion();
    const res = await fetch('https://api.github.com/repos/Sriram2010-Coder/ledgerdesk/releases/latest', {
      headers: { 'User-Agent': 'LedgerDesk-Desktop' }
    });
    if (!res.ok) throw new Error('Could not check for updates.');
    const release = await res.json();
    const latestVersion = String(release.tag_name || '').replace(/^v/i, '');
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const platformAsset = process.platform === 'darwin'
      ? assets.find((a) => a.name.includes(`darwin-${process.arch}`)) || assets.find((a) => a.name.includes('darwin'))
      : assets.find((a) => a.name.includes('win32'));
    return {
      currentVersion,
      latestVersion: latestVersion || currentVersion,
      hasUpdate: Boolean(latestVersion && latestVersion !== currentVersion),
      releaseUrl: release.html_url || 'https://github.com/Sriram2010-Coder/ledgerdesk/releases/latest',
      downloadUrl: platformAsset?.browser_download_url || release.html_url || ''
    };
  });
  handle('app:open-update', async (url) => {
    if (url && /^https:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
    return { ok: true };
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1050,
    minHeight: 720,
    show: false,
    backgroundColor: '#1d365d',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    title: 'LedgerDesk',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function localLanAddresses() {
  const interfaces = os.networkInterfaces();
  const preferred = [];
  const other = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const info of list || []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('169.254.')) continue;
      if (/^(en\d+|usb\d+|rndis\d+)/i.test(name) || info.address.startsWith('192.168.') || info.address.startsWith('10.')) {
        preferred.push(info.address);
      } else {
        other.push(info.address);
      }
    }
  }
  return [...new Set([...preferred, ...other])];
}

function recordConnectedDevice(req) {
  const rawIp = String(req.socket?.remoteAddress || '').replace(/^::ffff:/, '');
  if (!rawIp) return;
  const deviceId = String(req.headers['x-device-id'] || rawIp).slice(0, 80);
  const deviceName = String(req.headers['x-device-name'] || 'Mobile / Client').slice(0, 80);
  const via = String(req.headers['x-connection-type'] || (rawIp === '127.0.0.1' ? 'USB Cable' : 'Wi-Fi / LAN')).slice(0, 40);
  const prev = connectedDevices.get(deviceId);
  connectedDevices.set(deviceId, {
    id: deviceId,
    name: deviceName,
    ip: rawIp,
    via,
    lastSeen: new Date().toISOString(),
    syncCount: (prev?.syncCount || 0) + 1
  });
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('sync:devices-updated', {
      port: SYNC_PORT,
      listening: Boolean(syncServer && syncServer.listening),
      addresses: localLanAddresses(),
      hostname: os.hostname(),
      connectedCount: connectedDevices.size,
      connectedDevices: Array.from(connectedDevices.values())
    });
  }
}

function startSyncServer() {
  syncServer = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Device-Id, X-Device-Name, X-Connection-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    recordConnectedDevice(req);
    if (req.method === 'GET' && req.url === '/api/sync/status') {
      const state = database.getWorkspaceState();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        app: 'LedgerDesk',
        version: '1.3.0',
        hostname: os.hostname(),
        activeCompany: state.activeCompany?.name || null,
        companyId: state.activeCompany?.id || null,
        vouchers: state.totals?.vouchers || 0,
        ledgers: state.ledgers?.length || 0,
        addresses: localLanAddresses(),
        port: SYNC_PORT,
        connectedCount: connectedDevices.size,
        connectedDevices: Array.from(connectedDevices.values())
      }));
    }
    if (req.method === 'GET' && req.url === '/api/sync/database') {
      const bytes = Buffer.from(database.database.export());
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': bytes.length
      });
      return res.end(bytes);
    }
    if (req.method === 'POST' && req.url === '/api/sync/voucher') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 1024 * 1024) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          const companyId = payload.companyId || activeCompanyId();
          const state = database.createVoucher(companyId, payload);
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('workspace:updated', state);
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, vouchers: state.totals?.vouchers || 0 }));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'Sync failed' }));
        }
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });
  syncServer.on('error', () => {});
  syncServer.listen(SYNC_PORT, '0.0.0.0');
}

app.whenReady().then(async () => {
  const databasePath = path.join(app.getPath('userData'), 'ledgerdesk.sqlite');
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  database = await LedgerDatabase.open(databasePath);
  registerHandlers();
  startSyncServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (syncServer) syncServer.close();
  if (database) database.close();
});
