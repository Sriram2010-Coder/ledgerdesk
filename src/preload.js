const { contextBridge, ipcRenderer } = require('electron');

async function invoke(channel, payload) {
  const result = await ipcRenderer.invoke(channel, payload);
  if (result && result.__ledgerDeskError) {
    throw new Error(result.__ledgerDeskError);
  }
  return result;
}

contextBridge.exposeInMainWorld('ledgerDesk', {
  loadWorkspace: () => invoke('workspace:load'),
  createCompany: (input) => invoke('company:create', input),
  setActiveCompany: (companyId) => invoke('company:set-active', companyId),
  updateCompanyGST: (input) => invoke('company:update-gst', input),
  createLedger: (input) => invoke('ledger:create', input),
  updateLedger: (input) => invoke('ledger:update', input),
  createParty: (input) => invoke('party:create', input),
  updateParty: (input) => invoke('party:update', input),
  createItem: (input) => invoke('item:create', input),
  updateItem: (input) => invoke('item:update', input),
  createStockJournal: (input) => invoke('stock-journal:create', input),
  updateStockJournal: (input) => invoke('stock-journal:update', input),
  createVoucher: (input) => invoke('voucher:create', input),
  createTaxInvoice: (input) => invoke('tax-invoice:create', input),
  createSalesOrder: (input) => invoke('sales-order:create', input),
  cancelSalesOrder: (orderId) => invoke('sales-order:cancel', orderId),
  createFulfillmentDocument: (input) => invoke('fulfillment-document:create', input),
  cancelFulfillmentDocument: (documentId) => invoke('fulfillment-document:cancel', documentId),
  getVoucher: (voucherId) => invoke('voucher:get', voucherId),
  updateVoucher: (input) => invoke('voucher:update', input),
  updateTaxInvoice: (input) => invoke('tax-invoice:update', input),
  settleBill: (input) => invoke('bill:settle', input),
  cancelVoucher: (voucherId) => invoke('voucher:cancel', voucherId),
  getDayBook: (range) => invoke('books:day-book', range),
  getLedgerStatement: (input) => invoke('books:ledger', input),
  getCashBankBook: (input) => invoke('books:cash-bank', input),
  getCashFlowReport: (range) => invoke('reports:cash-flow', range),
  getGstSummary: () => invoke('reports:gst-summary'),
  getBankReconciliation: (input) => invoke('bank-reconciliation:get', input),
  reconcileBankTransaction: (input) => invoke('bank-reconciliation:match', input),
  unlinkBankTransaction: (statementLineId) => invoke('bank-reconciliation:unlink', statementLineId),
  chooseBankStatement: () => invoke('bank-statement:choose-file'),
  importBankStatement: (input) => invoke('bank-statement:import', input),
  saveBackup: () => invoke('backup:save'),
  getSyncInfo: () => invoke('sync:info'),
  onWorkspaceUpdated: (callback) => {
    const listener = (_event, workspace) => callback(workspace);
    ipcRenderer.on('workspace:updated', listener);
    return () => ipcRenderer.removeListener('workspace:updated', listener);
  },
  onSyncDevicesUpdated: (callback) => {
    const listener = (_event, info) => callback(info);
    ipcRenderer.on('sync:devices-updated', listener);
    return () => ipcRenderer.removeListener('sync:devices-updated', listener);
  },
  exportVouchers: () => invoke('vouchers:export'),
  updateVoucherNumbering: (input) => invoke('voucher-numbering:update', input),
  createCostCentre: (input) => invoke('cost-centre:create', input),
  updateCostCentre: (input) => invoke('cost-centre:update', input),
  getCostCentreReport: (input) => invoke('reports:cost-centre', input),
  createBudget: (input) => invoke('budget:create', input),
  getBudgetReport: () => invoke('reports:budget'),
  getComparativeTrialBalance: (input) => invoke('reports:comparative-trial', input),
  getComparativeProfitAndLoss: (input) => invoke('reports:comparative-pl', input),
  createCurrency: (input) => invoke('currency:create', input),
  updateCurrencyRate: (input) => invoke('currency:update-rate', input),
  updateCurrencyDetails: (input) => invoke('currency:update-details', input),
  syncLiveCurrencies: () => invoke('currency:sync-live'),
  createStockGroup: (input) => invoke('stock-group:create', input),
  updateStockGroup: (input) => invoke('stock-group:update', input),
  createRecurringTemplate: (input) => invoke('recurring:create', input),
  toggleRecurringTemplate: (templateId) => invoke('recurring:toggle', templateId),
  processRecurringVouchers: (input) => invoke('recurring:process', input),
  searchVouchers: (input) => invoke('vouchers:search', input),
  getGroupSummary: () => invoke('reports:group-summary'),
  getMonthlySummary: (input) => invoke('reports:monthly-summary', input),
  getAuthSession: () => invoke('auth:get-session'),
  signInEmail: (input) => invoke('auth:sign-in-email', input),
  signUpEmail: (input) => invoke('auth:sign-up-email', input),
  resetPassword: (input) => invoke('auth:reset-password', input),
  signInApple: () => invoke('auth:sign-in-apple'),
  signOut: () => invoke('auth:sign-out'),
  getCloudStatus: () => invoke('cloud:status'),
  uploadToCloud: () => invoke('cloud:upload'),
  downloadFromCloud: () => invoke('cloud:download'),
  checkForUpdates: () => invoke('app:check-update'),
  openUpdateUrl: (url) => invoke('app:open-update', url)
});
