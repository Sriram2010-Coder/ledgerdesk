const fs = require('node:fs');
const path = require('node:path');
const initSqlJs = require('sql.js');
const { createHash, randomUUID } = require('node:crypto');

const DEFAULT_LEDGERS = [
  ['Cash', 'Cash-in-Hand'],
  ['Current Account', 'Bank Accounts'],
  ['Owner Capital', 'Capital Account'],
  ['Opening Balance Adjustments', 'Capital Account'],
  ['Sales', 'Sales Accounts'],
  ['Purchases', 'Purchase Accounts'],
  ['Sundry Debtors', 'Current Assets'],
  ['Sundry Creditors', 'Current Liabilities'],
  ['GST Input Credit', 'Duties & Taxes'],
  ['GST Output Payable', 'Duties & Taxes'],
  ['Salary Expense', 'Indirect Expenses'],
  ['Rent Expense', 'Indirect Expenses']
];

const INCOME_GROUPS = new Set(['Sales Accounts', 'Direct Incomes', 'Indirect Incomes']);
const EXPENSE_GROUPS = new Set(['Purchase Accounts', 'Direct Expenses', 'Indirect Expenses']);
const LEDGER_GROUPS = new Set([
  'Bank Accounts', 'Cash-in-Hand', 'Capital Account', 'Current Assets', 'Current Liabilities',
  'Duties & Taxes', 'Direct Expenses', 'Indirect Expenses', 'Direct Incomes', 'Indirect Incomes',
  'Purchase Accounts', 'Sales Accounts', 'Fixed Assets', 'Investments', 'Loans', 'Loans & Advances',
  'Stock-in-Hand', 'Sundry Creditors', 'Sundry Debtors'
]);
const GST_STATES = [
  ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'],
  ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'],
  ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'],
  ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'],
  ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'],
  ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'],
  ['25', 'Daman and Diu (historic)'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['27', 'Maharashtra'], ['28', 'Andhra Pradesh (historic)'], ['29', 'Karnataka'], ['30', 'Goa'],
  ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'],
  ['35', 'Andaman and Nicobar Islands'], ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh']
];
const GST_STATE_CODES = new Set(GST_STATES.map(([code]) => code));
const GST_REGISTRATION_TYPES = new Set(['Unregistered', 'Regular', 'Composition']);
const PARTY_ROLES = new Set(['Customer', 'Supplier', 'Both']);

function asRows(statement) {
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
}

function parseRupees(value) {
  const text = String(value ?? '').trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) throw new Error('Enter a valid amount with up to two decimal places.');
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = text.replace('-', '').split('.');
  const paise = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(paise)) throw new Error('That amount is too large.');
  return negative ? -paise : paise;
}

function parseStatementMoney(value) {
  let text = String(value ?? '').trim();
  if (!text) return 0;
  let sign = 1;
  if (/\(.*\)/.test(text)) {
    sign = -1;
    text = text.replace(/[()]/g, '');
  }
  const suffix = text.match(/\s*(CR|DR)$/i)?.[1]?.toUpperCase();
  if (suffix) {
    sign = suffix === 'DR' ? -1 : 1;
    text = text.replace(/\s*(CR|DR)$/i, '');
  }
  text = text.replace(/INR|₹|,/gi, '').replace(/\s/g, '').replace(/^\+/, '');
  if (suffix || sign < 0) text = text.replace(/^-/, '');
  const amount = parseRupees(text);
  return sign < 0 ? -Math.abs(amount) : amount;
}

function moneyText(paise) {
  const negative = paise < 0 ? '-' : '';
  const absolute = Math.abs(Number(paise));
  return negative + Math.floor(absolute / 100) + '.' + String(absolute % 100).padStart(2, '0');
}

function localDateText(date = new Date()) {
  return String(date.getFullYear()).padStart(4, '0') + '-'
    + String(date.getMonth() + 1).padStart(2, '0') + '-'
    + String(date.getDate()).padStart(2, '0');
}

function isValidISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeBankDate(value) {
  const text = String(value ?? '').trim();
  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (match) {
    const normalized = match[1] + '-' + match[2].padStart(2, '0') + '-' + match[3].padStart(2, '0');
    if (isValidISODate(normalized)) return normalized;
  }
  match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (match) {
    const normalized = match[3] + '-' + match[2].padStart(2, '0') + '-' + match[1].padStart(2, '0');
    if (isValidISODate(normalized)) return normalized;
  }
  match = text.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ,](\d{4})$/);
  if (match) {
    const month = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(match[2].toLowerCase()) + 1;
    const normalized = match[3] + '-' + String(month).padStart(2, '0') + '-' + match[1].padStart(2, '0');
    if (month && isValidISODate(normalized)) return normalized;
  }
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const excelDay = Math.floor(Number(text));
    if (excelDay > 0 && excelDay < 100000) {
      const date = new Date(Date.UTC(1899, 11, 30) + excelDay * 86400000);
      const normalized = date.toISOString().slice(0, 10);
      if (isValidISODate(normalized)) return normalized;
    }
  }
  throw new Error('Use a supported bank statement date (YYYY-MM-DD or DD/MM/YYYY).');
}

function fiscalStartDate(date, month) {
  const year = (date.getMonth() + 1) >= month ? date.getFullYear() : date.getFullYear() - 1;
  return localDateText(new Date(year, month - 1, 1));
}

function normalizeDateRange(input) {
  const from = String(input?.from || '');
  const to = String(input?.to || '');
  if (!isValidISODate(from) || !isValidISODate(to)) throw new Error('Choose a valid start and end date.');
  if (from > to) throw new Error('The start date must be on or before the end date.');
  return { from, to };
}

function validateGstin(value, stateCode, label) {
  const gstin = String(value || '').trim().toUpperCase();
  if (!gstin) return '';
  if (!/^\d{2}[A-Z0-9]{13}$/.test(gstin)) throw new Error(label + ' GSTIN must be 15 letters and digits.');
  if (stateCode && gstin.slice(0, 2) !== stateCode) throw new Error(label + ' GSTIN state code must match the selected state.');
  return gstin;
}

function parseQuantityMilli(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+(\.\d{1,3})?$/.test(text)) throw new Error('Enter a quantity with up to three decimal places.');
  const [whole, fraction = ''] = text.split('.');
  const quantity = Number(whole) * 1000 + Number((fraction + '000').slice(0, 3));
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error('Quantity must be greater than zero and within the supported range.');
  return quantity;
}

function parseNonNegativeQuantityMilli(value, label) {
  const text = String(value ?? '0').trim() || '0';
  if (!/^\d+(\.\d{1,3})?$/.test(text)) throw new Error(label + ' must use up to three decimal places.');
  const [whole, fraction = ''] = text.split('.');
  const quantity = Number(whole) * 1000 + Number((fraction + '000').slice(0, 3));
  if (!Number.isSafeInteger(quantity)) throw new Error(label + ' is outside the supported range.');
  return quantity;
}

function multiplyRounded(left, right, divisor) {
  const result = (BigInt(left) * BigInt(right) + BigInt(divisor) / 2n) / BigInt(divisor);
  const number = Number(result);
  if (!Number.isSafeInteger(number)) throw new Error('The calculated amount is too large.');
  return number;
}

function normalizeTaxInvoiceInput(input) {
  const date = String(input?.date || '');
  if (!isValidISODate(date)) throw new Error('Choose a valid invoice date.');
  const dueDate = String(input?.dueDate || date);
  if (!isValidISODate(dueDate)) throw new Error('Choose a valid bill due date.');
  if (dueDate < date) throw new Error('The bill due date cannot be before the invoice date.');
  const type = String(input?.type || '');
  if (!['Sales', 'Purchase'].includes(type)) throw new Error('Choose a sales or purchase invoice.');
  const partyId = String(input?.partyId || '');
  if (!partyId) throw new Error('Choose a party for this invoice.');
  const placeOfSupplyCode = String(input?.placeOfSupplyCode || '');
  if (!GST_STATE_CODES.has(placeOfSupplyCode)) throw new Error('Choose a valid place-of-supply state.');
  const sourceLines = Array.isArray(input?.lines) ? input.lines : [];
  if (sourceLines.length < 1 || sourceLines.length > 40) throw new Error('An invoice needs between 1 and 40 item lines.');
  const narration = String(input?.narration || '').trim().slice(0, 500);
  const lines = sourceLines.map((line) => {
    const unitRate = parseRupees(line.unitRate || '0');
    const discount = parseRupees(line.discount || '0');
    const trackingNumber = String(line.trackingNumber || '').trim();
    if (trackingNumber.length > 100) throw new Error('Tracking number must be 100 characters or fewer.');
    if (unitRate <= 0 || discount < 0) throw new Error('Enter a positive rate and a non-negative discount.');
    return {
      itemId: String(line.itemId || ''),
      orderLineId: String(line.orderLineId || ''),
      trackingNumber,
      quantityMilli: parseQuantityMilli(line.quantity),
      unitRateMinor: unitRate,
      discountMinor: discount
    };
  });
  return { date, dueDate, type, partyId, placeOfSupplyCode, narration, lines };
}

function normalizeSalesOrderInput(input) {
  const date = String(input?.date || '');
  if (!isValidISODate(date)) throw new Error('Choose a valid order date.');
  const dueDate = String(input?.dueDate || date);
  if (!isValidISODate(dueDate) || dueDate < date) throw new Error('Choose a valid delivery due date on or after the order date.');
  const type = String(input?.type || '');
  if (!['Sales', 'Purchase'].includes(type)) throw new Error('Choose a sales or purchase order.');
  const partyId = String(input?.partyId || '');
  if (!partyId) throw new Error('Choose a customer or supplier for this order.');
  const sourceLines = Array.isArray(input?.lines) ? input.lines : [];
  if (sourceLines.length < 1 || sourceLines.length > 40) throw new Error('An order needs between 1 and 40 item lines.');
  const lines = sourceLines.map((line) => {
    const unitRateMinor = parseRupees(line.unitRate || '0');
    if (unitRateMinor <= 0) throw new Error('Enter a positive rate for every order line.');
    return {
      itemId: String(line.itemId || ''),
      quantityMilli: parseQuantityMilli(line.quantity),
      unitRateMinor
    };
  });
  return { date, dueDate, type, partyId, narration: String(input?.narration || '').trim().slice(0, 500), lines };
}

function normalizeFulfillmentDocumentInput(input) {
  const kind = String(input?.kind || '');
  if (!['Delivery Note', 'Receipt Note'].includes(kind)) throw new Error('Choose a Delivery Note or Receipt Note.');
  const type = kind === 'Delivery Note' ? 'Sales' : 'Purchase';
  const date = String(input?.date || '');
  if (!isValidISODate(date)) throw new Error('Choose a valid document date.');
  const partyId = String(input?.partyId || '');
  if (!partyId) throw new Error('Choose a customer or supplier for this document.');
  const trackingNumber = String(input?.trackingNumber || '').trim();
  if (trackingNumber.length > 100) throw new Error('Tracking number must be 100 characters or fewer.');
  const sourceLines = Array.isArray(input?.lines) ? input.lines : [];
  if (sourceLines.length < 1 || sourceLines.length > 40) throw new Error('A document needs between 1 and 40 item lines.');
  const lines = sourceLines.map((line) => {
    const unitRateMinor = parseRupees(line.unitRate || '0');
    if (unitRateMinor <= 0) throw new Error('Enter a positive rate for every item line.');
    return {
      itemId: String(line.itemId || ''),
      orderLineId: String(line.orderLineId || ''),
      quantityMilli: parseQuantityMilli(line.quantity),
      unitRateMinor
    };
  });
  return {
    kind, type, date, partyId, orderId: String(input?.orderId || ''), trackingNumber,
    narration: String(input?.narration || '').trim().slice(0, 500), lines
  };
}

function normalizeStockJournalInput(input) {
  const date = String(input?.date || '');
  if (!isValidISODate(date)) throw new Error('Choose a valid Stock Journal date.');
  const narration = String(input?.narration || '').trim().slice(0, 500);
  const sourceLines = Array.isArray(input?.lines) ? input.lines : [];
  if (sourceLines.length < 1 || sourceLines.length > 40) throw new Error('A Stock Journal needs between 1 and 40 item lines.');
  const lines = sourceLines.map((line, index) => {
    const itemId = String(line?.itemId || '');
    const direction = String(line?.direction || '');
    if (!itemId) throw new Error('Choose an item for every Stock Journal line.');
    if (!['Increase', 'Decrease'].includes(direction)) throw new Error('Choose an increase or decrease for every item line.');
    const quantityMilli = parseQuantityMilli(line?.quantity);
    const unitRateMinor = parseRupees(line?.unitRate || '0');
    if (unitRateMinor < 0) throw new Error('Stock adjustment rate cannot be negative.');
    return {
      itemId, direction, quantityMilli, unitRateMinor,
      amountMinor: multiplyRounded(quantityMilli, unitRateMinor, 1000), lineNumber: index + 1
    };
  });
  return { date, narration, lines };
}

const VOUCHER_TYPES = ['Journal', 'Payment', 'Receipt', 'Sales', 'Purchase', 'Contra', 'Credit Note', 'Debit Note'];
const DEFAULT_VOUCHER_PREFIXES = {
  Journal: 'JRN',
  Payment: 'PMT',
  Receipt: 'RCT',
  Sales: 'SAL',
  Purchase: 'PUR',
  Contra: 'CNT',
  'Credit Note': 'CRN',
  'Debit Note': 'DRN',
  'Stock Journal': 'SJ'
};
const RECURRING_FREQUENCIES = new Set(['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly']);

function advanceDateByFrequency(dateText, frequency) {
  const date = new Date(dateText + 'T00:00:00Z');
  if (frequency === 'Daily') date.setUTCDate(date.getUTCDate() + 1);
  else if (frequency === 'Weekly') date.setUTCDate(date.getUTCDate() + 7);
  else if (frequency === 'Monthly') date.setUTCMonth(date.getUTCMonth() + 1);
  else if (frequency === 'Quarterly') date.setUTCMonth(date.getUTCMonth() + 3);
  else if (frequency === 'Yearly') date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function normalizeVoucherInput(input) {
  const date = String(input?.date || '');
  const parsedDate = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error('Choose a valid voucher date.');
  }
  const type = String(input?.type || '').trim();
  if (!VOUCHER_TYPES.includes(type)) throw new Error('Choose a supported voucher type.');
  const narration = String(input?.narration || '').trim().slice(0, 500);
  const sourceLines = Array.isArray(input?.lines) ? input.lines : [];
  if (sourceLines.length < 2 || sourceLines.length > 40) throw new Error('A voucher needs between 2 and 40 lines.');
  const lines = sourceLines.map((line) => {
    const debit = parseRupees(line.debit || '0');
    const credit = parseRupees(line.credit || '0');
    if ((debit > 0) === (credit > 0) || debit < 0 || credit < 0) throw new Error('Each line must have either a debit or a credit amount.');
    return { ledgerId: String(line.ledgerId || ''), debit, credit, costCentreId: line.costCentreId ? String(line.costCentreId) : null };
  });
  const debitTotal = lines.reduce((total, line) => total + line.debit, 0);
  const creditTotal = lines.reduce((total, line) => total + line.credit, 0);
  if (!Number.isSafeInteger(debitTotal) || !Number.isSafeInteger(creditTotal)) throw new Error('The voucher total is too large.');
  if (debitTotal !== creditTotal) throw new Error('The voucher is out of balance. Total debits must equal total credits.');
  return { date, type, narration, lines, debitTotal, creditTotal };
}

class LedgerDatabase {
  constructor(database, filePath) {
    this.database = database;
    this.filePath = filePath;
  }

  static async open(filePath) {
    const wasmPath = path.join(path.dirname(require.resolve('sql.js')), 'sql-wasm.wasm');
    const SQL = await initSqlJs({ wasmBinary: fs.readFileSync(wasmPath) });
    const database = fs.existsSync(filePath)
      ? new SQL.Database(fs.readFileSync(filePath))
      : new SQL.Database();
    const store = new LedgerDatabase(database, filePath);
    store.SQL = SQL;
    store.migrate();
    return store;
  }

  replaceDatabaseBytes(bytes) {
    this.database.close();
    this.database = new this.SQL.Database(new Uint8Array(bytes));
    this.migrate();
    return this.getWorkspaceState();
  }

  migrate() {
    this.database.run(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, country TEXT NOT NULL DEFAULT 'IN',
        currency TEXT NOT NULL DEFAULT 'INR', fiscal_start_month INTEGER NOT NULL DEFAULT 4,
        books_start_date TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ledgers (
        id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL, group_name TEXT NOT NULL,
        opening_debit_minor INTEGER NOT NULL DEFAULT 0,
        opening_credit_minor INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE(company_id, name)
      );
      CREATE TABLE IF NOT EXISTS vouchers (
        id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        number INTEGER NOT NULL, date TEXT NOT NULL, due_date TEXT, type TEXT NOT NULL,
        narration TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Posted',
        cancelled_at TEXT, created_at TEXT NOT NULL, UNIQUE(company_id, number)
      );
      CREATE TABLE IF NOT EXISTS voucher_lines (
        id TEXT PRIMARY KEY, voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        debit_minor INTEGER NOT NULL DEFAULT 0 CHECK(debit_minor >= 0),
        credit_minor INTEGER NOT NULL DEFAULT 0 CHECK(credit_minor >= 0),
        CHECK((debit_minor > 0 AND credit_minor = 0) OR (credit_minor > 0 AND debit_minor = 0))
      );
      CREATE INDEX IF NOT EXISTS vouchers_company_date ON vouchers(company_id, date DESC);
      CREATE INDEX IF NOT EXISTS voucher_lines_voucher ON voucher_lines(voucher_id);
      CREATE TABLE IF NOT EXISTS voucher_events (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id),
        voucher_id TEXT NOT NULL REFERENCES vouchers(id),
        event_type TEXT NOT NULL,
        details_json TEXT NOT NULL DEFAULT '{}',
        occurred_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS voucher_events_voucher ON voucher_events(voucher_id, occurred_at);
    `);
    const ledgerColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(ledgers)')).map((column) => column.name));
    if (!ledgerColumns.has('opening_debit_minor')) this.database.run('ALTER TABLE ledgers ADD COLUMN opening_debit_minor INTEGER NOT NULL DEFAULT 0');
    if (!ledgerColumns.has('opening_credit_minor')) this.database.run('ALTER TABLE ledgers ADD COLUMN opening_credit_minor INTEGER NOT NULL DEFAULT 0');
    const voucherColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(vouchers)')).map((column) => column.name));
    if (!voucherColumns.has('status')) this.database.run("ALTER TABLE vouchers ADD COLUMN status TEXT NOT NULL DEFAULT 'Posted'");
    if (!voucherColumns.has('cancelled_at')) this.database.run('ALTER TABLE vouchers ADD COLUMN cancelled_at TEXT');
    const companyColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(companies)')).map((column) => column.name));
    if (!companyColumns.has('books_start_date')) this.database.run("ALTER TABLE companies ADD COLUMN books_start_date TEXT NOT NULL DEFAULT ''");
    const companyAdditions = {
      state_code: "TEXT NOT NULL DEFAULT ''",
      address: "TEXT NOT NULL DEFAULT ''",
      gstin: "TEXT NOT NULL DEFAULT ''",
      gst_registration_type: "TEXT NOT NULL DEFAULT 'Unregistered'"
    };
    for (const [column, definition] of Object.entries(companyAdditions)) {
      if (!companyColumns.has(column)) this.database.run('ALTER TABLE companies ADD COLUMN ' + column + ' ' + definition);
    }
    const voucherAdditions = {
      due_date: 'TEXT',
      party_id: 'TEXT',
      place_of_supply_code: 'TEXT',
      seller_snapshot_json: "TEXT NOT NULL DEFAULT '{}'",
      party_snapshot_json: "TEXT NOT NULL DEFAULT '{}'",
      taxable_minor: 'INTEGER NOT NULL DEFAULT 0',
      tax_minor: 'INTEGER NOT NULL DEFAULT 0',
      total_minor: 'INTEGER NOT NULL DEFAULT 0'
    };
    for (const [column, definition] of Object.entries(voucherAdditions)) {
      if (!voucherColumns.has(column)) this.database.run('ALTER TABLE vouchers ADD COLUMN ' + column + ' ' + definition);
    }
    if (!voucherColumns.has('voucher_code')) this.database.run("ALTER TABLE vouchers ADD COLUMN voucher_code TEXT NOT NULL DEFAULT ''");
    this.database.run(`
      CREATE TABLE IF NOT EXISTS voucher_numbering (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        voucher_type TEXT NOT NULL,
        prefix TEXT NOT NULL,
        next_number INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        UNIQUE(company_id, voucher_type)
      );
      CREATE TABLE IF NOT EXISTS cost_centres (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        parent_id TEXT REFERENCES cost_centres(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        UNIQUE(company_id, name)
      );
      CREATE TABLE IF NOT EXISTS cost_allocations (
        id TEXT PRIMARY KEY,
        voucher_line_id TEXT NOT NULL REFERENCES voucher_lines(id) ON DELETE CASCADE,
        cost_centre_id TEXT NOT NULL REFERENCES cost_centres(id) ON DELETE CASCADE,
        amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
        UNIQUE(voucher_line_id, cost_centre_id)
      );
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
        cost_centre_id TEXT REFERENCES cost_centres(id) ON DELETE SET NULL,
        period_from TEXT NOT NULL,
        period_to TEXT NOT NULL,
        amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0),
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS currencies (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        symbol TEXT NOT NULL,
        decimal_places INTEGER NOT NULL DEFAULT 2,
        is_base INTEGER NOT NULL DEFAULT 0,
        exchange_rate_bp INTEGER NOT NULL DEFAULT 10000,
        created_at TEXT NOT NULL,
        UNIQUE(company_id, code)
      );
      CREATE TABLE IF NOT EXISTS stock_groups (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        parent_id TEXT REFERENCES stock_groups(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        UNIQUE(company_id, name)
      );
      CREATE TABLE IF NOT EXISTS recurring_templates (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        voucher_type TEXT NOT NULL,
        template_json TEXT NOT NULL,
        frequency TEXT NOT NULL CHECK(frequency IN ('Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly')),
        next_due_date TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        UNIQUE(company_id, name)
      );
    `);
    this.database.run("CREATE TABLE IF NOT EXISTS parties (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL, gstin TEXT NOT NULL DEFAULT '', registration_type TEXT NOT NULL DEFAULT 'Unregistered', state_code TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', credit_days INTEGER NOT NULL DEFAULT 30, ledger_id TEXT NOT NULL REFERENCES ledgers(id), created_at TEXT NOT NULL, UNIQUE(company_id, name))");
    const partyColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(parties)')).map((column) => column.name));
    if (!partyColumns.has('credit_days')) this.database.run('ALTER TABLE parties ADD COLUMN credit_days INTEGER NOT NULL DEFAULT 30');
    this.database.run("CREATE TABLE IF NOT EXISTS inventory_items (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE, name TEXT NOT NULL, kind TEXT NOT NULL, hsn_sac TEXT NOT NULL, unit TEXT NOT NULL, gst_rate_bp INTEGER NOT NULL DEFAULT 0, unit_rate_minor INTEGER NOT NULL DEFAULT 0, opening_quantity_milli INTEGER NOT NULL DEFAULT 0, opening_value_minor INTEGER NOT NULL DEFAULT 0, reorder_quantity_milli INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, UNIQUE(company_id, name))");
    const itemColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(inventory_items)')).map((column) => column.name));
    if (!itemColumns.has('opening_quantity_milli')) this.database.run('ALTER TABLE inventory_items ADD COLUMN opening_quantity_milli INTEGER NOT NULL DEFAULT 0');
    if (!itemColumns.has('opening_value_minor')) this.database.run('ALTER TABLE inventory_items ADD COLUMN opening_value_minor INTEGER NOT NULL DEFAULT 0');
    if (!itemColumns.has('reorder_quantity_milli')) this.database.run('ALTER TABLE inventory_items ADD COLUMN reorder_quantity_milli INTEGER NOT NULL DEFAULT 0');
    if (!itemColumns.has('stock_group_id')) this.database.run('ALTER TABLE inventory_items ADD COLUMN stock_group_id TEXT REFERENCES stock_groups(id) ON DELETE SET NULL');
    this.database.run("CREATE TABLE IF NOT EXISTS sales_orders (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE, type TEXT NOT NULL CHECK(type IN ('Sales', 'Purchase')), number INTEGER NOT NULL, date TEXT NOT NULL, due_date TEXT NOT NULL, party_id TEXT NOT NULL REFERENCES parties(id), party_snapshot_json TEXT NOT NULL, narration TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Cancelled')), cancelled_at TEXT, created_at TEXT NOT NULL, UNIQUE(company_id, type, number))");
    this.database.run("CREATE TABLE IF NOT EXISTS sales_order_lines (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES inventory_items(id), line_number INTEGER NOT NULL, item_name TEXT NOT NULL, hsn_sac TEXT NOT NULL, unit TEXT NOT NULL, quantity_milli INTEGER NOT NULL CHECK(quantity_milli > 0), unit_rate_minor INTEGER NOT NULL CHECK(unit_rate_minor > 0), gst_rate_bp INTEGER NOT NULL DEFAULT 0)");
    this.database.run('CREATE INDEX IF NOT EXISTS sales_order_lines_order ON sales_order_lines(order_id, line_number)');
    this.database.run("CREATE TABLE IF NOT EXISTS fulfillment_documents (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('Delivery Note', 'Receipt Note')), type TEXT NOT NULL CHECK(type IN ('Sales', 'Purchase')), number INTEGER NOT NULL, date TEXT NOT NULL, tracking_number TEXT NOT NULL DEFAULT '', order_id TEXT REFERENCES sales_orders(id), party_id TEXT NOT NULL REFERENCES parties(id), party_snapshot_json TEXT NOT NULL DEFAULT '{}', narration TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Posted' CHECK(status IN ('Posted', 'Cancelled')), cancelled_at TEXT, created_at TEXT NOT NULL, UNIQUE(company_id, kind, number))");
    this.database.run("CREATE TABLE IF NOT EXISTS fulfillment_document_lines (id TEXT PRIMARY KEY, document_id TEXT NOT NULL REFERENCES fulfillment_documents(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES inventory_items(id), line_number INTEGER NOT NULL, item_name TEXT NOT NULL, hsn_sac TEXT NOT NULL, unit TEXT NOT NULL, quantity_milli INTEGER NOT NULL CHECK(quantity_milli > 0), unit_rate_minor INTEGER NOT NULL CHECK(unit_rate_minor > 0), gst_rate_bp INTEGER NOT NULL DEFAULT 0, amount_minor INTEGER NOT NULL CHECK(amount_minor > 0), order_line_id TEXT REFERENCES sales_order_lines(id))");
    this.database.run('CREATE INDEX IF NOT EXISTS fulfillment_documents_company_date ON fulfillment_documents(company_id, date DESC)');
    this.database.run('CREATE INDEX IF NOT EXISTS fulfillment_document_lines_document ON fulfillment_document_lines(document_id, line_number)');
    this.database.run('CREATE INDEX IF NOT EXISTS fulfillment_document_lines_order_line ON fulfillment_document_lines(order_line_id)');
    this.database.run("CREATE TABLE IF NOT EXISTS tax_invoice_lines (id TEXT PRIMARY KEY, voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES inventory_items(id), line_number INTEGER NOT NULL, item_name TEXT NOT NULL, hsn_sac TEXT NOT NULL, unit TEXT NOT NULL, quantity_milli INTEGER NOT NULL, unit_rate_minor INTEGER NOT NULL, discount_minor INTEGER NOT NULL, taxable_minor INTEGER NOT NULL, gst_rate_bp INTEGER NOT NULL, cgst_minor INTEGER NOT NULL DEFAULT 0, sgst_minor INTEGER NOT NULL DEFAULT 0, igst_minor INTEGER NOT NULL DEFAULT 0)");
    const invoiceLineColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(tax_invoice_lines)')).map((column) => column.name));
    if (!invoiceLineColumns.has('order_line_id')) this.database.run('ALTER TABLE tax_invoice_lines ADD COLUMN order_line_id TEXT REFERENCES sales_order_lines(id)');
    if (!invoiceLineColumns.has('tracking_number')) this.database.run("ALTER TABLE tax_invoice_lines ADD COLUMN tracking_number TEXT NOT NULL DEFAULT ''");
    this.database.run('CREATE INDEX IF NOT EXISTS tax_invoice_lines_voucher ON tax_invoice_lines(voucher_id, line_number)');
    this.database.run('CREATE INDEX IF NOT EXISTS tax_invoice_lines_order_line ON tax_invoice_lines(order_line_id)');
    this.database.run("CREATE TABLE IF NOT EXISTS stock_journal_lines (id TEXT PRIMARY KEY, voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES inventory_items(id), line_number INTEGER NOT NULL, direction TEXT NOT NULL CHECK(direction IN ('Increase', 'Decrease')), quantity_milli INTEGER NOT NULL CHECK(quantity_milli > 0), unit_rate_minor INTEGER NOT NULL CHECK(unit_rate_minor >= 0), amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0))");
    this.database.run('CREATE INDEX IF NOT EXISTS stock_journal_lines_voucher ON stock_journal_lines(voucher_id, line_number)');
    this.database.run("CREATE TABLE IF NOT EXISTS bill_settlements (id TEXT PRIMARY KEY, bill_voucher_id TEXT NOT NULL REFERENCES vouchers(id), settlement_voucher_id TEXT NOT NULL REFERENCES vouchers(id), amount_minor INTEGER NOT NULL CHECK(amount_minor > 0), created_at TEXT NOT NULL)");
    this.database.run('CREATE INDEX IF NOT EXISTS bill_settlements_bill ON bill_settlements(bill_voucher_id)');
    this.database.run("CREATE TABLE IF NOT EXISTS bank_statement_imports (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE, ledger_id TEXT NOT NULL REFERENCES ledgers(id), file_name TEXT NOT NULL, file_hash TEXT NOT NULL, imported_at TEXT NOT NULL, row_count INTEGER NOT NULL DEFAULT 0, UNIQUE(company_id, ledger_id, file_hash))");
    this.database.run("CREATE TABLE IF NOT EXISTS bank_statement_lines (id TEXT PRIMARY KEY, import_id TEXT NOT NULL REFERENCES bank_statement_imports(id) ON DELETE CASCADE, ledger_id TEXT NOT NULL REFERENCES ledgers(id), line_number INTEGER NOT NULL, date TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', reference TEXT NOT NULL DEFAULT '', amount_minor INTEGER NOT NULL, fingerprint TEXT NOT NULL, occurrence_number INTEGER NOT NULL, UNIQUE(ledger_id, fingerprint, occurrence_number))");
    this.database.run('CREATE INDEX IF NOT EXISTS bank_statement_lines_ledger_date ON bank_statement_lines(ledger_id, date)');
    this.database.run("CREATE TABLE IF NOT EXISTS bank_reconciliation_matches (id TEXT PRIMARY KEY, statement_line_id TEXT NOT NULL UNIQUE REFERENCES bank_statement_lines(id) ON DELETE CASCADE, voucher_line_id TEXT NOT NULL UNIQUE REFERENCES voucher_lines(id) ON DELETE CASCADE, match_type TEXT NOT NULL DEFAULT 'Manual', matched_at TEXT NOT NULL)");
    const bankMatchColumns = new Set(asRows(this.database.prepare('PRAGMA table_info(bank_reconciliation_matches)')).map((column) => column.name));
    if (!bankMatchColumns.has('match_type')) this.database.run("ALTER TABLE bank_reconciliation_matches ADD COLUMN match_type TEXT NOT NULL DEFAULT 'Manual'");
    this.database.run('CREATE INDEX IF NOT EXISTS bank_reconciliation_matches_voucher_line ON bank_reconciliation_matches(voucher_line_id)');
    const legacyCompanies = asRows(this.database.prepare(
      "SELECT id, created_at, fiscal_start_month FROM companies WHERE books_start_date = ''"
    ));
    for (const company of legacyCompanies) {
      const createdAt = new Date(company.created_at);
      const startingMonth = Number(company.fiscal_start_month || 4);
      const fiscalStart = fiscalStartDate(Number.isNaN(createdAt.getTime()) ? new Date() : createdAt, startingMonth);
      const earliestVoucher = asRows(this.database.prepare(
        'SELECT MIN(date) AS first_date FROM vouchers WHERE company_id = ?',
        [company.id]
      ))[0]?.first_date;
      const booksStartDate = isValidISODate(earliestVoucher) && earliestVoucher < fiscalStart ? earliestVoucher : fiscalStart;
      this.database.run('UPDATE companies SET books_start_date = ? WHERE id = ?', [booksStartDate, company.id]);
    }
    const allCompanies = asRows(this.database.prepare('SELECT id, currency FROM companies'));
    for (const company of allCompanies) {
      this.seedCompanyDefaults(company.id, company.currency || 'INR');
    }
    this.persist();
  }

  seedCompanyDefaults(companyId, baseCurrencyCode = 'INR') {
    const now = new Date().toISOString();
    for (const [voucherType, prefix] of Object.entries(DEFAULT_VOUCHER_PREFIXES)) {
      const existing = asRows(this.database.prepare(
        'SELECT id FROM voucher_numbering WHERE company_id = ? AND voucher_type = ?',
        [companyId, voucherType]
      ));
      if (!existing.length) {
        const count = Number(asRows(this.database.prepare(
          'SELECT COUNT(*) AS count FROM vouchers WHERE company_id = ? AND type = ?',
          [companyId, voucherType]
        ))[0].count || 0);
        this.database.run(
          'INSERT INTO voucher_numbering (id, company_id, voucher_type, prefix, next_number, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [randomUUID(), companyId, voucherType, prefix, count + 1, now]
        );
      }
    }
    const baseCurrency = asRows(this.database.prepare(
      'SELECT id FROM currencies WHERE company_id = ? AND is_base = 1',
      [companyId]
    ));
    if (!baseCurrency.length) {
      const code = String(baseCurrencyCode || 'INR').toUpperCase();
      this.database.run(
        'INSERT OR IGNORE INTO currencies (id, company_id, code, name, symbol, decimal_places, is_base, exchange_rate_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [randomUUID(), companyId, code, code === 'INR' ? 'Indian Rupee' : code, code === 'INR' ? '₹' : code, 2, 1, 10000, now]
      );
    }
  }

  allocateVoucherCode(companyId, voucherType) {
    this.seedCompanyDefaults(companyId);
    const series = asRows(this.database.prepare(
      'SELECT id, prefix, next_number FROM voucher_numbering WHERE company_id = ? AND voucher_type = ?',
      [companyId, voucherType]
    ))[0];
    if (!series) return '';
    const code = series.prefix + '-' + String(series.next_number).padStart(4, '0');
    this.database.run(
      'UPDATE voucher_numbering SET next_number = next_number + 1 WHERE id = ?',
      [series.id]
    );
    return code;
  }

  persist() {
    const bytes = Buffer.from(this.database.export());
    const temporary = this.filePath + '.tmp';
    fs.writeFileSync(temporary, bytes);
    try {
      fs.renameSync(temporary, this.filePath);
    } catch (error) {
      if (process.platform !== 'win32') throw error;
      if (fs.existsSync(this.filePath)) fs.unlinkSync(this.filePath);
      fs.renameSync(temporary, this.filePath);
    }
  }

  mutate(operation) {
    const before = Buffer.from(this.database.export());
    this.database.run('BEGIN');
    try {
      const result = operation();
      this.database.run('COMMIT');
      try {
        this.persist();
      } catch (error) {
        this.database.close();
        const Database = this.database.constructor;
        this.database = new Database(before);
        this.database.run('PRAGMA foreign_keys = ON');
        throw error;
      }
      return result;
    } catch (error) {
      try { this.database.run('ROLLBACK'); } catch {}
      throw error;
    }
  }

  getStockDocumentTotals(companyId, asAtDate) {
    const purchaseRows = asRows(this.database.prepare(`
      SELECT item_id, tracking_key,
        SUM(invoice_quantity_milli) AS invoice_quantity_milli,
        SUM(invoice_value_minor) AS invoice_value_minor,
        SUM(receipt_quantity_milli) AS receipt_quantity_milli,
        SUM(receipt_value_minor) AS receipt_value_minor
      FROM (
        SELECT il.item_id,
          CASE WHEN TRIM(COALESCE(il.tracking_number, '')) = '' THEN 'INVOICE:' || il.id ELSE 'TRACK:' || TRIM(il.tracking_number) END AS tracking_key,
          il.quantity_milli AS invoice_quantity_milli, il.taxable_minor AS invoice_value_minor, 0 AS receipt_quantity_milli, 0 AS receipt_value_minor
        FROM tax_invoice_lines il JOIN vouchers v ON v.id = il.voucher_id
        WHERE v.company_id = ? AND v.status = ? AND v.type = ? AND v.date <= ?
        UNION ALL
        SELECT fl.item_id,
          CASE WHEN TRIM(COALESCE(fd.tracking_number, '')) = '' THEN 'NOTE:' || fl.id ELSE 'TRACK:' || TRIM(fd.tracking_number) END AS tracking_key,
          0, 0, fl.quantity_milli, fl.amount_minor
        FROM fulfillment_document_lines fl JOIN fulfillment_documents fd ON fd.id = fl.document_id
        WHERE fd.company_id = ? AND fd.status = ? AND fd.kind = ? AND fd.date <= ?
      ) movements GROUP BY item_id, tracking_key
    `, [companyId, 'Posted', 'Purchase', asAtDate, companyId, 'Posted', 'Receipt Note', asAtDate]));
    const purchaseByItem = new Map();
    for (const row of purchaseRows) {
      const invoiceQuantity = Number(row.invoice_quantity_milli || 0);
      const receiptQuantity = Number(row.receipt_quantity_milli || 0);
      const invoiceValue = Number(row.invoice_value_minor || 0);
      const receiptValue = Number(row.receipt_value_minor || 0);
      const trackingLinked = row.tracking_key.startsWith('TRACK:');
      const quantity = trackingLinked ? receiptQuantity : invoiceQuantity + receiptQuantity;
      const billedReceivedQuantity = Math.min(invoiceQuantity, receiptQuantity);
      const billedReceivedValue = invoiceQuantity > 0
        ? multiplyRounded(invoiceValue, billedReceivedQuantity, invoiceQuantity) : 0;
      const unbilledReceiptQuantity = Math.max(receiptQuantity - invoiceQuantity, 0);
      const unbilledReceiptValue = receiptQuantity > 0
        ? multiplyRounded(receiptValue, unbilledReceiptQuantity, receiptQuantity) : 0;
      const totals = purchaseByItem.get(row.item_id) || { quantity: 0, value: 0 };
      totals.quantity += quantity;
      totals.value += trackingLinked ? billedReceivedValue + unbilledReceiptValue : invoiceValue + receiptValue;
      purchaseByItem.set(row.item_id, totals);
    }
    const salesRows = asRows(this.database.prepare(`
      SELECT item_id, tracking_key,
        SUM(invoice_quantity_milli) AS invoice_quantity_milli,
        SUM(delivery_quantity_milli) AS delivery_quantity_milli
      FROM (
        SELECT il.item_id,
          CASE WHEN TRIM(COALESCE(il.tracking_number, '')) = '' THEN 'INVOICE:' || il.id ELSE 'TRACK:' || TRIM(il.tracking_number) END AS tracking_key,
          il.quantity_milli AS invoice_quantity_milli, 0 AS delivery_quantity_milli
        FROM tax_invoice_lines il JOIN vouchers v ON v.id = il.voucher_id
        WHERE v.company_id = ? AND v.status = ? AND v.type = ? AND v.date <= ?
        UNION ALL
        SELECT fl.item_id,
          CASE WHEN TRIM(COALESCE(fd.tracking_number, '')) = '' THEN 'NOTE:' || fl.id ELSE 'TRACK:' || TRIM(fd.tracking_number) END AS tracking_key,
          0, fl.quantity_milli
        FROM fulfillment_document_lines fl JOIN fulfillment_documents fd ON fd.id = fl.document_id
        WHERE fd.company_id = ? AND fd.status = ? AND fd.kind = ? AND fd.date <= ?
      ) movements GROUP BY item_id, tracking_key
    `, [companyId, 'Posted', 'Sales', asAtDate, companyId, 'Posted', 'Delivery Note', asAtDate]));
    const salesByItem = new Map();
    for (const row of salesRows) {
      const trackedDeliveryQuantity = row.tracking_key.startsWith('TRACK:')
        ? Number(row.delivery_quantity_milli || 0)
        : Number(row.invoice_quantity_milli || 0) + Number(row.delivery_quantity_milli || 0);
      salesByItem.set(row.item_id, (salesByItem.get(row.item_id) || 0)
        + trackedDeliveryQuantity);
    }
    return { purchaseByItem, salesByItem };
  }

  getWorkspaceState() {
    const companies = asRows(this.database.prepare('SELECT * FROM companies ORDER BY name'));
    const selected = asRows(this.database.prepare("SELECT value FROM settings WHERE key = 'active_company_id'"));
    const activeCompany = companies.find((company) => company.id === (selected[0] && selected[0].value)) || companies[0] || null;
    if (!activeCompany) {
      return {
        companies, activeCompany: null, ledgers: [], parties: [], items: [], stockSummary: [], openBills: [], orders: [], fulfillmentDocuments: [],
        costCentres: [], currencies: [], stockGroups: [], recurringTemplates: [], voucherNumbering: [], budgets: [],
        gstStates: GST_STATES, recentVouchers: [], trialBalance: [],
        trialBalanceTotals: { debits: 0, credits: 0 }, totals: { vouchers: 0, debits: 0, credits: 0 },
        profitAndLoss: {
          income: [], expenses: [], incomeTotalMinor: 0, expenseTotalMinor: 0, netProfitMinor: 0,
          tradingIncome: [], tradingExpenses: [], tradingIncomeTotalMinor: 0, tradingExpenseTotalMinor: 0, grossProfitMinor: 0,
          indirectIncome: [], indirectExpenses: [], indirectIncomeTotalMinor: 0, indirectExpenseTotalMinor: 0
        },
        balanceSheet: { assets: [], liabilities: [], assetTotalMinor: 0, liabilityTotalMinor: 0, netProfitMinor: 0, differenceMinor: 0 },
        reportRange: { from: null, to: null }
      };
    }
    const today = new Date();
    const asAtDate = localDateText(today);
    const fiscalMonth = Number(activeCompany.fiscal_start_month || 4);
    const fiscalYear = (today.getMonth() + 1) >= fiscalMonth ? today.getFullYear() : today.getFullYear() - 1;
    const fiscalStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
    const reportFrom = activeCompany.books_start_date > fiscalStart ? activeCompany.books_start_date : fiscalStart;
    const ledgers = asRows(this.database.prepare('SELECT id, name, group_name, opening_debit_minor, opening_credit_minor FROM ledgers WHERE company_id = ? ORDER BY name', [activeCompany.id]));
    const parties = asRows(this.database.prepare('SELECT id, name, role, gstin, registration_type, state_code, address, credit_days, ledger_id FROM parties WHERE company_id = ? ORDER BY name', [activeCompany.id]));
    const items = asRows(this.database.prepare('SELECT id, name, kind, hsn_sac, unit, gst_rate_bp, unit_rate_minor, opening_quantity_milli, opening_value_minor, reorder_quantity_milli, stock_group_id FROM inventory_items WHERE company_id = ? ORDER BY name', [activeCompany.id]));
    const stockMovements = this.getStockDocumentTotals(activeCompany.id, asAtDate);
    const stockSummary = asRows(this.database.prepare(`
      SELECT i.id, i.name, i.kind, i.unit, i.opening_quantity_milli, i.opening_value_minor, i.reorder_quantity_milli,
        (SELECT COALESCE(SUM(CASE WHEN s.direction = 'Increase' THEN s.quantity_milli ELSE -s.quantity_milli END), 0)
          FROM stock_journal_lines s JOIN vouchers v ON v.id = s.voucher_id
          WHERE s.item_id = i.id AND v.company_id = i.company_id AND v.status = 'Posted' AND v.date <= ?) AS adjustment_quantity_milli,
        (SELECT COALESCE(SUM(CASE WHEN s.direction = 'Increase' THEN s.amount_minor ELSE -s.amount_minor END), 0)
          FROM stock_journal_lines s JOIN vouchers v ON v.id = s.voucher_id
          WHERE s.item_id = i.id AND v.company_id = i.company_id AND v.status = 'Posted' AND v.date <= ?) AS adjustment_value_minor
      FROM inventory_items i WHERE i.company_id = ? AND i.kind = ? ORDER BY i.name
    `, [asAtDate, asAtDate, activeCompany.id, 'Goods'])).map((row) => {
      const purchaseMovement = stockMovements.purchaseByItem.get(row.id) || { quantity: 0, value: 0 };
      const purchaseQuantity = Number(purchaseMovement.quantity || 0);
      const salesQuantity = Number(stockMovements.salesByItem.get(row.id) || 0);
      row.purchase_quantity_milli = purchaseQuantity;
      row.sales_quantity_milli = salesQuantity;
      row.purchase_value_minor = Number(purchaseMovement.value || 0);
      const openingQuantity = Number(row.opening_quantity_milli || 0);
      const adjustmentQuantity = Number(row.adjustment_quantity_milli || 0);
      const availableQuantity = openingQuantity + purchaseQuantity + adjustmentQuantity;
      const availableValue = Number(row.opening_value_minor || 0)
        + Number(row.purchase_value_minor || 0) + Number(row.adjustment_value_minor || 0);
      const averageUnitCost = availableQuantity > 0 && availableValue > 0
        ? multiplyRounded(availableValue, 1000, availableQuantity)
        : 0;
      const onHandQuantity = availableQuantity - salesQuantity;
      const stockValue = onHandQuantity > 0 && averageUnitCost > 0
        ? multiplyRounded(averageUnitCost, onHandQuantity, 1000)
        : 0;
      return {
        ...row,
        movement_quantity_milli: purchaseQuantity - salesQuantity + adjustmentQuantity,
        on_hand_quantity_milli: onHandQuantity,
        average_unit_cost_minor: averageUnitCost,
        stock_value_minor: stockValue
      };
    });
    const openBills = asRows(this.database.prepare(
      'SELECT v.id, v.number, v.date, COALESCE(v.due_date, v.date) AS due_date, v.type, v.party_id, p.name AS party_name, ' +
      'v.total_minor, p.ledger_id AS party_ledger_id, ' +
      'COALESCE(SUM(CASE WHEN sv.status = ? THEN bs.amount_minor ELSE 0 END), 0) AS settled_minor, ' +
      'v.total_minor - COALESCE(SUM(CASE WHEN sv.status = ? THEN bs.amount_minor ELSE 0 END), 0) AS outstanding_minor, ' +
      'CAST(julianday(?) - julianday(COALESCE(v.due_date, v.date)) AS INTEGER) AS overdue_days ' +
      'FROM vouchers v JOIN parties p ON p.id = v.party_id AND p.company_id = v.company_id ' +
      'LEFT JOIN bill_settlements bs ON bs.bill_voucher_id = v.id ' +
      'LEFT JOIN vouchers sv ON sv.id = bs.settlement_voucher_id AND sv.company_id = v.company_id ' +
      'WHERE v.company_id = ? AND v.status = ? AND v.party_id IS NOT NULL AND v.type IN (?, ?) ' +
      'GROUP BY v.id HAVING outstanding_minor > 0 ORDER BY due_date, v.number',
      ['Posted', 'Posted', asAtDate, activeCompany.id, 'Posted', 'Sales', 'Purchase']
    ));
    const orders = this.getSalesOrders(activeCompany.id);
    const fulfillmentDocuments = this.getFulfillmentDocuments(activeCompany.id);
    const recentVouchers = asRows(this.database.prepare(`
      SELECT v.id, v.number, v.voucher_code, v.date, v.type, v.narration,
        v.status, v.cancelled_at,
        CASE WHEN v.type = 'Stock Journal'
          THEN (SELECT COALESCE(SUM(s.amount_minor), 0) FROM stock_journal_lines s WHERE s.voucher_id = v.id)
          ELSE COALESCE(SUM(l.debit_minor), 0) END AS total_minor,
        COUNT(l.id) + (SELECT COUNT(*) FROM stock_journal_lines s WHERE s.voucher_id = v.id) AS line_count
      FROM vouchers v LEFT JOIN voucher_lines l ON l.voucher_id = v.id
      WHERE v.company_id = ? GROUP BY v.id ORDER BY v.date DESC, v.number DESC
    `, [activeCompany.id]));
    const costCentres = asRows(this.database.prepare(
      'SELECT c.id, c.name, c.parent_id, p.name AS parent_name FROM cost_centres c LEFT JOIN cost_centres p ON p.id = c.parent_id WHERE c.company_id = ? ORDER BY c.name',
      [activeCompany.id]
    ));
    const currencies = asRows(this.database.prepare(
      'SELECT id, code, name, symbol, decimal_places, is_base, exchange_rate_bp FROM currencies WHERE company_id = ? ORDER BY is_base DESC, code',
      [activeCompany.id]
    ));
    const stockGroups = asRows(this.database.prepare(
      'SELECT g.id, g.name, g.parent_id, p.name AS parent_name FROM stock_groups g LEFT JOIN stock_groups p ON p.id = g.parent_id WHERE g.company_id = ? ORDER BY g.name',
      [activeCompany.id]
    ));
    const recurringTemplates = asRows(this.database.prepare(
      'SELECT id, name, voucher_type, template_json, frequency, next_due_date, is_active FROM recurring_templates WHERE company_id = ? ORDER BY next_due_date, name',
      [activeCompany.id]
    ));
    const voucherNumbering = asRows(this.database.prepare(
      'SELECT id, voucher_type, prefix, next_number FROM voucher_numbering WHERE company_id = ? ORDER BY voucher_type',
      [activeCompany.id]
    ));
    const budgets = asRows(this.database.prepare(
      'SELECT b.id, b.name, b.ledger_id, l.name AS ledger_name, b.cost_centre_id, c.name AS cost_centre_name, b.period_from, b.period_to, b.amount_minor FROM budgets b JOIN ledgers l ON l.id = b.ledger_id LEFT JOIN cost_centres c ON c.id = b.cost_centre_id WHERE b.company_id = ? ORDER BY b.period_from DESC, b.name',
      [activeCompany.id]
    ));
    const rawBalances = asRows(this.database.prepare(`
      SELECT a.id, a.name, a.group_name,
        CASE WHEN ? >= ? THEN a.opening_debit_minor ELSE 0 END AS opening_debit_minor,
        CASE WHEN ? >= ? THEN a.opening_credit_minor ELSE 0 END AS opening_credit_minor,
        COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date >= ? AND v.date <= ? THEN l.debit_minor ELSE 0 END), 0) AS activity_debits,
        COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date >= ? AND v.date <= ? THEN l.credit_minor ELSE 0 END), 0) AS activity_credits
      FROM ledgers a LEFT JOIN voucher_lines l ON l.ledger_id = a.id
      LEFT JOIN vouchers v ON v.id = l.voucher_id AND v.company_id = a.company_id
      WHERE a.company_id = ? GROUP BY a.id ORDER BY a.name
    `, [asAtDate, activeCompany.books_start_date, asAtDate, activeCompany.books_start_date, activeCompany.books_start_date, asAtDate, activeCompany.books_start_date, asAtDate, activeCompany.id]));
    const trialBalance = rawBalances.map((row) => {
      const netMinor = Number(row.opening_debit_minor) - Number(row.opening_credit_minor)
        + Number(row.activity_debits) - Number(row.activity_credits);
      return {
        ...row, net_minor: netMinor,
        debits: Math.max(netMinor, 0), credits: Math.max(-netMinor, 0)
      };
    }).filter((row) => row.debits || row.credits);
    const trialBalanceTotals = trialBalance.reduce((total, row) => ({
      debits: total.debits + row.debits, credits: total.credits + row.credits
    }), { debits: 0, credits: 0 });
    const totals = asRows(this.database.prepare(`
      SELECT COUNT(DISTINCT CASE WHEN v.status = 'Posted' AND v.date >= ? AND v.date <= ? THEN v.id END) AS vouchers,
        COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date >= ? AND v.date <= ? THEN l.debit_minor ELSE 0 END), 0) AS debits,
        COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date >= ? AND v.date <= ? THEN l.credit_minor ELSE 0 END), 0) AS credits
      FROM vouchers v LEFT JOIN voucher_lines l ON l.voucher_id = v.id WHERE v.company_id = ?
    `, [activeCompany.books_start_date, asAtDate, activeCompany.books_start_date, asAtDate, activeCompany.books_start_date, asAtDate, activeCompany.id]))[0];
    const periodActivity = asRows(this.database.prepare(
      'SELECT a.id, ' +
      'COALESCE(SUM(CASE WHEN v.status = ? AND v.date BETWEEN ? AND ? THEN l.debit_minor ELSE 0 END), 0) AS debits, ' +
      'COALESCE(SUM(CASE WHEN v.status = ? AND v.date BETWEEN ? AND ? THEN l.credit_minor ELSE 0 END), 0) AS credits ' +
      'FROM ledgers a LEFT JOIN voucher_lines l ON l.ledger_id = a.id ' +
      'LEFT JOIN vouchers v ON v.id = l.voucher_id AND v.company_id = a.company_id ' +
      'WHERE a.company_id = ? GROUP BY a.id',
      ['Posted', reportFrom, asAtDate, 'Posted', reportFrom, asAtDate, activeCompany.id]
    ));
    const periodByLedger = new Map(periodActivity.map((row) => [row.id, row]));
    const income = rawBalances.filter((row) => INCOME_GROUPS.has(row.group_name)).map((row) => ({
      id: row.id, name: row.name, group_name: row.group_name,
      amount_minor: Number(periodByLedger.get(row.id)?.credits || 0) - Number(periodByLedger.get(row.id)?.debits || 0)
    }));
    const expenses = rawBalances.filter((row) => EXPENSE_GROUPS.has(row.group_name)).map((row) => ({
      id: row.id, name: row.name, group_name: row.group_name,
      amount_minor: Number(periodByLedger.get(row.id)?.debits || 0) - Number(periodByLedger.get(row.id)?.credits || 0)
    }));
    const incomeTotalMinor = income.reduce((sum, row) => sum + row.amount_minor, 0);
    const expenseTotalMinor = expenses.reduce((sum, row) => sum + row.amount_minor, 0);
    const netProfitMinor = incomeTotalMinor - expenseTotalMinor;
    const TRADING_INCOME_GROUPS = new Set(['Sales Accounts', 'Direct Incomes']);
    const TRADING_EXPENSE_GROUPS = new Set(['Purchase Accounts', 'Direct Expenses']);
    const tradingIncome = income.filter((r) => TRADING_INCOME_GROUPS.has(r.group_name));
    const tradingExpenses = expenses.filter((r) => TRADING_EXPENSE_GROUPS.has(r.group_name));
    const tradingIncomeTotalMinor = tradingIncome.reduce((s, r) => s + r.amount_minor, 0);
    const tradingExpenseTotalMinor = tradingExpenses.reduce((s, r) => s + r.amount_minor, 0);
    const grossProfitMinor = tradingIncomeTotalMinor - tradingExpenseTotalMinor;
    const indirectIncome = income.filter((r) => !TRADING_INCOME_GROUPS.has(r.group_name));
    const indirectExpenses = expenses.filter((r) => !TRADING_EXPENSE_GROUPS.has(r.group_name));
    const indirectIncomeTotalMinor = indirectIncome.reduce((s, r) => s + r.amount_minor, 0);
    const indirectExpenseTotalMinor = indirectExpenses.reduce((s, r) => s + r.amount_minor, 0);
    const lifetimeIncomeMinor = rawBalances
      .filter((row) => INCOME_GROUPS.has(row.group_name))
      .reduce((sum, row) => sum + Number(row.activity_credits) - Number(row.activity_debits), 0);
    const lifetimeExpenseMinor = rawBalances
      .filter((row) => EXPENSE_GROUPS.has(row.group_name))
      .reduce((sum, row) => sum + Number(row.activity_debits) - Number(row.activity_credits), 0);
    const accumulatedEarningsMinor = lifetimeIncomeMinor - lifetimeExpenseMinor;
    const assets = [];
    const liabilities = [];
    for (const row of trialBalance) {
      if (INCOME_GROUPS.has(row.group_name) || EXPENSE_GROUPS.has(row.group_name)) continue;
      const net = row.net_minor;
      if (net !== 0) {
        const target = net > 0 ? assets : liabilities;
        target.push({ id: row.id, name: row.name, group_name: row.group_name, amount_minor: Math.abs(net) });
      }
    }
    if (accumulatedEarningsMinor) liabilities.push({ id: 'accumulated-result', name: 'Accumulated earnings', group_name: 'Retained earnings', amount_minor: accumulatedEarningsMinor });
    const assetTotalMinor = assets.reduce((sum, row) => sum + row.amount_minor, 0);
    const liabilityTotalMinor = liabilities.reduce((sum, row) => sum + row.amount_minor, 0);
    const profitAndLoss = {
      income, expenses, incomeTotalMinor, expenseTotalMinor, netProfitMinor,
      tradingIncome, tradingExpenses, tradingIncomeTotalMinor, tradingExpenseTotalMinor, grossProfitMinor,
      indirectIncome, indirectExpenses, indirectIncomeTotalMinor, indirectExpenseTotalMinor
    };
    const balanceSheet = {
      assets, liabilities, assetTotalMinor, liabilityTotalMinor, netProfitMinor: accumulatedEarningsMinor,
      differenceMinor: assetTotalMinor - liabilityTotalMinor
    };
    return {
      companies, activeCompany, ledgers, parties, items, stockSummary, openBills, orders, fulfillmentDocuments,
      costCentres, currencies, stockGroups, recurringTemplates, voucherNumbering, budgets,
      gstStates: GST_STATES, recentVouchers, trialBalance, trialBalanceTotals, totals,
      profitAndLoss, balanceSheet, reportRange: { from: reportFrom, to: asAtDate }
    };
  }

  getSalesOrders(companyId) {
    const orders = asRows(this.database.prepare(
      'SELECT o.*, p.name AS party_name FROM sales_orders o JOIN parties p ON p.id = o.party_id AND p.company_id = o.company_id WHERE o.company_id = ? ORDER BY o.date DESC, o.number DESC',
      [companyId]
    ));
    const lines = asRows(this.database.prepare(
      'SELECT l.*, ' +
      '(SELECT COALESCE(SUM(il.quantity_milli), 0) FROM tax_invoice_lines il JOIN vouchers v ON v.id = il.voucher_id ' +
        'WHERE il.order_line_id = l.id AND v.company_id = o.company_id AND v.status = ?) AS invoiced_quantity_milli, ' +
      '(SELECT MIN(NULLIF(il.tracking_number, \'\')) FROM tax_invoice_lines il JOIN vouchers v ON v.id = il.voucher_id ' +
        'WHERE il.order_line_id = l.id AND v.company_id = o.company_id AND v.status = ?) AS invoice_tracking_number, ' +
      '(SELECT COALESCE(SUM(fl.quantity_milli), 0) FROM fulfillment_document_lines fl JOIN fulfillment_documents fd ON fd.id = fl.document_id ' +
        'WHERE fl.order_line_id = l.id AND fd.company_id = o.company_id AND fd.status = ? AND fd.type = o.type) AS documented_quantity_milli ' +
      'FROM sales_order_lines l JOIN sales_orders o ON o.id = l.order_id WHERE o.company_id = ? ORDER BY o.date DESC, o.number DESC, l.line_number',
      ['Posted', 'Posted', 'Posted', companyId]
    ));
    const linesByOrder = new Map();
    for (const line of lines) {
      const remainingQuantity = Number(line.quantity_milli) - Number(line.invoiced_quantity_milli || 0);
      const documentedQuantity = Number(line.documented_quantity_milli || 0);
      const remainingDocumentQuantity = Number(line.quantity_milli) - documentedQuantity;
      const orderedValue = multiplyRounded(Number(line.quantity_milli), Number(line.unit_rate_minor), 1000);
      const remainingValue = multiplyRounded(Math.max(remainingQuantity, 0), Number(line.unit_rate_minor), 1000);
      const normalizedLine = {
        ...line,
        invoiced_quantity_milli: Number(line.invoiced_quantity_milli || 0),
        documented_quantity_milli: documentedQuantity,
        remaining_document_quantity_milli: remainingDocumentQuantity,
        remaining_quantity_milli: remainingQuantity,
        ordered_value_minor: orderedValue,
        remaining_value_minor: remainingValue
      };
      const group = linesByOrder.get(line.order_id) || [];
      group.push(normalizedLine);
      linesByOrder.set(line.order_id, group);
    }
    return orders.map((order) => {
      const orderLines = linesByOrder.get(order.id) || [];
      const totalQuantity = orderLines.reduce((sum, line) => sum + Number(line.quantity_milli), 0);
      const remainingQuantity = orderLines.reduce((sum, line) => sum + Math.max(Number(line.remaining_quantity_milli), 0), 0);
      const orderedValue = orderLines.reduce((sum, line) => sum + Number(line.ordered_value_minor), 0);
      const remainingValue = orderLines.reduce((sum, line) => sum + Number(line.remaining_value_minor), 0);
      const invoicedQuantity = totalQuantity - remainingQuantity;
      const fulfillmentStatus = order.status === 'Cancelled' ? 'Cancelled'
        : remainingQuantity <= 0 ? 'Completed'
          : invoicedQuantity > 0 ? 'Partially invoiced' : 'Open';
      return {
        ...order,
        party: JSON.parse(order.party_snapshot_json || '{}'),
        lines: orderLines,
        ordered_quantity_milli: totalQuantity,
        remaining_quantity_milli: remainingQuantity,
        ordered_value_minor: orderedValue,
        remaining_value_minor: remainingValue,
        fulfillment_status: fulfillmentStatus
      };
    });
  }

  getFulfillmentDocuments(companyId) {
    const documents = asRows(this.database.prepare(
      'SELECT fd.*, p.name AS party_name, o.number AS order_number ' +
      'FROM fulfillment_documents fd JOIN parties p ON p.id = fd.party_id AND p.company_id = fd.company_id ' +
      'LEFT JOIN sales_orders o ON o.id = fd.order_id AND o.company_id = fd.company_id ' +
      'WHERE fd.company_id = ? ORDER BY fd.date DESC, fd.kind, fd.number DESC',
      [companyId]
    ));
    const lines = asRows(this.database.prepare(
      'SELECT fl.* FROM fulfillment_document_lines fl JOIN fulfillment_documents fd ON fd.id = fl.document_id ' +
      'WHERE fd.company_id = ? ORDER BY fd.date DESC, fd.number DESC, fl.line_number',
      [companyId]
    ));
    const linesByDocument = new Map();
    for (const line of lines) {
      const group = linesByDocument.get(line.document_id) || [];
      group.push(line);
      linesByDocument.set(line.document_id, group);
    }
    return documents.map((document) => {
      const documentLines = linesByDocument.get(document.id) || [];
      return {
        ...document,
        party: JSON.parse(document.party_snapshot_json || '{}'),
        lines: documentLines,
        total_quantity_milli: documentLines.reduce((sum, line) => sum + Number(line.quantity_milli), 0),
        total_value_minor: documentLines.reduce((sum, line) => sum + Number(line.amount_minor), 0)
      };
    });
  }

  createFulfillmentDocument(companyId, input) {
    const normalized = normalizeFulfillmentDocumentInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    const party = asRows(this.database.prepare(
      'SELECT id, name, role, state_code, address, gstin, registration_type FROM parties WHERE id = ? AND company_id = ?',
      [normalized.partyId, companyId]
    ))[0];
    if (!party) throw new Error('Choose a party from this company.');
    if (normalized.type === 'Sales' && !['Customer', 'Both'].includes(party.role)) throw new Error('Choose a customer for a Delivery Note.');
    if (normalized.type === 'Purchase' && !['Supplier', 'Both'].includes(party.role)) throw new Error('Choose a supplier for a Receipt Note.');
    let order = null;
    if (normalized.orderId) {
      order = asRows(this.database.prepare(
        'SELECT id, type, number, date, party_id, status FROM sales_orders WHERE id = ? AND company_id = ?',
        [normalized.orderId, companyId]
      ))[0];
      if (!order || order.status !== 'Open') throw new Error('Choose an open order from this company.');
      if (order.type !== normalized.type || order.party_id !== normalized.partyId) throw new Error('The linked order must have the same type and party as this document.');
      if (normalized.date < order.date) throw new Error('A document date cannot be before its linked order date.');
    }
    const requestedOrderQuantities = new Map();
    for (const line of normalized.lines) {
      if (line.orderLineId) requestedOrderQuantities.set(line.orderLineId,
        (requestedOrderQuantities.get(line.orderLineId) || 0) + line.quantityMilli);
    }
    const documentLines = normalized.lines.map((line, index) => {
      let item = asRows(this.database.prepare(
        'SELECT id, name, kind, hsn_sac, unit, gst_rate_bp FROM inventory_items WHERE id = ? AND company_id = ?',
        [line.itemId, companyId]
      ))[0];
      if (!item || item.kind !== 'Goods') throw new Error('Delivery and Receipt Notes only accept goods items from this company.');
      let orderLine = null;
      if (line.orderLineId) {
        if (!order) throw new Error('Choose the order before linking an order line.');
        orderLine = asRows(this.database.prepare(
          'SELECT l.*, o.date AS order_date, o.party_id AS order_party_id, o.type AS order_type, o.status AS order_status ' +
          'FROM sales_order_lines l JOIN sales_orders o ON o.id = l.order_id WHERE l.id = ? AND o.company_id = ?',
          [line.orderLineId, companyId]
        ))[0];
        if (!orderLine || orderLine.order_id !== order.id || orderLine.order_status !== 'Open') throw new Error('Choose a line from the selected open order.');
        if (orderLine.order_type !== normalized.type || orderLine.order_party_id !== normalized.partyId) throw new Error('The order line must have the same type and party as this document.');
        if (orderLine.item_id !== line.itemId) throw new Error('The document item must match its linked order line.');
        const documented = asRows(this.database.prepare(
          'SELECT COALESCE(SUM(fl.quantity_milli), 0) AS quantity FROM fulfillment_document_lines fl ' +
          'JOIN fulfillment_documents fd ON fd.id = fl.document_id WHERE fl.order_line_id = ? AND fd.company_id = ? AND fd.kind = ? AND fd.status = ?',
          [line.orderLineId, companyId, normalized.kind, 'Posted']
        ))[0].quantity;
        const remaining = Number(orderLine.quantity_milli) - Number(documented || 0);
        if (requestedOrderQuantities.get(line.orderLineId) > remaining) throw new Error('Document quantity exceeds the remaining order quantity on line ' + (index + 1) + '.');
        const untrackedInvoiceQuantity = asRows(this.database.prepare(
          'SELECT COALESCE(SUM(il.quantity_milli), 0) AS quantity FROM tax_invoice_lines il JOIN vouchers v ON v.id = il.voucher_id ' +
          "WHERE il.order_line_id = ? AND v.company_id = ? AND v.status = ? AND TRIM(COALESCE(il.tracking_number, '')) = ''",
          [line.orderLineId, companyId, 'Posted']
        ))[0].quantity;
        if (Number(untrackedInvoiceQuantity) > 0) throw new Error('Add a tracking number to the posted invoice before recording a separate note for this order line.');
        item = { ...item, name: orderLine.item_name, hsn_sac: orderLine.hsn_sac, unit: orderLine.unit, gst_rate_bp: orderLine.gst_rate_bp };
      }
      const unitRateMinor = orderLine ? Number(orderLine.unit_rate_minor) : line.unitRateMinor;
      const amountMinor = multiplyRounded(line.quantityMilli, unitRateMinor, 1000);
      if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error('Document line value must be greater than zero and within the supported range.');
      return {
        itemId: item.id, orderLineId: orderLine?.id || null, lineNumber: index + 1,
        itemName: item.name, hsnSac: item.hsn_sac, unit: item.unit,
        gstRateBp: Number(item.gst_rate_bp), quantityMilli: line.quantityMilli,
        unitRateMinor, amountMinor
      };
    });
    const totalValue = documentLines.reduce((sum, line) => sum + line.amountMinor, 0);
    if (!Number.isSafeInteger(totalValue)) throw new Error('Document value is outside the supported range.');
    const partySnapshot = JSON.stringify({
      name: party.name, address: party.address, gstin: party.gstin,
      state_code: party.state_code, registration_type: party.registration_type
    });
    const id = randomUUID();
    this.mutate(() => {
      const next = asRows(this.database.prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM fulfillment_documents WHERE company_id = ? AND kind = ?',
        [companyId, normalized.kind]
      ))[0].next_number;
      const trackingNumber = normalized.trackingNumber || (order
        ? (normalized.type === 'Sales' ? 'SO-' : 'PO-') + String(order.number).padStart(4, '0')
        : (normalized.kind === 'Delivery Note' ? 'DN-' : 'RN-') + String(next).padStart(4, '0'));
      this.database.run(
        'INSERT INTO fulfillment_documents (id, company_id, kind, type, number, date, tracking_number, order_id, party_id, party_snapshot_json, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, companyId, normalized.kind, normalized.type, next, normalized.date, trackingNumber, order?.id || null, normalized.partyId, partySnapshot, normalized.narration, 'Posted', new Date().toISOString()]
      );
      for (const line of documentLines) {
        this.database.run(
          'INSERT INTO fulfillment_document_lines (id, document_id, item_id, line_number, item_name, hsn_sac, unit, quantity_milli, unit_rate_minor, gst_rate_bp, amount_minor, order_line_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [randomUUID(), id, line.itemId, line.lineNumber, line.itemName, line.hsnSac, line.unit, line.quantityMilli, line.unitRateMinor, line.gstRateBp, line.amountMinor, line.orderLineId]
        );
      }
    });
    return this.getWorkspaceState();
  }

  cancelFulfillmentDocument(companyId, documentId) {
    const document = asRows(this.database.prepare(
      'SELECT id, kind, type, tracking_number, status FROM fulfillment_documents WHERE id = ? AND company_id = ?',
      [documentId, companyId]
    ))[0];
    if (!document) throw new Error('That document could not be found.');
    if (document.status !== 'Posted') throw new Error('That document is already cancelled.');
    const linkedInvoices = asRows(this.database.prepare(
      'SELECT COUNT(DISTINCT v.id) AS count FROM fulfillment_document_lines fl ' +
      'JOIN tax_invoice_lines il ON il.item_id = fl.item_id AND il.tracking_number = ? ' +
      'JOIN vouchers v ON v.id = il.voucher_id WHERE fl.document_id = ? AND v.company_id = ? AND v.type = ? AND v.status = ?',
      [document.tracking_number, documentId, companyId, document.type, 'Posted']
    ))[0].count;
    if (Number(linkedInvoices) > 0) throw new Error('Cancel the posted invoice using this tracking number before cancelling the document.');
    this.mutate(() => this.database.run(
      "UPDATE fulfillment_documents SET status = 'Cancelled', cancelled_at = ? WHERE id = ? AND company_id = ?",
      [new Date().toISOString(), documentId, companyId]
    ));
    return this.getWorkspaceState();
  }

  createSalesOrder(companyId, input) {
    const normalized = normalizeSalesOrderInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    const party = asRows(this.database.prepare(
      'SELECT id, name, role, state_code, address, gstin, registration_type, credit_days FROM parties WHERE id = ? AND company_id = ?',
      [normalized.partyId, companyId]
    ))[0];
    if (!party) throw new Error('Choose a party from this company.');
    if (normalized.type === 'Sales' && !['Customer', 'Both'].includes(party.role)) throw new Error('Choose a customer for a sales order.');
    if (normalized.type === 'Purchase' && !['Supplier', 'Both'].includes(party.role)) throw new Error('Choose a supplier for a purchase order.');
    const orderLines = normalized.lines.map((line, index) => {
      const item = asRows(this.database.prepare(
        'SELECT id, name, kind, hsn_sac, unit, gst_rate_bp FROM inventory_items WHERE id = ? AND company_id = ?',
        [line.itemId, companyId]
      ))[0];
      if (!item) throw new Error('Choose an item or service from this company for every order line.');
      const gstRate = Number(item.gst_rate_bp);
      if (!Number.isInteger(gstRate) || gstRate < 0 || gstRate > 10000) throw new Error('The GST rate saved on ' + item.name + ' is invalid.');
      return {
        ...line, lineNumber: index + 1, itemName: item.name,
        hsnSac: item.hsn_sac, unit: item.unit, gstRateBp: gstRate
      };
    });
    const orderValue = orderLines.reduce((sum, line) => sum + multiplyRounded(line.quantityMilli, line.unitRateMinor, 1000), 0);
    if (!Number.isSafeInteger(orderValue) || orderValue <= 0) throw new Error('Order value must be greater than zero and within the supported range.');
    const partySnapshot = JSON.stringify({
      name: party.name, address: party.address, gstin: party.gstin,
      state_code: party.state_code, registration_type: party.registration_type
    });
    const id = randomUUID();
    this.mutate(() => {
      const next = asRows(this.database.prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM sales_orders WHERE company_id = ? AND type = ?',
        [companyId, normalized.type]
      ))[0].next_number;
      this.database.run(
        'INSERT INTO sales_orders (id, company_id, type, number, date, due_date, party_id, party_snapshot_json, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, companyId, normalized.type, next, normalized.date, normalized.dueDate, normalized.partyId, partySnapshot, normalized.narration, 'Open', new Date().toISOString()]
      );
      for (const line of orderLines) {
        this.database.run(
          'INSERT INTO sales_order_lines (id, order_id, item_id, line_number, item_name, hsn_sac, unit, quantity_milli, unit_rate_minor, gst_rate_bp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [randomUUID(), id, line.itemId, line.lineNumber, line.itemName, line.hsnSac, line.unit, line.quantityMilli, line.unitRateMinor, line.gstRateBp]
        );
      }
    });
    return this.getWorkspaceState();
  }

  cancelSalesOrder(companyId, orderId) {
    const order = asRows(this.database.prepare(
      'SELECT id, status FROM sales_orders WHERE id = ? AND company_id = ?', [orderId, companyId]
    ))[0];
    if (!order) throw new Error('That order could not be found.');
    if (order.status !== 'Open') throw new Error('That order is already cancelled.');
    const linkedPostedQuantity = asRows(this.database.prepare(
      'SELECT COALESCE(SUM(il.quantity_milli), 0) AS quantity FROM sales_order_lines ol ' +
      'JOIN tax_invoice_lines il ON il.order_line_id = ol.id JOIN vouchers v ON v.id = il.voucher_id ' +
      'WHERE ol.order_id = ? AND v.company_id = ? AND v.status = ?',
      [orderId, companyId, 'Posted']
    ))[0].quantity;
    if (Number(linkedPostedQuantity) > 0) throw new Error('Cancel linked posted invoices before cancelling this order.');
    const linkedPostedDocumentQuantity = asRows(this.database.prepare(
      'SELECT COALESCE(SUM(fl.quantity_milli), 0) AS quantity FROM sales_order_lines ol ' +
      'JOIN fulfillment_document_lines fl ON fl.order_line_id = ol.id JOIN fulfillment_documents fd ON fd.id = fl.document_id ' +
      'WHERE ol.order_id = ? AND fd.company_id = ? AND fd.status = ?',
      [orderId, companyId, 'Posted']
    ))[0].quantity;
    if (Number(linkedPostedDocumentQuantity) > 0) throw new Error('Cancel linked posted Delivery or Receipt Notes before cancelling this order.');
    this.mutate(() => this.database.run(
      "UPDATE sales_orders SET status = 'Cancelled', cancelled_at = ? WHERE id = ? AND company_id = ?",
      [new Date().toISOString(), orderId, companyId]
    ));
    return this.getWorkspaceState();
  }

  createCompany(input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 100) throw new Error('Company name must be between 2 and 100 characters.');
    const startMonth = Number(input?.fiscalStartMonth || 4);
    if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) throw new Error('Choose a valid financial year start month.');
    const booksStartDate = String(input?.booksStartDate || fiscalStartDate(new Date(), startMonth));
    if (!isValidISODate(booksStartDate)) throw new Error('Choose a valid books starting date.');
    const stateCode = String(input?.stateCode || '');
    if (!GST_STATE_CODES.has(stateCode)) throw new Error('Choose a valid Indian state or union territory.');
    const address = String(input?.address || '').trim().slice(0, 500);
    const gstRegistrationType = String(input?.gstRegistrationType || 'Unregistered');
    if (!GST_REGISTRATION_TYPES.has(gstRegistrationType)) throw new Error('Choose a valid GST registration type.');
    const gstin = validateGstin(input?.gstin, stateCode, 'Company');
    const id = randomUUID();
    this.mutate(() => {
      this.database.run('INSERT INTO companies (id, name, country, currency, fiscal_start_month, books_start_date, state_code, address, gstin, gst_registration_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [id, name, 'IN', 'INR', startMonth, booksStartDate, stateCode, address, gstin, gstRegistrationType, new Date().toISOString()]);
      for (const [ledgerName, groupName] of DEFAULT_LEDGERS) {
        this.database.run('INSERT INTO ledgers (id, company_id, name, group_name, created_at) VALUES (?, ?, ?, ?, ?)', [randomUUID(), id, ledgerName, groupName, new Date().toISOString()]);
      }
      this.seedCompanyDefaults(id, 'INR');
      this.database.run("INSERT INTO settings (key, value) VALUES ('active_company_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [id]);
    });
    return this.getWorkspaceState();
  }

  setActiveCompany(companyId) {
    const exists = asRows(this.database.prepare('SELECT id FROM companies WHERE id = ?', [companyId])).length > 0;
    if (!exists) throw new Error('That company could not be found.');
    this.mutate(() => this.database.run("INSERT INTO settings (key, value) VALUES ('active_company_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [companyId]));
    return this.getWorkspaceState();
  }

  updateCompanyGST(companyId, input) {
    const company = asRows(this.database.prepare('SELECT id FROM companies WHERE id = ?', [companyId]))[0];
    if (!company) throw new Error('That company could not be found.');
    const stateCode = String(input?.stateCode || '');
    if (!GST_STATE_CODES.has(stateCode)) throw new Error('Choose a valid Indian state or union territory.');
    const address = String(input?.address || '').trim().slice(0, 500);
    const registrationType = String(input?.registrationType || '');
    if (!GST_REGISTRATION_TYPES.has(registrationType)) throw new Error('Choose a valid GST registration type.');
    const gstin = validateGstin(input?.gstin, stateCode, 'Company');
    if (registrationType !== 'Unregistered' && !gstin) throw new Error('Enter the GSTIN for a registered company.');
    this.mutate(() => this.database.run(
      'UPDATE companies SET state_code = ?, address = ?, gstin = ?, gst_registration_type = ? WHERE id = ?',
      [stateCode, address, gstin, registrationType, companyId]
    ));
    return this.getWorkspaceState();
  }

  createParty(companyId, input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 120) throw new Error('Party name must be between 2 and 120 characters.');
    const role = String(input?.role || '');
    if (!PARTY_ROLES.has(role)) throw new Error('Choose customer, supplier, or both.');
    const stateCode = String(input?.stateCode || '');
    if (!GST_STATE_CODES.has(stateCode)) throw new Error('Choose a valid party state.');
    const registrationType = String(input?.registrationType || 'Unregistered');
    if (!GST_REGISTRATION_TYPES.has(registrationType)) throw new Error('Choose a valid party GST registration type.');
    const gstin = validateGstin(input?.gstin, stateCode, 'Party');
    if (registrationType !== 'Unregistered' && !gstin) throw new Error('Enter a GSTIN for a registered party.');
    const address = String(input?.address || '').trim().slice(0, 500);
    const creditDays = Number(input?.creditDays ?? 30);
    if (!Number.isInteger(creditDays) || creditDays < 0 || creditDays > 3650) throw new Error('Credit period must be from 0 to 3650 days.');
    const exists = asRows(this.database.prepare('SELECT id FROM parties WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (exists) throw new Error('A party with that name already exists in this company.');
    const ledgerExists = asRows(this.database.prepare('SELECT id FROM ledgers WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (ledgerExists) throw new Error('A ledger already uses that name. Rename the ledger before creating this party.');
    const ledgerId = randomUUID();
    const partyId = randomUUID();
    const groupName = role === 'Supplier' ? 'Sundry Creditors' : 'Sundry Debtors';
    this.mutate(() => {
      this.database.run(
        'INSERT INTO ledgers (id, company_id, name, group_name, created_at) VALUES (?, ?, ?, ?, ?)',
        [ledgerId, companyId, name, groupName, new Date().toISOString()]
      );
      this.database.run(
        'INSERT INTO parties (id, company_id, name, role, gstin, registration_type, state_code, address, credit_days, ledger_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [partyId, companyId, name, role, gstin, registrationType, stateCode, address, creditDays, ledgerId, new Date().toISOString()]
      );
    });
    return this.getWorkspaceState();
  }

  updateParty(companyId, partyId, input) {
    const current = asRows(this.database.prepare('SELECT * FROM parties WHERE id = ? AND company_id = ?', [partyId, companyId]))[0];
    if (!current) throw new Error('That party could not be found.');
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 120) throw new Error('Party name must be between 2 and 120 characters.');
    const role = String(input?.role || '');
    if (!PARTY_ROLES.has(role)) throw new Error('Choose customer, supplier, or both.');
    const stateCode = String(input?.stateCode || '');
    if (!GST_STATE_CODES.has(stateCode)) throw new Error('Choose a valid party state.');
    const registrationType = String(input?.registrationType || 'Unregistered');
    if (!GST_REGISTRATION_TYPES.has(registrationType)) throw new Error('Choose a valid party GST registration type.');
    const gstin = validateGstin(input?.gstin, stateCode, 'Party');
    if (registrationType !== 'Unregistered' && !gstin) throw new Error('Enter a GSTIN for a registered party.');
    const address = String(input?.address || '').trim().slice(0, 500);
    const creditDays = Number(input?.creditDays ?? current.credit_days ?? 30);
    if (!Number.isInteger(creditDays) || creditDays < 0 || creditDays > 3650) throw new Error('Credit period must be from 0 to 3650 days.');
    const duplicate = asRows(this.database.prepare('SELECT id FROM parties WHERE company_id = ? AND name = ? AND id <> ?', [companyId, name, partyId])).length > 0;
    if (duplicate) throw new Error('A party with that name already exists in this company.');
    const ledgerDuplicate = asRows(this.database.prepare('SELECT id FROM ledgers WHERE company_id = ? AND name = ? AND id <> ?', [companyId, name, current.ledger_id])).length > 0;
    if (ledgerDuplicate) throw new Error('A ledger already uses that name.');
    if (role !== current.role) {
      const used = Number(asRows(this.database.prepare('SELECT COUNT(*) AS count FROM vouchers WHERE party_id = ? AND status = ?', [partyId, 'Posted']))[0].count);
      if (used) throw new Error('The party role cannot change after it has posted invoices.');
    }
    this.mutate(() => {
      this.database.run(
        'UPDATE parties SET name = ?, role = ?, gstin = ?, registration_type = ?, state_code = ?, address = ?, credit_days = ? WHERE id = ? AND company_id = ?',
        [name, role, gstin, registrationType, stateCode, address, creditDays, partyId, companyId]
      );
      this.database.run('UPDATE ledgers SET name = ? WHERE id = ?', [name, current.ledger_id]);
    });
    return this.getWorkspaceState();
  }

  createItem(companyId, input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 120) throw new Error('Item or service name must be between 2 and 120 characters.');
    const kind = String(input?.kind || '');
    if (!['Goods', 'Service'].includes(kind)) throw new Error('Choose goods or service.');
    const hsnSac = String(input?.hsnSac || '').trim().slice(0, 8);
    if (hsnSac && !/^\d{2,8}$/.test(hsnSac)) throw new Error('HSN/SAC must contain 2 to 8 digits.');
    const unit = String(input?.unit || '').trim().slice(0, 20);
    if (!unit) throw new Error('Enter a unit of measure, such as Nos or Hours.');
    const rate = parseRupees(input?.gstRate || '0');
    if (rate < 0 || rate > 10000) throw new Error('GST rate must be from 0% to 100%.');
    const unitRate = parseRupees(input?.unitRate || '0');
    if (unitRate <= 0) throw new Error('Enter a positive default unit rate.');
    const openingQuantityMilli = kind === 'Goods' ? parseNonNegativeQuantityMilli(input?.openingQuantity, 'Opening quantity') : 0;
    const openingValueMinor = kind === 'Goods' ? parseRupees(input?.openingValue || '0') : 0;
    if (openingValueMinor < 0) throw new Error('Opening stock value cannot be negative.');
    if (!openingQuantityMilli && openingValueMinor) throw new Error('Opening stock value needs a positive opening quantity.');
    const reorderQuantityMilli = kind === 'Goods' ? parseNonNegativeQuantityMilli(input?.reorderQuantity, 'Reorder level') : 0;
    const stockGroupId = input?.stockGroupId ? String(input.stockGroupId) : null;
    if (stockGroupId) {
      const groupExists = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE id = ? AND company_id = ?', [stockGroupId, companyId])).length > 0;
      if (!groupExists) throw new Error('Choose a valid stock group from this company.');
    }
    const exists = asRows(this.database.prepare('SELECT id FROM inventory_items WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (exists) throw new Error('An item or service with that name already exists in this company.');
    const id = randomUUID();
    this.mutate(() => this.database.run(
      'INSERT INTO inventory_items (id, company_id, name, kind, hsn_sac, unit, gst_rate_bp, unit_rate_minor, opening_quantity_milli, opening_value_minor, reorder_quantity_milli, stock_group_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, companyId, name, kind, hsnSac, unit, rate, unitRate, openingQuantityMilli, openingValueMinor, reorderQuantityMilli, stockGroupId, new Date().toISOString()]
    ));
    return this.getWorkspaceState();
  }

  updateItem(companyId, itemId, input) {
    const current = asRows(this.database.prepare('SELECT * FROM inventory_items WHERE id = ? AND company_id = ?', [itemId, companyId]))[0];
    if (!current) throw new Error('That item or service could not be found.');
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 120) throw new Error('Item or service name must be between 2 and 120 characters.');
    const kind = String(input?.kind || '');
    if (!['Goods', 'Service'].includes(kind)) throw new Error('Choose goods or service.');
    const hsnSac = String(input?.hsnSac || '').trim().slice(0, 8);
    if (hsnSac && !/^\d{2,8}$/.test(hsnSac)) throw new Error('HSN/SAC must contain 2 to 8 digits.');
    const unit = String(input?.unit || '').trim().slice(0, 20);
    if (!unit) throw new Error('Enter a unit of measure, such as Nos or Hours.');
    const rate = parseRupees(input?.gstRate || '0');
    if (rate < 0 || rate > 10000) throw new Error('GST rate must be from 0% to 100%.');
    const unitRate = parseRupees(input?.unitRate || '0');
    if (unitRate <= 0) throw new Error('Enter a positive default unit rate.');
    const openingQuantityMilli = kind === 'Goods' ? parseNonNegativeQuantityMilli(input?.openingQuantity, 'Opening quantity') : 0;
    const openingValueMinor = kind === 'Goods' ? parseRupees(input?.openingValue || '0') : 0;
    if (openingValueMinor < 0) throw new Error('Opening stock value cannot be negative.');
    if (!openingQuantityMilli && openingValueMinor) throw new Error('Opening stock value needs a positive opening quantity.');
    const reorderQuantityMilli = kind === 'Goods' ? parseNonNegativeQuantityMilli(input?.reorderQuantity, 'Reorder level') : 0;
    const stockGroupId = input?.stockGroupId ? String(input.stockGroupId) : null;
    if (stockGroupId) {
      const groupExists = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE id = ? AND company_id = ?', [stockGroupId, companyId])).length > 0;
      if (!groupExists) throw new Error('Choose a valid stock group from this company.');
    }
    const duplicate = asRows(this.database.prepare('SELECT id FROM inventory_items WHERE company_id = ? AND name = ? AND id <> ?', [companyId, name, itemId])).length > 0;
    if (duplicate) throw new Error('An item or service with that name already exists in this company.');
    const invoiceUses = Number(asRows(this.database.prepare('SELECT COUNT(*) AS count FROM tax_invoice_lines WHERE item_id = ?', [itemId]))[0].count);
    const fulfillmentUses = Number(asRows(this.database.prepare('SELECT COUNT(*) AS count FROM fulfillment_document_lines WHERE item_id = ?', [itemId]))[0].count);
    const stockUses = Number(asRows(this.database.prepare('SELECT COUNT(*) AS count FROM stock_journal_lines WHERE item_id = ?', [itemId]))[0].count);
    if ((invoiceUses || fulfillmentUses || stockUses) && current.kind !== kind) throw new Error('An item type cannot change after it has stock history.');
    if ((invoiceUses || fulfillmentUses || stockUses) && current.unit !== unit) throw new Error('An item unit cannot change after it has stock history.');
    if ((invoiceUses || fulfillmentUses || stockUses) && Number(current.opening_quantity_milli) !== openingQuantityMilli) throw new Error('Opening quantity is locked after the item has stock history. Use a Stock Journal.');
    if ((invoiceUses || fulfillmentUses || stockUses) && Number(current.opening_value_minor) !== openingValueMinor) throw new Error('Opening stock value is locked after the item has stock history.');
    this.mutate(() => this.database.run(
      'UPDATE inventory_items SET name = ?, kind = ?, hsn_sac = ?, unit = ?, gst_rate_bp = ?, unit_rate_minor = ?, opening_quantity_milli = ?, opening_value_minor = ?, reorder_quantity_milli = ?, stock_group_id = ? WHERE id = ? AND company_id = ?',
      [name, kind, hsnSac, unit, rate, unitRate, openingQuantityMilli, openingValueMinor, reorderQuantityMilli, stockGroupId, itemId, companyId]
    ));
    return this.getWorkspaceState();
  }

  validateStockJournalItems(companyId, lines) {
    const items = new Map(asRows(this.database.prepare(
      "SELECT id, kind FROM inventory_items WHERE company_id = ? AND kind = 'Goods'",
      [companyId]
    )).map((item) => [item.id, item]));
    if (lines.some((line) => !items.has(line.itemId))) {
      throw new Error('Choose a goods item from this company for every Stock Journal line.');
    }
  }

  insertStockJournalLines(voucherId, lines) {
    for (const line of lines) {
      this.database.run(
        'INSERT INTO stock_journal_lines (id, voucher_id, item_id, line_number, direction, quantity_milli, unit_rate_minor, amount_minor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [randomUUID(), voucherId, line.itemId, line.lineNumber, line.direction, line.quantityMilli, line.unitRateMinor, line.amountMinor]
      );
    }
  }

  createStockJournal(companyId, input) {
    const normalized = normalizeStockJournalInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    this.validateStockJournalItems(companyId, normalized.lines);
    const id = randomUUID();
    this.mutate(() => {
      const next = asRows(this.database.prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM vouchers WHERE company_id = ?',
        [companyId]
      ))[0].next_number;
      const voucherCode = this.allocateVoucherCode(companyId, 'Stock Journal');
      this.database.run(
        'INSERT INTO vouchers (id, company_id, number, voucher_code, date, type, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, companyId, next, voucherCode, normalized.date, 'Stock Journal', normalized.narration, 'Posted', new Date().toISOString()]
      );
      this.insertStockJournalLines(id, normalized.lines);
      this.recordVoucherEvent(companyId, id, 'Created', {
        date: normalized.date, type: 'Stock Journal', narration: normalized.narration, lines: normalized.lines
      });
    });
    return this.getWorkspaceState();
  }

  updateStockJournal(companyId, voucherId, input) {
    const current = this.getVoucher(companyId, voucherId);
    if (current.type !== 'Stock Journal') throw new Error('Open a Stock Journal voucher to edit inventory movements.');
    if (current.status !== 'Posted') throw new Error('Cancelled Stock Journal vouchers cannot be edited.');
    const normalized = normalizeStockJournalInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    this.validateStockJournalItems(companyId, normalized.lines);
    this.mutate(() => {
      this.database.run(
        'UPDATE vouchers SET date = ?, narration = ? WHERE id = ? AND company_id = ?',
        [normalized.date, normalized.narration, voucherId, companyId]
      );
      this.database.run('DELETE FROM stock_journal_lines WHERE voucher_id = ?', [voucherId]);
      this.insertStockJournalLines(voucherId, normalized.lines);
      this.recordVoucherEvent(companyId, voucherId, 'Edited', {
        before: {
          date: current.date, narration: current.narration,
          lines: current.stockLines.map((line) => ({
            itemId: line.item_id, direction: line.direction, quantity_milli: line.quantity_milli,
            unit_rate_minor: line.unit_rate_minor, amount_minor: line.amount_minor
          }))
        },
        after: { date: normalized.date, narration: normalized.narration, lines: normalized.lines }
      });
    });
    return this.getWorkspaceState();
  }

  prepareTaxInvoice(companyId, input, excludeVoucherId = '') {
    const normalized = normalizeTaxInvoiceInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    const company = asRows(this.database.prepare('SELECT * FROM companies WHERE id = ?', [companyId]))[0];
    if (!company) throw new Error('That company could not be found.');
    if (company.gst_registration_type !== 'Regular') throw new Error('Set the company GST registration type to Regular before creating a GST tax invoice.');
    if (!String(company.address || '').trim()) throw new Error('Add the company address in GST setup before creating a tax invoice.');
    if (!GST_STATE_CODES.has(String(company.state_code || ''))) throw new Error('Choose the company state in GST setup before creating a tax invoice.');
    const companyGstin = validateGstin(company.gstin, company.state_code, 'Company');
    if (!companyGstin) throw new Error('Add the company GSTIN in GST setup before creating a tax invoice.');
    const party = asRows(this.database.prepare('SELECT * FROM parties WHERE id = ? AND company_id = ?', [normalized.partyId, companyId]))[0];
    if (!party) throw new Error('Choose a party from this company.');
    if (normalized.type === 'Sales' && !['Customer', 'Both'].includes(party.role)) throw new Error('Choose a customer for a sales invoice.');
    if (normalized.type === 'Purchase' && !['Supplier', 'Both'].includes(party.role)) throw new Error('Choose a supplier for a purchase invoice.');
    if (!String(party.address || '').trim()) throw new Error('Add the party address before creating a tax invoice.');
    validateGstin(party.gstin, party.state_code, 'Party');
    const sellerSnapshot = {
      name: company.name, address: company.address, gstin: companyGstin,
      state_code: company.state_code
    };
    const partySnapshot = {
      name: party.name, address: party.address, gstin: party.gstin,
      state_code: party.state_code, registration_type: party.registration_type,
      credit_days: Number(party.credit_days || 0)
    };
    const interstate = normalized.placeOfSupplyCode !== company.state_code;
    const requestedOrderQuantities = new Map();
    for (const line of normalized.lines) {
      if (line.orderLineId) requestedOrderQuantities.set(line.orderLineId,
        (requestedOrderQuantities.get(line.orderLineId) || 0) + line.quantityMilli);
    }
    const invoiceLines = normalized.lines.map((line, index) => {
      let item = asRows(this.database.prepare(
        'SELECT * FROM inventory_items WHERE id = ? AND company_id = ?',
        [line.itemId, companyId]
      ))[0];
      if (!item) throw new Error('Choose an item or service from this company for every invoice line.');
      let orderLine = null;
      if (line.orderLineId) {
        orderLine = asRows(this.database.prepare(
          'SELECT l.*, o.type AS order_type, o.date AS order_date, o.number AS order_number, o.party_id AS order_party_id, o.status AS order_status, ' +
          '(SELECT fd.tracking_number FROM fulfillment_document_lines fl JOIN fulfillment_documents fd ON fd.id = fl.document_id ' +
            'WHERE fl.order_line_id = l.id AND fd.status = ? ORDER BY fd.date, fd.number LIMIT 1) AS default_tracking_number ' +
          'FROM sales_order_lines l JOIN sales_orders o ON o.id = l.order_id WHERE l.id = ? AND o.company_id = ?',
          ['Posted', line.orderLineId, companyId]
        ))[0];
        if (!orderLine || orderLine.order_status !== 'Open') throw new Error('Choose an open order line from this company.');
        if (orderLine.order_type !== normalized.type || orderLine.order_party_id !== normalized.partyId) throw new Error('The linked order must have the same type and party as this invoice.');
        if (normalized.date < orderLine.order_date) throw new Error('An invoice date cannot be before its linked order date.');
        if (orderLine.item_id !== line.itemId) throw new Error('The invoice item must match its linked order line.');
        const invoiced = asRows(this.database.prepare(
          'SELECT COALESCE(SUM(il.quantity_milli), 0) AS quantity FROM tax_invoice_lines il JOIN vouchers v ON v.id = il.voucher_id ' +
          'WHERE il.order_line_id = ? AND v.company_id = ? AND v.status = ? AND v.id <> ?',
          [line.orderLineId, companyId, 'Posted', excludeVoucherId]
        ))[0].quantity;
        const remaining = Number(orderLine.quantity_milli) - Number(invoiced || 0);
        if (requestedOrderQuantities.get(line.orderLineId) > remaining) throw new Error('Invoice quantity exceeds the remaining quantity on order line ' + (index + 1) + '.');
        item = { ...item, name: orderLine.item_name, hsn_sac: orderLine.hsn_sac, unit: orderLine.unit };
      }
      if (!item.hsn_sac) throw new Error('Add an HSN/SAC code to ' + item.name + ' before invoicing.');
      const quantityMilli = line.quantityMilli;
      const unitRateMinor = orderLine ? Number(orderLine.unit_rate_minor) : line.unitRateMinor;
      const grossMinor = multiplyRounded(quantityMilli, unitRateMinor, 1000);
      if (line.discountMinor > grossMinor) throw new Error('A line discount cannot exceed that line value.');
      const taxableMinor = grossMinor - line.discountMinor;
      const gstRateBp = orderLine ? Number(orderLine.gst_rate_bp) : Number(item.gst_rate_bp);
      if (!Number.isInteger(gstRateBp) || gstRateBp < 0 || gstRateBp > 10000) throw new Error('The GST rate saved on ' + item.name + ' is invalid.');
      const taxMinor = multiplyRounded(taxableMinor, gstRateBp, 10000);
      const cgstMinor = interstate ? 0 : Math.floor(taxMinor / 2);
      const sgstMinor = interstate ? 0 : taxMinor - cgstMinor;
      const igstMinor = interstate ? taxMinor : 0;
      return {
        itemId: item.id, orderLineId: orderLine?.id || null,
        trackingNumber: line.trackingNumber || orderLine?.default_tracking_number || '',
        lineNumber: index + 1, itemName: item.name, hsnSac: item.hsn_sac,
        unit: item.unit, quantityMilli, unitRateMinor, discountMinor: line.discountMinor,
        taxableMinor, gstRateBp, cgstMinor, sgstMinor, igstMinor
      };
    });
    const totals = invoiceLines.reduce((sum, line) => {
      sum.taxable += line.taxableMinor;
      sum.cgst += line.cgstMinor;
      sum.sgst += line.sgstMinor;
      sum.igst += line.igstMinor;
      return sum;
    }, { taxable: 0, cgst: 0, sgst: 0, igst: 0 });
    const taxMinor = totals.cgst + totals.sgst + totals.igst;
    const totalMinor = totals.taxable + taxMinor;
    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) throw new Error('Invoice total must be greater than zero and within the supported range.');
    const partyLedger = asRows(this.database.prepare('SELECT id FROM ledgers WHERE id = ? AND company_id = ?', [party.ledger_id, companyId]))[0];
    const baseLedgerName = normalized.type === 'Sales' ? 'Sales' : 'Purchases';
    const taxLedgerName = normalized.type === 'Sales' ? 'GST Output Payable' : 'GST Input Credit';
    const baseLedger = asRows(this.database.prepare('SELECT id FROM ledgers WHERE company_id = ? AND name = ?', [companyId, baseLedgerName]))[0];
    const taxLedger = asRows(this.database.prepare('SELECT id FROM ledgers WHERE company_id = ? AND name = ?', [companyId, taxLedgerName]))[0];
    if (!partyLedger || !baseLedger || !taxLedger) throw new Error('The company chart of accounts is missing a party, sales/purchase, or GST ledger.');
    const postingLines = [];
    if (normalized.type === 'Sales') {
      postingLines.push({ ledgerId: partyLedger.id, debit: totalMinor, credit: 0 });
      if (totals.taxable) postingLines.push({ ledgerId: baseLedger.id, debit: 0, credit: totals.taxable });
      if (taxMinor) postingLines.push({ ledgerId: taxLedger.id, debit: 0, credit: taxMinor });
    } else {
      if (totals.taxable) postingLines.push({ ledgerId: baseLedger.id, debit: totals.taxable, credit: 0 });
      if (taxMinor) postingLines.push({ ledgerId: taxLedger.id, debit: taxMinor, credit: 0 });
      postingLines.push({ ledgerId: partyLedger.id, debit: 0, credit: totalMinor });
    }
    this.validateVoucherLedgers(companyId, postingLines);
    const sellerSnapshotJson = JSON.stringify(sellerSnapshot);
    const partySnapshotJson = JSON.stringify(partySnapshot);
    return {
      ...normalized, party, invoiceLines, totals, taxMinor, totalMinor, postingLines,
      sellerSnapshotJson, partySnapshotJson
    };
  }

  insertTaxInvoiceLines(voucherId, invoiceLines) {
    for (const line of invoiceLines) {
      this.database.run(
        'INSERT INTO tax_invoice_lines (id, voucher_id, item_id, line_number, item_name, hsn_sac, unit, quantity_milli, unit_rate_minor, discount_minor, taxable_minor, gst_rate_bp, cgst_minor, sgst_minor, igst_minor, order_line_id, tracking_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [randomUUID(), voucherId, line.itemId, line.lineNumber, line.itemName, line.hsnSac, line.unit, line.quantityMilli, line.unitRateMinor, line.discountMinor, line.taxableMinor, line.gstRateBp, line.cgstMinor, line.sgstMinor, line.igstMinor, line.orderLineId, line.trackingNumber]
      );
    }
  }

  createTaxInvoice(companyId, input) {
    const invoice = this.prepareTaxInvoice(companyId, input);
    const id = randomUUID();
    this.mutate(() => {
      const next = asRows(this.database.prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM vouchers WHERE company_id = ?',
        [companyId]
      ))[0].next_number;
      const voucherCode = this.allocateVoucherCode(companyId, invoice.type);
      this.database.run(
        'INSERT INTO vouchers (id, company_id, number, voucher_code, date, due_date, type, narration, status, party_id, place_of_supply_code, seller_snapshot_json, party_snapshot_json, taxable_minor, tax_minor, total_minor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, companyId, next, voucherCode, invoice.date, invoice.dueDate, invoice.type, invoice.narration, 'Posted', invoice.partyId, invoice.placeOfSupplyCode, invoice.sellerSnapshotJson, invoice.partySnapshotJson, invoice.totals.taxable, invoice.taxMinor, invoice.totalMinor, new Date().toISOString()]
      );
      this.insertVoucherLines(id, invoice.postingLines);
      this.insertTaxInvoiceLines(id, invoice.invoiceLines);
      this.recordVoucherEvent(companyId, id, 'Created', {
        date: invoice.date, due_date: invoice.dueDate, type: invoice.type, party_id: invoice.partyId,
        place_of_supply_code: invoice.placeOfSupplyCode, taxable_minor: invoice.totals.taxable,
        tax_minor: invoice.taxMinor, total_minor: invoice.totalMinor,
        seller: JSON.parse(invoice.sellerSnapshotJson), party: JSON.parse(invoice.partySnapshotJson),
        lines: invoice.invoiceLines
      });
    });
    return this.getWorkspaceState();
  }

  updateTaxInvoice(companyId, voucherId, input) {
    const current = this.getVoucher(companyId, voucherId);
    if (!current.party_id || !['Sales', 'Purchase'].includes(current.type)) throw new Error('That voucher is not a GST tax invoice.');
    if (current.status !== 'Posted') throw new Error('Cancelled invoices cannot be edited.');
    if (current.settlements.some((settlement) => settlement.status === 'Posted')) throw new Error('An invoice with receipt or payment allocations cannot be edited. Cancel those allocations first.');
    const invoice = this.prepareTaxInvoice(companyId, input, voucherId);
    if (invoice.type !== current.type) throw new Error('An invoice cannot change from sales to purchase or purchase to sales.');
    this.mutate(() => {
      this.unlinkVoucherBankMatches(companyId, voucherId);
      this.database.run(
        'UPDATE vouchers SET date = ?, due_date = ?, narration = ?, party_id = ?, place_of_supply_code = ?, seller_snapshot_json = ?, party_snapshot_json = ?, taxable_minor = ?, tax_minor = ?, total_minor = ? WHERE id = ? AND company_id = ?',
        [invoice.date, invoice.dueDate, invoice.narration, invoice.partyId, invoice.placeOfSupplyCode, invoice.sellerSnapshotJson, invoice.partySnapshotJson, invoice.totals.taxable, invoice.taxMinor, invoice.totalMinor, voucherId, companyId]
      );
      this.database.run('DELETE FROM voucher_lines WHERE voucher_id = ?', [voucherId]);
      this.database.run('DELETE FROM tax_invoice_lines WHERE voucher_id = ?', [voucherId]);
      this.insertVoucherLines(voucherId, invoice.postingLines);
      this.insertTaxInvoiceLines(voucherId, invoice.invoiceLines);
      this.recordVoucherEvent(companyId, voucherId, 'Edited', {
        before: {
          date: current.date, due_date: current.due_date, party_id: current.party_id,
          place_of_supply_code: current.place_of_supply_code,
          taxable_minor: current.taxable_minor, tax_minor: current.tax_minor, total_minor: current.total_minor
        },
        after: {
          date: invoice.date, due_date: invoice.dueDate, party_id: invoice.partyId,
          place_of_supply_code: invoice.placeOfSupplyCode,
          taxable_minor: invoice.totals.taxable, tax_minor: invoice.taxMinor, total_minor: invoice.totalMinor,
          lines: invoice.invoiceLines
        }
      });
    });
    return this.getWorkspaceState();
  }

  createBillSettlement(companyId, input) {
    const billId = String(input?.billVoucherId || '');
    const date = String(input?.date || '');
    if (!isValidISODate(date)) throw new Error('Choose a valid receipt or payment date.');
    this.assertVoucherDate(companyId, date);
    const amountMinor = parseRupees(input?.amount || '0');
    if (amountMinor <= 0) throw new Error('Enter a settlement amount greater than zero.');
    const bill = this.getWorkspaceState().openBills.find((row) => row.id === billId);
    if (!bill) throw new Error('That bill is already settled, cancelled, or unavailable.');
    if (amountMinor > Number(bill.outstanding_minor)) throw new Error('The settlement amount cannot exceed the bill balance.');
    const cashLedger = asRows(this.database.prepare(
      'SELECT id, name, group_name FROM ledgers WHERE id = ? AND company_id = ?',
      [String(input?.cashLedgerId || ''), companyId]
    ))[0];
    if (!cashLedger || !['Cash-in-Hand', 'Bank Accounts'].includes(cashLedger.group_name)) throw new Error('Choose a cash or bank ledger for this settlement.');
    const type = bill.type === 'Sales' ? 'Receipt' : 'Payment';
    const lines = bill.type === 'Sales'
      ? [{ ledgerId: cashLedger.id, debit: amountMinor, credit: 0 }, { ledgerId: bill.party_ledger_id, debit: 0, credit: amountMinor }]
      : [{ ledgerId: bill.party_ledger_id, debit: amountMinor, credit: 0 }, { ledgerId: cashLedger.id, debit: 0, credit: amountMinor }];
    this.validateVoucherLedgers(companyId, lines);
    const settlementId = randomUUID();
    this.mutate(() => {
      const next = asRows(this.database.prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM vouchers WHERE company_id = ?',
        [companyId]
      ))[0].next_number;
      const voucherCode = this.allocateVoucherCode(companyId, type);
      this.database.run(
        'INSERT INTO vouchers (id, company_id, number, voucher_code, date, type, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [settlementId, companyId, next, voucherCode, date, type, (type === 'Receipt' ? 'Receipt against bill #' : 'Payment against bill #') + String(bill.number).padStart(4, '0'), 'Posted', new Date().toISOString()]
      );
      this.insertVoucherLines(settlementId, lines);
      this.database.run(
        'INSERT INTO bill_settlements (id, bill_voucher_id, settlement_voucher_id, amount_minor, created_at) VALUES (?, ?, ?, ?, ?)',
        [randomUUID(), bill.id, settlementId, amountMinor, new Date().toISOString()]
      );
      const details = { bill_voucher_id: bill.id, bill_number: bill.number, amount_minor: amountMinor, type };
      this.recordVoucherEvent(companyId, settlementId, 'Created', details);
      this.recordVoucherEvent(companyId, bill.id, type + ' allocated', { settlement_voucher_id: settlementId, amount_minor: amountMinor });
    });
    return this.getWorkspaceState();
  }

  assertBookRange(companyId, range) {
    const company = asRows(this.database.prepare(
      'SELECT books_start_date FROM companies WHERE id = ?',
      [companyId]
    ))[0];
    if (!company) throw new Error('That company could not be found.');
    if (range.from < company.books_start_date) throw new Error('The date range cannot start before the company books starting date.');
    return company;
  }

  getDayBook(companyId, input) {
    const range = normalizeDateRange(input);
    this.assertBookRange(companyId, range);
    const entries = asRows(this.database.prepare(
      'SELECT v.id, v.number, v.date, v.type, v.narration, v.status, v.cancelled_at, ' +
      'COALESCE(SUM(l.debit_minor), 0) AS debit_minor, COALESCE(SUM(l.credit_minor), 0) AS credit_minor, COUNT(l.id) AS line_count ' +
      'FROM vouchers v LEFT JOIN voucher_lines l ON l.voucher_id = v.id ' +
      'WHERE v.company_id = ? AND v.date BETWEEN ? AND ? ' +
      'GROUP BY v.id ORDER BY v.date, v.number',
      [companyId, range.from, range.to]
    ));
    const totals = entries.reduce((sum, entry) => {
      if (entry.status === 'Posted') {
        sum.debits += Number(entry.debit_minor);
        sum.credits += Number(entry.credit_minor);
        sum.vouchers += 1;
      }
      return sum;
    }, { vouchers: 0, debits: 0, credits: 0 });
    return { range, entries, totals };
  }

  getLedgerStatement(companyId, input) {
    const range = normalizeDateRange(input);
    const company = this.assertBookRange(companyId, range);
    const ledger = asRows(this.database.prepare(
      'SELECT id, name, group_name, opening_debit_minor, opening_credit_minor FROM ledgers WHERE id = ? AND company_id = ?',
      [String(input?.ledgerId || ''), companyId]
    ))[0];
    if (!ledger) throw new Error('Choose a ledger from this company.');
    const prior = asRows(this.database.prepare(
      'SELECT COALESCE(SUM(l.debit_minor), 0) AS debits, COALESCE(SUM(l.credit_minor), 0) AS credits ' +
      'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id ' +
      'WHERE l.ledger_id = ? AND v.company_id = ? AND v.status = ? AND v.date >= ? AND v.date < ?',
      [ledger.id, companyId, 'Posted', company.books_start_date, range.from]
    ))[0];
    let runningBalance = Number(ledger.opening_debit_minor) - Number(ledger.opening_credit_minor)
      + Number(prior.debits) - Number(prior.credits);
    const openingBalanceMinor = runningBalance;
    const entries = asRows(this.database.prepare(
      'SELECT v.id AS voucher_id, v.number, v.date, v.type, v.narration, v.status, l.debit_minor, l.credit_minor ' +
      'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id ' +
      'WHERE l.ledger_id = ? AND v.company_id = ? AND v.date BETWEEN ? AND ? ' +
      'ORDER BY v.date, v.number, l.rowid',
      [ledger.id, companyId, range.from, range.to]
    )).map((entry) => {
      if (entry.status === 'Posted') runningBalance += Number(entry.debit_minor) - Number(entry.credit_minor);
      return {
        ...entry, running_balance_minor: runningBalance,
        balance_side: runningBalance < 0 ? 'Cr' : 'Dr'
      };
    });
    const totals = entries.reduce((sum, entry) => {
      if (entry.status === 'Posted') {
        sum.debits += Number(entry.debit_minor);
        sum.credits += Number(entry.credit_minor);
      }
      return sum;
    }, { debits: 0, credits: 0 });
    return { ledger, range, opening_balance_minor: openingBalanceMinor, entries, totals, closing_balance_minor: runningBalance };
  }

  importBankStatement(companyId, input) {
    const ledgerId = String(input?.ledgerId || '');
    const ledger = asRows(this.database.prepare(
      "SELECT id FROM ledgers WHERE id = ? AND company_id = ? AND group_name = 'Bank Accounts'",
      [ledgerId, companyId]
    ))[0];
    if (!ledger) throw new Error('Choose a bank ledger from this company.');
    const fileName = String(input?.fileName || '').trim().slice(0, 240);
    const fileHash = String(input?.fileHash || '').trim().toLowerCase();
    if (!fileName || !/^[a-f0-9]{64}$/.test(fileHash)) throw new Error('Choose a valid bank statement CSV file.');
    const duplicateFile = asRows(this.database.prepare(
      'SELECT id FROM bank_statement_imports WHERE company_id = ? AND ledger_id = ? AND file_hash = ?',
      [companyId, ledgerId, fileHash]
    )).length > 0;
    if (duplicateFile) throw new Error('This bank statement file has already been imported for this ledger.');
    const sourceRows = Array.isArray(input?.rows) ? input.rows : [];
    const mapping = input?.mapping || {};
    const columnIndex = (key, required = false) => {
      const value = mapping[key];
      if (value === null || value === undefined || value === '') {
        if (required) throw new Error('Map a column for ' + key + '.');
        return null;
      }
      const index = Number(value);
      if (!Number.isInteger(index) || index < 0) throw new Error('Choose a valid CSV column for ' + key + '.');
      return index;
    };
    const dateColumn = columnIndex('date', true);
    const descriptionColumn = columnIndex('description');
    const referenceColumn = columnIndex('reference');
    const amountMode = String(mapping.amountMode || 'debit-credit');
    if (!['debit-credit', 'signed'].includes(amountMode)) throw new Error('Choose a supported amount format.');
    const amountColumn = amountMode === 'signed' ? columnIndex('amount', true) : null;
    const debitColumn = amountMode === 'debit-credit' ? columnIndex('debit', false) : null;
    const creditColumn = amountMode === 'debit-credit' ? columnIndex('credit', false) : null;
    if (amountMode === 'debit-credit' && debitColumn === null && creditColumn === null) throw new Error('Map a debit or credit column.');
    if (sourceRows.length < 1 || sourceRows.length > 50000) throw new Error('Import between 1 and 50,000 bank statement rows at a time.');
    const fileToken = String(input?.token || '');
    const rows = [];
    const occurrences = new Map();
    for (let index = 0; index < sourceRows.length; index += 1) {
      const source = sourceRows[index];
      if (!Array.isArray(source)) throw new Error('The CSV rows could not be read.');
      const valueAt = (column) => column === null ? '' : String(source[column] ?? '').trim();
      if (source.every((value) => String(value ?? '').trim() === '')) continue;
      let date;
      try { date = normalizeBankDate(valueAt(dateColumn)); }
      catch { throw new Error('Check the date on CSV row ' + (index + 2) + '. Use YYYY-MM-DD or DD/MM/YYYY.'); }
      const description = valueAt(descriptionColumn).slice(0, 500);
      const reference = valueAt(referenceColumn).slice(0, 160);
      let amountMinor;
      try {
        if (amountMode === 'signed') {
          amountMinor = parseStatementMoney(valueAt(amountColumn));
        } else {
          const debit = Math.abs(parseStatementMoney(valueAt(debitColumn)));
          const credit = Math.abs(parseStatementMoney(valueAt(creditColumn)));
          if (debit && credit) throw new Error('both debit and credit are filled');
          amountMinor = credit - debit;
        }
      } catch {
        throw new Error('Check the debit, credit, or amount on CSV row ' + (index + 2) + '.');
      }
      if (!amountMinor) continue;
      const fingerprintText = JSON.stringify([
        date, description.toLocaleLowerCase('en-IN').replace(/\s+/g, ' ').trim(),
        reference.toLocaleUpperCase('en-IN').replace(/\s+/g, ''), amountMinor
      ]);
      const fingerprint = createHash('sha256').update(fingerprintText).digest('hex');
      const occurrenceNumber = (occurrences.get(fingerprint) || 0) + 1;
      occurrences.set(fingerprint, occurrenceNumber);
      rows.push({ date, description, reference, amountMinor, fingerprint, occurrenceNumber, lineNumber: index + 2 });
    }
    if (!rows.length) throw new Error('No non-zero bank transactions were found in the mapped CSV rows.');
    const id = randomUUID();
    let imported = 0;
    let duplicates = 0;
    let autoReconciled = 0;
    const insertedStatementIds = [];
    this.mutate(() => {
      this.database.run(
        'INSERT INTO bank_statement_imports (id, company_id, ledger_id, file_name, file_hash, imported_at, row_count) VALUES (?, ?, ?, ?, ?, ?, 0)',
        [id, companyId, ledgerId, fileName, fileHash, new Date().toISOString()]
      );
      for (const row of rows) {
        const exists = asRows(this.database.prepare(
          'SELECT id FROM bank_statement_lines WHERE ledger_id = ? AND fingerprint = ? AND occurrence_number = ?',
          [ledgerId, row.fingerprint, row.occurrenceNumber]
        )).length > 0;
        if (exists) {
          duplicates += 1;
          continue;
        }
        const statementLineId = randomUUID();
        this.database.run(
          'INSERT INTO bank_statement_lines (id, import_id, ledger_id, line_number, date, description, reference, amount_minor, fingerprint, occurrence_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [statementLineId, id, ledgerId, row.lineNumber, row.date, row.description, row.reference, row.amountMinor, row.fingerprint, row.occurrenceNumber]
        );
        imported += 1;
        insertedStatementIds.push(statementLineId);
      }
      for (const statementLineId of insertedStatementIds) {
        if (this.autoMatchBankStatementLine(companyId, statementLineId)) autoReconciled += 1;
      }
      this.database.run('UPDATE bank_statement_imports SET row_count = ? WHERE id = ?', [imported, id]);
    });
    return { imported, duplicates, autoReconciled, fileName, rows: rows.length, token: fileToken };
  }

  getBankReconciliation(companyId, input) {
    const range = normalizeDateRange(input);
    const company = this.assertBookRange(companyId, range);
    const ledger = asRows(this.database.prepare(
      "SELECT id, name, opening_debit_minor, opening_credit_minor FROM ledgers WHERE id = ? AND company_id = ? AND group_name = 'Bank Accounts'",
      [String(input?.ledgerId || ''), companyId]
    ))[0];
    if (!ledger) throw new Error('Choose a bank ledger from this company.');
    const bookRows = asRows(this.database.prepare(
      "SELECT l.id AS book_line_id, v.id AS voucher_id, v.number, v.date, v.type, v.narration, l.debit_minor, l.credit_minor, l.debit_minor - l.credit_minor AS amount_minor FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id WHERE l.ledger_id = ? AND v.company_id = ? AND v.status = 'Posted' AND v.date BETWEEN ? AND ? ORDER BY v.date, v.number, l.rowid",
      [ledger.id, companyId, range.from, range.to]
    ));
    const bankRows = asRows(this.database.prepare(
      'SELECT s.id AS statement_line_id, s.date AS statement_date, s.description, s.reference, s.amount_minor, i.file_name, ' +
      'm.id AS match_id, m.voucher_line_id AS matched_book_line_id, v.id AS voucher_id, v.number AS voucher_number, v.date AS voucher_date, v.type AS voucher_type, v.narration AS voucher_narration ' +
      'FROM bank_statement_lines s JOIN bank_statement_imports i ON i.id = s.import_id ' +
      'LEFT JOIN bank_reconciliation_matches m ON m.statement_line_id = s.id ' +
      'LEFT JOIN voucher_lines l ON l.id = m.voucher_line_id LEFT JOIN vouchers v ON v.id = l.voucher_id ' +
      'WHERE i.company_id = ? AND s.ledger_id = ? AND s.date BETWEEN ? AND ? ORDER BY s.date, s.line_number, s.id',
      [companyId, ledger.id, range.from, range.to]
    ));
    const matchedBookIds = new Set(bankRows.map((row) => row.matched_book_line_id).filter(Boolean));
    const booksOnly = bookRows.filter((row) => !matchedBookIds.has(row.book_line_id));
    const bankOnly = bankRows.filter((row) => !row.match_id);
    const reconciled = bankRows.filter((row) => row.match_id);
    const bookMovementMinor = bookRows.reduce((sum, row) => sum + Number(row.amount_minor), 0);
    const statementMovementMinor = bankRows.reduce((sum, row) => sum + Number(row.amount_minor), 0);
    const reconciledMinor = reconciled.reduce((sum, row) => sum + Number(row.amount_minor), 0);
    const opening = Number(ledger.opening_debit_minor) - Number(ledger.opening_credit_minor);
    const prior = asRows(this.database.prepare(
      "SELECT COALESCE(SUM(l.debit_minor - l.credit_minor), 0) AS movement FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id WHERE l.ledger_id = ? AND v.company_id = ? AND v.status = 'Posted' AND v.date >= ? AND v.date < ?",
      [ledger.id, companyId, company.books_start_date, range.from]
    ))[0];
    const openingRangeBalance = opening + Number(prior.movement);
    const closingBookBalance = openingRangeBalance + bookMovementMinor;
    return {
      ledger: { id: ledger.id, name: ledger.name }, range, booksOnly, bankOnly, reconciled,
      totals: {
        bookMovementMinor, statementMovementMinor, reconciledMinor,
        unreconciledBookCount: booksOnly.length, unreconciledBankCount: bankOnly.length,
        reconciledCount: reconciled.length, openingBalanceMinor: openingRangeBalance,
        closingBookBalanceMinor: closingBookBalance,
        movementDifferenceMinor: statementMovementMinor - bookMovementMinor
      }
    };
  }

  reconcileBankTransaction(companyId, input) {
    const statementLineId = String(input?.statementLineId || '');
    const voucherLineId = String(input?.voucherLineId || '');
    this.mutate(() => this.createBankReconciliationMatch(companyId, statementLineId, voucherLineId, 'Manual match'));
    return true;
  }

  unlinkBankTransaction(companyId, statementLineId) {
    const match = asRows(this.database.prepare(
      'SELECT m.id, l.voucher_id, s.date, s.reference, s.amount_minor FROM bank_reconciliation_matches m ' +
      'JOIN bank_statement_lines s ON s.id = m.statement_line_id JOIN bank_statement_imports i ON i.id = s.import_id ' +
      'JOIN voucher_lines l ON l.id = m.voucher_line_id WHERE s.id = ? AND i.company_id = ?',
      [String(statementLineId || ''), companyId]
    ))[0];
    if (!match) throw new Error('That bank transaction is not reconciled.');
    this.mutate(() => {
      this.database.run('DELETE FROM bank_reconciliation_matches WHERE id = ?', [match.id]);
      this.recordVoucherEvent(companyId, match.voucher_id, 'Bank reconciliation unlinked', {
        statement_line_id: statementLineId, statement_date: match.date,
        statement_reference: match.reference, amount_minor: match.amount_minor
      });
    });
    return true;
  }

  getCashBankBook(companyId, input) {
    const range = normalizeDateRange(input);
    const company = this.assertBookRange(companyId, range);
    const ledger = asRows(this.database.prepare(
      "SELECT id, name, group_name, opening_debit_minor, opening_credit_minor FROM ledgers WHERE id = ? AND company_id = ? AND group_name IN ('Cash-in-Hand', 'Bank Accounts')",
      [String(input?.ledgerId || ''), companyId]
    ))[0];
    if (!ledger) throw new Error('Choose a cash or bank ledger from this company.');
    const prior = asRows(this.database.prepare(
      'SELECT COALESCE(SUM(l.debit_minor), 0) AS debits, COALESCE(SUM(l.credit_minor), 0) AS credits ' +
      'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id ' +
      'WHERE l.ledger_id = ? AND v.company_id = ? AND v.status = ? AND v.date >= ? AND v.date < ?',
      [ledger.id, companyId, 'Posted', company.books_start_date, range.from]
    ))[0];
    let runningBalance = Number(ledger.opening_debit_minor) - Number(ledger.opening_credit_minor)
      + Number(prior.debits) - Number(prior.credits);
    const openingBalanceMinor = runningBalance;
    const entries = asRows(this.database.prepare(
      'SELECT v.id, v.number, v.date, v.type, v.narration, v.status, ' +
      '(SELECT COALESCE(SUM(l.debit_minor), 0) FROM voucher_lines l WHERE l.voucher_id = v.id AND l.ledger_id = ?) AS debit_minor, ' +
      '(SELECT COALESCE(SUM(l.credit_minor), 0) FROM voucher_lines l WHERE l.voucher_id = v.id AND l.ledger_id = ?) AS credit_minor, ' +
      '(SELECT GROUP_CONCAT(name, ", ") FROM (SELECT DISTINCT a.name AS name FROM voucher_lines other JOIN ledgers a ON a.id = other.ledger_id WHERE other.voucher_id = v.id AND other.ledger_id <> ?)) AS particulars ' +
      'FROM vouchers v WHERE v.company_id = ? AND v.date BETWEEN ? AND ? ' +
      'AND EXISTS (SELECT 1 FROM voucher_lines selected WHERE selected.voucher_id = v.id AND selected.ledger_id = ?) ' +
      'ORDER BY v.date, v.number',
      [ledger.id, ledger.id, ledger.id, companyId, range.from, range.to, ledger.id]
    )).map((entry) => {
      if (entry.status === 'Posted') runningBalance += Number(entry.debit_minor) - Number(entry.credit_minor);
      return { ...entry, running_balance_minor: runningBalance };
    });
    const totals = entries.reduce((sum, entry) => {
      if (entry.status === 'Posted') {
        sum.receipts += Number(entry.debit_minor);
        sum.payments += Number(entry.credit_minor);
      }
      return sum;
    }, { receipts: 0, payments: 0 });
    return { ledger, range, opening_balance_minor: openingBalanceMinor, entries, totals, closing_balance_minor: runningBalance };
  }

  getCashFlowReport(companyId, input) {
    const range = normalizeDateRange(input);
    const company = this.assertBookRange(companyId, range);
    const openingBalances = asRows(this.database.prepare(
      "SELECT COALESCE(SUM(a.opening_debit_minor - a.opening_credit_minor), 0) AS balance FROM ledgers a WHERE a.company_id = ? AND a.group_name IN ('Cash-in-Hand', 'Bank Accounts')",
      [companyId]
    ))[0];
    const priorActivity = asRows(this.database.prepare(
      "SELECT COALESCE(SUM(l.debit_minor - l.credit_minor), 0) AS movement FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id JOIN ledgers a ON a.id = l.ledger_id WHERE v.company_id = ? AND v.status = ? AND v.date >= ? AND v.date < ? AND a.group_name IN ('Cash-in-Hand', 'Bank Accounts')",
      [companyId, 'Posted', company.books_start_date, range.from]
    ))[0];
    let runningBalance = Number(openingBalances.balance) + Number(priorActivity.movement);
    const openingBalanceMinor = runningBalance;
    const movements = new Map(asRows(this.database.prepare(
      "SELECT strftime('%Y-%m', v.date) AS month, " +
      "COALESCE(SUM(l.debit_minor - l.credit_minor), 0) AS movement_minor, " +
      "COALESCE(SUM(CASE WHEN l.debit_minor > 0 AND EXISTS (SELECT 1 FROM voucher_lines other JOIN ledgers counterpart ON counterpart.id = other.ledger_id WHERE other.voucher_id = v.id AND other.credit_minor > 0 AND counterpart.group_name NOT IN ('Cash-in-Hand', 'Bank Accounts')) THEN l.debit_minor ELSE 0 END), 0) AS receipts_minor, " +
      "COALESCE(SUM(CASE WHEN l.credit_minor > 0 AND EXISTS (SELECT 1 FROM voucher_lines other JOIN ledgers counterpart ON counterpart.id = other.ledger_id WHERE other.voucher_id = v.id AND other.debit_minor > 0 AND counterpart.group_name NOT IN ('Cash-in-Hand', 'Bank Accounts')) THEN l.credit_minor ELSE 0 END), 0) AS payments_minor " +
      "FROM vouchers v JOIN voucher_lines l ON l.voucher_id = v.id JOIN ledgers a ON a.id = l.ledger_id " +
      "WHERE v.company_id = ? AND v.status = ? AND v.date BETWEEN ? AND ? AND a.group_name IN ('Cash-in-Hand', 'Bank Accounts') GROUP BY strftime('%Y-%m', v.date)",
      [companyId, 'Posted', range.from, range.to]
    )).map((row) => [row.month, row]));
    const periods = [];
    let cursor = range.from.slice(0, 7) + '-01';
    const lastMonth = range.to.slice(0, 7);
    while (cursor.slice(0, 7) <= lastMonth) {
      const month = cursor.slice(0, 7);
      const monthStart = month + '-01';
      const nextMonthStart = localDateText(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1));
      const monthEnd = localDateText(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0));
      const periodFrom = range.from > monthStart ? range.from : monthStart;
      const periodTo = range.to < monthEnd ? range.to : monthEnd;
      const movement = movements.get(month) || { movement_minor: 0, receipts_minor: 0, payments_minor: 0 };
      runningBalance += Number(movement.movement_minor);
      periods.push({
        month, from: periodFrom, to: periodTo,
        receipts_minor: Number(movement.receipts_minor),
        payments_minor: Number(movement.payments_minor),
        movement_minor: Number(movement.movement_minor),
        closing_balance_minor: runningBalance
      });
      cursor = nextMonthStart;
    }
    const receiptsMinor = periods.reduce((sum, period) => sum + period.receipts_minor, 0);
    const paymentsMinor = periods.reduce((sum, period) => sum + period.payments_minor, 0);
    const movementMinor = periods.reduce((sum, period) => sum + period.movement_minor, 0);
    return {
      range, opening_balance_minor: openingBalanceMinor,
      receipts_minor: receiptsMinor, payments_minor: paymentsMinor,
      movement_minor: movementMinor, closing_balance_minor: runningBalance, periods
    };
  }

  getGstSummary(companyId) {
    const company = asRows(this.database.prepare(
      'SELECT books_start_date, fiscal_start_month FROM companies WHERE id = ?', [companyId]
    ))[0];
    if (!company) throw new Error('That company could not be found.');
    const today = new Date();
    const todayText = localDateText(today);
    const fiscalMonth = Number(company.fiscal_start_month || 4);
    const fiscalYear = today.getMonth() + 1 >= fiscalMonth ? today.getFullYear() : today.getFullYear() - 1;
    const fiscalStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
    const from = company.books_start_date > fiscalStart ? company.books_start_date : fiscalStart;
    const rows = asRows(this.database.prepare(
      'SELECT v.type, v.place_of_supply_code, COUNT(DISTINCT v.id) AS invoices, ' +
      'COALESCE(SUM(l.taxable_minor), 0) AS taxable_minor, COALESCE(SUM(l.cgst_minor), 0) AS cgst_minor, ' +
      'COALESCE(SUM(l.sgst_minor), 0) AS sgst_minor, COALESCE(SUM(l.igst_minor), 0) AS igst_minor, ' +
      'COALESCE(SUM(l.taxable_minor + l.cgst_minor + l.sgst_minor + l.igst_minor), 0) AS total_minor ' +
      'FROM vouchers v JOIN tax_invoice_lines l ON l.voucher_id = v.id ' +
      'WHERE v.company_id = ? AND v.status = ? AND v.date BETWEEN ? AND ? ' +
      'GROUP BY v.type, v.place_of_supply_code ORDER BY v.type, v.place_of_supply_code',
      [companyId, 'Posted', from, todayText]
    ));
    return { range: { from, to: todayText }, rows };
  }

  balanceOpeningAdjustment(companyId) {
    let adjustment = asRows(this.database.prepare(
      'SELECT id FROM ledgers WHERE company_id = ? AND name = ?',
      [companyId, 'Opening Balance Adjustments']
    ))[0];
    if (!adjustment) {
      adjustment = { id: randomUUID() };
      this.database.run(
        'INSERT INTO ledgers (id, company_id, name, group_name, created_at) VALUES (?, ?, ?, ?, ?)',
        [adjustment.id, companyId, 'Opening Balance Adjustments', 'Capital Account', new Date().toISOString()]
      );
    }
    const sums = asRows(this.database.prepare(
      'SELECT COALESCE(SUM(opening_debit_minor), 0) AS debits, COALESCE(SUM(opening_credit_minor), 0) AS credits FROM ledgers WHERE company_id = ? AND name <> ?',
      [companyId, 'Opening Balance Adjustments']
    ))[0];
    const net = Number(sums.debits) - Number(sums.credits);
    if (!Number.isSafeInteger(net)) throw new Error('Opening balances are too large to total safely.');
    this.database.run(
      'UPDATE ledgers SET opening_debit_minor = ?, opening_credit_minor = ? WHERE id = ?',
      [Math.max(-net, 0), Math.max(net, 0), adjustment.id]
    );
  }

  createLedger(companyId, input) {
    const name = String(input?.name || '').trim();
    const groupName = String(input?.groupName || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Ledger name must be between 2 and 80 characters.');
    if (!LEDGER_GROUPS.has(groupName)) throw new Error('Choose a valid ledger group.');
    const exists = asRows(this.database.prepare('SELECT id FROM ledgers WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (exists) throw new Error('A ledger with that name already exists in this company.');
    const openingAmount = parseRupees(input?.openingAmount || '0');
    if (openingAmount < 0) throw new Error('Opening balance cannot be negative. Choose debit or credit instead.');
    if (openingAmount > 0 && (INCOME_GROUPS.has(groupName) || EXPENSE_GROUPS.has(groupName))) {
      throw new Error('Opening balances belong on balance-sheet ledgers, not income or expense ledgers.');
    }
    const openingSide = String(input?.openingSide || 'debit').toLowerCase();
    if (!['debit', 'credit'].includes(openingSide)) throw new Error('Choose debit or credit for the opening balance.');
    const id = randomUUID();
    const debit = openingSide === 'debit' ? openingAmount : 0;
    const credit = openingSide === 'credit' ? openingAmount : 0;
    this.mutate(() => {
      this.database.run(
        'INSERT INTO ledgers (id, company_id, name, group_name, opening_debit_minor, opening_credit_minor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, companyId, name, groupName, debit, credit, new Date().toISOString()]
      );
      this.balanceOpeningAdjustment(companyId);
    });
    return this.getWorkspaceState();
  }

  updateLedger(companyId, ledgerId, input) {
    const current = asRows(this.database.prepare(
      'SELECT * FROM ledgers WHERE id = ? AND company_id = ?',
      [ledgerId, companyId]
    ))[0];
    if (!current) throw new Error('That ledger could not be found.');
    if (current.name === 'Opening Balance Adjustments') throw new Error('The opening adjustment ledger is managed automatically.');
    const name = String(input?.name || '').trim();
    const groupName = String(input?.groupName || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Ledger name must be between 2 and 80 characters.');
    if (!LEDGER_GROUPS.has(groupName)) throw new Error('Choose a valid ledger group.');
    const duplicate = asRows(this.database.prepare(
      'SELECT id FROM ledgers WHERE company_id = ? AND name = ? AND id <> ?',
      [companyId, name, ledgerId]
    )).length > 0;
    if (duplicate) throw new Error('A ledger with that name already exists in this company.');
    const openingAmount = parseRupees(input?.openingAmount || '0');
    if (openingAmount < 0) throw new Error('Opening balance cannot be negative. Choose debit or credit instead.');
    if (openingAmount > 0 && (INCOME_GROUPS.has(groupName) || EXPENSE_GROUPS.has(groupName))) {
      throw new Error('Opening balances belong on balance-sheet ledgers, not income or expense ledgers.');
    }
    const openingSide = String(input?.openingSide || 'debit').toLowerCase();
    if (!['debit', 'credit'].includes(openingSide)) throw new Error('Choose debit or credit for the opening balance.');
    const newDebit = openingSide === 'debit' ? openingAmount : 0;
    const newCredit = openingSide === 'credit' ? openingAmount : 0;
    const openingChanged = newDebit !== Number(current.opening_debit_minor) || newCredit !== Number(current.opening_credit_minor);
    const groupChanged = groupName !== current.group_name;
    if (openingChanged || groupChanged) {
      const used = asRows(this.database.prepare(
        "SELECT COUNT(*) AS count FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id WHERE l.ledger_id = ? AND v.status = 'Posted'",
        [ledgerId]
      ))[0].count;
      const statementUses = asRows(this.database.prepare(
        'SELECT COUNT(*) AS count FROM bank_statement_imports WHERE ledger_id = ?', [ledgerId]
      ))[0].count;
      if (Number(used) > 0) {
        throw new Error('This ledger has posted transactions. Change its balance or group with an adjustment workflow instead.');
      }
      if (groupChanged && Number(statementUses) > 0) throw new Error('This ledger has imported bank statement history. Keep it in the Bank Accounts group.');
    }
    this.mutate(() => {
      this.database.run(
        'UPDATE ledgers SET name = ?, group_name = ?, opening_debit_minor = ?, opening_credit_minor = ? WHERE id = ?',
        [name, groupName, newDebit, newCredit, ledgerId]
      );
      this.balanceOpeningAdjustment(companyId);
    });
    return this.getWorkspaceState();
  }

  validateVoucherLedgers(companyId, lines) {
    const ledgerIds = new Set(asRows(this.database.prepare(
      'SELECT id FROM ledgers WHERE company_id = ?',
      [companyId]
    )).map((row) => row.id));
    if (lines.some((line) => !ledgerIds.has(line.ledgerId))) {
      throw new Error('Select a ledger from this company for every line.');
    }
  }

  assertVoucherDate(companyId, date) {
    const company = asRows(this.database.prepare(
      'SELECT books_start_date FROM companies WHERE id = ?',
      [companyId]
    ))[0];
    if (!company) throw new Error('That company could not be found.');
    if (date < company.books_start_date) throw new Error('Voucher date must be on or after the company books starting date.');
  }

  insertVoucherLines(voucherId, lines) {
    for (const line of lines) {
      const lineId = randomUUID();
      this.database.run(
        'INSERT INTO voucher_lines (id, voucher_id, ledger_id, debit_minor, credit_minor) VALUES (?, ?, ?, ?, ?)',
        [lineId, voucherId, line.ledgerId, line.debit, line.credit]
      );
      if (line.costCentreId) {
        const amount = line.debit > 0 ? line.debit : line.credit;
        this.database.run(
          'INSERT INTO cost_allocations (id, voucher_line_id, cost_centre_id, amount_minor) VALUES (?, ?, ?, ?)',
          [randomUUID(), lineId, line.costCentreId, amount]
        );
      }
      this.autoMatchBankBookLine(lineId);
    }
  }

  createBankReconciliationMatch(companyId, statementLineId, voucherLineId, matchType) {
    const statementLine = asRows(this.database.prepare(
      'SELECT s.id, s.ledger_id, s.date, s.reference, s.amount_minor FROM bank_statement_lines s ' +
      'JOIN bank_statement_imports i ON i.id = s.import_id WHERE s.id = ? AND i.company_id = ?',
      [statementLineId, companyId]
    ))[0];
    const bookLine = asRows(this.database.prepare(
      'SELECT l.id, l.ledger_id, l.debit_minor, l.credit_minor, v.id AS voucher_id, v.date, v.number, v.type, v.status ' +
      'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id JOIN ledgers a ON a.id = l.ledger_id ' +
      "WHERE l.id = ? AND v.company_id = ? AND v.status = 'Posted' AND a.group_name = 'Bank Accounts'",
      [voucherLineId, companyId]
    ))[0];
    if (!statementLine || !bookLine || statementLine.ledger_id !== bookLine.ledger_id) throw new Error('Choose a bank statement entry and book transaction from the same bank ledger.');
    if (Number(bookLine.debit_minor) - Number(bookLine.credit_minor) !== Number(statementLine.amount_minor)) {
      throw new Error('The book and bank amounts must match exactly before reconciliation.');
    }
    const alreadyMatched = asRows(this.database.prepare(
      'SELECT id FROM bank_reconciliation_matches WHERE statement_line_id = ? OR voucher_line_id = ?',
      [statementLineId, voucherLineId]
    )).length > 0;
    if (alreadyMatched) throw new Error('One of these transactions is already reconciled.');
    this.database.run(
      'INSERT INTO bank_reconciliation_matches (id, statement_line_id, voucher_line_id, match_type, matched_at) VALUES (?, ?, ?, ?, ?)',
      [randomUUID(), statementLineId, voucherLineId, matchType, new Date().toISOString()]
    );
    this.recordVoucherEvent(companyId, bookLine.voucher_id, 'Bank reconciled', {
      statement_line_id: statementLineId, statement_date: statementLine.date,
      statement_reference: statementLine.reference, amount_minor: statementLine.amount_minor,
      match_type: matchType
    });
    return { bookLine, statementLine };
  }

  autoMatchBankStatementLine(companyId, statementLineId) {
    const bankLine = asRows(this.database.prepare(
      'SELECT s.id, s.ledger_id, s.date, s.amount_minor FROM bank_statement_lines s ' +
      'JOIN bank_statement_imports i ON i.id = s.import_id WHERE s.id = ? AND i.company_id = ?',
      [statementLineId, companyId]
    ))[0];
    if (!bankLine) return false;
    return this.refreshAutomaticBankMatch(companyId, bankLine.ledger_id, bankLine.date, bankLine.amount_minor);
  }

  autoMatchBankBookLine(voucherLineId) {
    const bookLine = asRows(this.database.prepare(
      "SELECT l.id, l.ledger_id, l.debit_minor - l.credit_minor AS amount_minor, v.company_id, v.date FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id JOIN ledgers a ON a.id = l.ledger_id WHERE l.id = ? AND a.group_name = 'Bank Accounts' AND v.status = 'Posted'",
      [voucherLineId]
    ))[0];
    if (!bookLine) return false;
    return this.refreshAutomaticBankMatch(bookLine.company_id, bookLine.ledger_id, bookLine.date, bookLine.amount_minor);
  }

  refreshAutomaticBankMatch(companyId, ledgerId, date, amountMinor) {
    const statementRows = asRows(this.database.prepare(
      'SELECT s.id, m.id AS match_id, m.match_type, m.voucher_line_id, v.id AS voucher_id FROM bank_statement_lines s ' +
      'LEFT JOIN bank_reconciliation_matches m ON m.statement_line_id = s.id ' +
      'JOIN bank_statement_imports i ON i.id = s.import_id ' +
      'LEFT JOIN voucher_lines l ON l.id = m.voucher_line_id LEFT JOIN vouchers v ON v.id = l.voucher_id ' +
      'WHERE i.company_id = ? AND s.ledger_id = ? AND s.date = ? AND s.amount_minor = ?',
      [companyId, ledgerId, date, amountMinor]
    ));
    const bookRows = asRows(this.database.prepare(
      "SELECT l.id, v.id AS voucher_id FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id WHERE l.ledger_id = ? AND v.company_id = ? AND v.status = 'Posted' AND v.date = ? AND l.debit_minor - l.credit_minor = ?",
      [ledgerId, companyId, date, amountMinor]
    ));
    const automaticMatches = statementRows.filter((row) => row.match_type === 'Automatic' && row.match_id);
    if (statementRows.length !== 1 || bookRows.length !== 1) {
      for (const match of automaticMatches) {
        this.database.run('DELETE FROM bank_reconciliation_matches WHERE id = ?', [match.match_id]);
        if (match.voucher_id) this.recordVoucherEvent(companyId, match.voucher_id, 'Automatic bank match removed', {
          statement_line_id: match.id, reason: 'Matching date and amount is no longer unique'
        });
      }
      return false;
    }
    if (statementRows[0].match_id || asRows(this.database.prepare(
      'SELECT id FROM bank_reconciliation_matches WHERE voucher_line_id = ?', [bookRows[0].id]
    )).length) return false;
    this.createBankReconciliationMatch(companyId, statementRows[0].id, bookRows[0].id, 'Automatic');
    return true;
  }

  unlinkVoucherBankMatches(companyId, voucherId) {
    const matches = asRows(this.database.prepare(
      'SELECT m.id, m.statement_line_id, s.date AS statement_date, s.reference, s.amount_minor, l.id AS voucher_line_id ' +
      'FROM bank_reconciliation_matches m JOIN bank_statement_lines s ON s.id = m.statement_line_id ' +
      'JOIN voucher_lines l ON l.id = m.voucher_line_id WHERE l.voucher_id = ?',
      [voucherId]
    ));
    for (const match of matches) {
      this.database.run('DELETE FROM bank_reconciliation_matches WHERE id = ?', [match.id]);
      this.recordVoucherEvent(companyId, voucherId, 'Bank reconciliation unlinked', {
        statement_line_id: match.statement_line_id, statement_date: match.statement_date,
        statement_reference: match.reference, amount_minor: match.amount_minor
      });
    }
  }

  recordVoucherEvent(companyId, voucherId, eventType, details) {
    this.database.run(
      'INSERT INTO voucher_events (id, company_id, voucher_id, event_type, details_json, occurred_at) VALUES (?, ?, ?, ?, ?, ?)',
      [randomUUID(), companyId, voucherId, eventType, JSON.stringify(details), new Date().toISOString()]
    );
  }

  createVoucher(companyId, input) {
    const normalized = normalizeVoucherInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    this.validateVoucherLedgers(companyId, normalized.lines);
    const id = randomUUID();
    this.mutate(() => {
      const next = asRows(this.database.prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM vouchers WHERE company_id = ?',
        [companyId]
      ))[0].next_number;
      const voucherCode = this.allocateVoucherCode(companyId, normalized.type);
      this.database.run(
        'INSERT INTO vouchers (id, company_id, number, voucher_code, date, type, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, companyId, next, voucherCode, normalized.date, normalized.type, normalized.narration, 'Posted', new Date().toISOString()]
      );
      this.insertVoucherLines(id, normalized.lines);
      this.recordVoucherEvent(companyId, id, 'Created', {
        date: normalized.date, type: normalized.type, narration: normalized.narration, lines: normalized.lines
      });
    });
    return this.getWorkspaceState();
  }

  getVoucher(companyId, voucherId) {
    const voucher = asRows(this.database.prepare(
      'SELECT id, company_id, number, voucher_code, date, due_date, type, narration, status, cancelled_at, party_id, place_of_supply_code, seller_snapshot_json, party_snapshot_json, taxable_minor, tax_minor, total_minor, created_at FROM vouchers WHERE id = ? AND company_id = ?',
      [voucherId, companyId]
    ))[0];
    if (!voucher) throw new Error('That voucher could not be found.');
    const lines = asRows(this.database.prepare(
      'SELECT l.id, l.ledger_id, a.name AS ledger_name, l.debit_minor, l.credit_minor, ca.cost_centre_id, cc.name AS cost_centre_name FROM voucher_lines l JOIN ledgers a ON a.id = l.ledger_id LEFT JOIN cost_allocations ca ON ca.voucher_line_id = l.id LEFT JOIN cost_centres cc ON cc.id = ca.cost_centre_id WHERE l.voucher_id = ? ORDER BY l.rowid',
      [voucherId]
    ));
    const invoiceLines = asRows(this.database.prepare(
      'SELECT item_id, order_line_id, tracking_number, line_number, item_name, hsn_sac, unit, quantity_milli, unit_rate_minor, discount_minor, taxable_minor, gst_rate_bp, cgst_minor, sgst_minor, igst_minor FROM tax_invoice_lines WHERE voucher_id = ? ORDER BY line_number',
      [voucherId]
    ));
    const stockLines = asRows(this.database.prepare(
      'SELECT s.item_id, s.line_number, s.direction, s.quantity_milli, s.unit_rate_minor, s.amount_minor, i.name AS item_name, i.unit ' +
      'FROM stock_journal_lines s JOIN inventory_items i ON i.id = s.item_id WHERE s.voucher_id = ? ORDER BY s.line_number',
      [voucherId]
    ));
    const events = asRows(this.database.prepare(
      'SELECT event_type, details_json, occurred_at FROM voucher_events WHERE voucher_id = ? ORDER BY occurred_at DESC',
      [voucherId]
    )).map((event) => ({
      event_type: event.event_type, occurred_at: event.occurred_at, details: JSON.parse(event.details_json || '{}')
    }));
    const settlements = asRows(this.database.prepare(
      'SELECT bs.id, bs.amount_minor, sv.id AS settlement_voucher_id, sv.number, sv.date, sv.type, sv.status ' +
      'FROM bill_settlements bs JOIN vouchers sv ON sv.id = bs.settlement_voucher_id ' +
      'WHERE bs.bill_voucher_id = ? ORDER BY sv.date, sv.number',
      [voucherId]
    ));
    return {
      ...voucher, lines, invoiceLines, stockLines, settlements,
      seller: JSON.parse(voucher.seller_snapshot_json || '{}'),
      party: JSON.parse(voucher.party_snapshot_json || '{}'),
      events
    };
  }

  updateVoucher(companyId, voucherId, input) {
    const current = this.getVoucher(companyId, voucherId);
    if (current.status !== 'Posted') throw new Error('Cancelled vouchers cannot be edited.');
    if (current.party_id) throw new Error('Edit this GST tax invoice from the invoice editor.');
    if (current.type === 'Stock Journal') throw new Error('Edit this inventory voucher from the Stock Journal editor.');
    const normalized = normalizeVoucherInput(input);
    this.assertVoucherDate(companyId, normalized.date);
    this.validateVoucherLedgers(companyId, normalized.lines);
    this.mutate(() => {
      this.unlinkVoucherBankMatches(companyId, voucherId);
      this.database.run(
        'UPDATE vouchers SET date = ?, type = ?, narration = ? WHERE id = ? AND company_id = ?',
        [normalized.date, normalized.type, normalized.narration, voucherId, companyId]
      );
      this.database.run('DELETE FROM voucher_lines WHERE voucher_id = ?', [voucherId]);
      this.insertVoucherLines(voucherId, normalized.lines);
      this.recordVoucherEvent(companyId, voucherId, 'Edited', {
        before: {
          date: current.date, type: current.type, narration: current.narration,
          lines: current.lines.map((line) => ({ ledgerId: line.ledger_id, debit_minor: line.debit_minor, credit_minor: line.credit_minor }))
        },
        after: {
          date: normalized.date, type: normalized.type, narration: normalized.narration, lines: normalized.lines
        }
      });
    });
    return this.getWorkspaceState();
  }

  cancelVoucher(companyId, voucherId) {
    const current = this.getVoucher(companyId, voucherId);
    if (current.status !== 'Posted') throw new Error('That voucher is already cancelled.');
    if (current.party_id && current.settlements.some((settlement) => settlement.status === 'Posted')) {
      throw new Error('Cancel the linked receipts or payments before cancelling this invoice.');
    }
    const allocatedBills = asRows(this.database.prepare(
      'SELECT bill_voucher_id, amount_minor FROM bill_settlements WHERE settlement_voucher_id = ?',
      [voucherId]
    ));
    this.mutate(() => {
      this.unlinkVoucherBankMatches(companyId, voucherId);
      const cancelledAt = new Date().toISOString();
      this.database.run(
        "UPDATE vouchers SET status = 'Cancelled', cancelled_at = ? WHERE id = ? AND company_id = ?",
        [cancelledAt, voucherId, companyId]
      );
      this.recordVoucherEvent(companyId, voucherId, 'Cancelled', { previous_status: current.status, cancelled_at: cancelledAt });
      for (const allocation of allocatedBills) {
        this.recordVoucherEvent(companyId, allocation.bill_voucher_id, 'Settlement cancelled', {
          settlement_voucher_id: voucherId, amount_minor: allocation.amount_minor, cancelled_at: cancelledAt
        });
      }
    });
    return this.getWorkspaceState();
  }

  backupTo(filePath) {
    fs.writeFileSync(filePath, Buffer.from(this.database.export()));
  }

  exportVouchersCsv(companyId, filePath) {
    const rows = asRows(this.database.prepare(`
      SELECT v.number AS voucher_number, v.date, v.type, v.status, v.narration, a.name AS ledger,
        l.debit_minor, l.credit_minor, 'Ledger' AS line_kind, '' AS item, '' AS direction,
        NULL AS quantity_milli, NULL AS unit_rate_minor, NULL AS stock_value_minor, l.rowid AS sequence
      FROM vouchers v JOIN voucher_lines l ON l.voucher_id = v.id
      JOIN ledgers a ON a.id = l.ledger_id
      WHERE v.company_id = ?
      UNION ALL
      SELECT v.number AS voucher_number, v.date, v.type, v.status, v.narration, '' AS ledger,
        NULL AS debit_minor, NULL AS credit_minor, 'Inventory' AS line_kind, i.name AS item, s.direction,
        s.quantity_milli, s.unit_rate_minor, s.amount_minor AS stock_value_minor, s.line_number AS sequence
      FROM vouchers v JOIN stock_journal_lines s ON s.voucher_id = v.id
      JOIN inventory_items i ON i.id = s.item_id
      WHERE v.company_id = ?
      ORDER BY date, voucher_number, sequence
    `, [companyId, companyId]));
    const columns = ['voucher_number', 'date', 'type', 'status', 'narration', 'ledger', 'debit_inr', 'credit_inr', 'line_kind', 'item', 'direction', 'quantity', 'unit_rate_inr', 'stock_value_inr'];
    const csvValue = (value) => {
      let text = String(value ?? '');
      if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = "'" + text;
      return '\"' + text.replaceAll('\"', '\"\"') + '\"';
    };
    const content = [columns.join(','), ...rows.map((row) => [
      row.voucher_number, row.date, row.type, row.status, row.narration, row.ledger,
      row.debit_minor === null ? '' : moneyText(row.debit_minor),
      row.credit_minor === null ? '' : moneyText(row.credit_minor),
      row.line_kind, row.item, row.direction,
      row.quantity_milli === null ? '' : (Number(row.quantity_milli) / 1000).toFixed(3),
      row.unit_rate_minor === null ? '' : moneyText(row.unit_rate_minor),
      row.stock_value_minor === null ? '' : moneyText(row.stock_value_minor)
    ].map(csvValue).join(','))].join('\r\n');
    fs.writeFileSync(filePath, '\uFEFF' + content, 'utf8');
    return rows.length;
  }

  updateVoucherNumbering(companyId, input) {
    const voucherType = String(input?.voucherType || '').trim();
    if (!DEFAULT_VOUCHER_PREFIXES[voucherType]) throw new Error('Choose a valid voucher type.');
    const prefix = String(input?.prefix || '').trim().toUpperCase().slice(0, 10);
    if (!/^[A-Z0-9-]{1,10}$/.test(prefix)) throw new Error('Prefix must be 1 to 10 letters, digits, or hyphens.');
    const nextNumber = Number(input?.nextNumber);
    if (!Number.isInteger(nextNumber) || nextNumber < 1 || nextNumber > 9999999) throw new Error('Next number must be a positive integer.');
    this.mutate(() => {
      this.seedCompanyDefaults(companyId);
      this.database.run(
        'UPDATE voucher_numbering SET prefix = ?, next_number = ? WHERE company_id = ? AND voucher_type = ?',
        [prefix, nextNumber, companyId, voucherType]
      );
    });
    return this.getWorkspaceState();
  }

  createCostCentre(companyId, input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Cost centre name must be between 2 and 80 characters.');
    const parentId = input?.parentId ? String(input.parentId) : null;
    if (parentId) {
      const parent = asRows(this.database.prepare('SELECT id FROM cost_centres WHERE id = ? AND company_id = ?', [parentId, companyId]))[0];
      if (!parent) throw new Error('Choose a valid parent cost centre from this company.');
    }
    const duplicate = asRows(this.database.prepare('SELECT id FROM cost_centres WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (duplicate) throw new Error('A cost centre with that name already exists in this company.');
    this.mutate(() => this.database.run(
      'INSERT INTO cost_centres (id, company_id, name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [randomUUID(), companyId, name, parentId, new Date().toISOString()]
    ));
    return this.getWorkspaceState();
  }

  updateCostCentre(companyId, centreId, input) {
    const current = asRows(this.database.prepare('SELECT id FROM cost_centres WHERE id = ? AND company_id = ?', [centreId, companyId]))[0];
    if (!current) throw new Error('That cost centre could not be found.');
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Cost centre name must be between 2 and 80 characters.');
    const parentId = input?.parentId ? String(input.parentId) : null;
    if (parentId === centreId) throw new Error('A cost centre cannot be its own parent.');
    if (parentId) {
      const parent = asRows(this.database.prepare('SELECT id FROM cost_centres WHERE id = ? AND company_id = ?', [parentId, companyId]))[0];
      if (!parent) throw new Error('Choose a valid parent cost centre from this company.');
    }
    const duplicate = asRows(this.database.prepare('SELECT id FROM cost_centres WHERE company_id = ? AND name = ? AND id <> ?', [companyId, name, centreId])).length > 0;
    if (duplicate) throw new Error('A cost centre with that name already exists in this company.');
    this.mutate(() => this.database.run(
      'UPDATE cost_centres SET name = ?, parent_id = ? WHERE id = ? AND company_id = ?',
      [name, parentId, centreId, companyId]
    ));
    return this.getWorkspaceState();
  }

  getCostCentreReport(companyId, input) {
    const range = normalizeDateRange(input);
    this.assertBookRange(companyId, range);
    const rows = asRows(this.database.prepare(
      'SELECT c.id, c.name, c.parent_id, p.name AS parent_name, ' +
      "COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date BETWEEN ? AND ? THEN l.debit_minor ELSE 0 END), 0) AS debit_minor, " +
      "COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date BETWEEN ? AND ? THEN l.credit_minor ELSE 0 END), 0) AS credit_minor, " +
      "COUNT(DISTINCT CASE WHEN v.status = 'Posted' AND v.date BETWEEN ? AND ? THEN v.id END) AS voucher_count " +
      'FROM cost_centres c LEFT JOIN cost_centres p ON p.id = c.parent_id ' +
      'LEFT JOIN cost_allocations ca ON ca.cost_centre_id = c.id ' +
      'LEFT JOIN voucher_lines l ON l.id = ca.voucher_line_id ' +
      'LEFT JOIN vouchers v ON v.id = l.voucher_id AND v.company_id = c.company_id ' +
      'WHERE c.company_id = ? GROUP BY c.id ORDER BY c.name',
      [range.from, range.to, range.from, range.to, range.from, range.to, companyId]
    )).map((row) => ({
      ...row,
      net_minor: Number(row.credit_minor) - Number(row.debit_minor)
    }));
    return { range, rows };
  }

  createBudget(companyId, input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Budget name must be between 2 and 80 characters.');
    const ledgerId = String(input?.ledgerId || '');
    const ledger = asRows(this.database.prepare('SELECT id FROM ledgers WHERE id = ? AND company_id = ?', [ledgerId, companyId]))[0];
    if (!ledger) throw new Error('Choose a valid ledger from this company.');
    const costCentreId = input?.costCentreId ? String(input.costCentreId) : null;
    if (costCentreId) {
      const centre = asRows(this.database.prepare('SELECT id FROM cost_centres WHERE id = ? AND company_id = ?', [costCentreId, companyId]))[0];
      if (!centre) throw new Error('Choose a valid cost centre from this company.');
    }
    const range = normalizeDateRange({ from: input?.periodFrom, to: input?.periodTo });
    const amountMinor = parseRupees(input?.amount || '0');
    if (amountMinor < 0) throw new Error('Budget amount cannot be negative.');
    this.mutate(() => this.database.run(
      'INSERT INTO budgets (id, company_id, name, ledger_id, cost_centre_id, period_from, period_to, amount_minor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [randomUUID(), companyId, name, ledgerId, costCentreId, range.from, range.to, amountMinor, new Date().toISOString()]
    ));
    return this.getWorkspaceState();
  }

  getBudgetReport(companyId) {
    const budgets = asRows(this.database.prepare(
      'SELECT b.id, b.name, b.ledger_id, l.name AS ledger_name, l.group_name, b.cost_centre_id, c.name AS cost_centre_name, b.period_from, b.period_to, b.amount_minor ' +
      'FROM budgets b JOIN ledgers l ON l.id = b.ledger_id LEFT JOIN cost_centres c ON c.id = b.cost_centre_id ' +
      'WHERE b.company_id = ? ORDER BY b.period_from DESC, b.name',
      [companyId]
    ));
    const rows = budgets.map((budget) => {
      const params = [budget.ledger_id, companyId, 'Posted', budget.period_from, budget.period_to];
      let sql = 'SELECT COALESCE(SUM(l.debit_minor), 0) AS debits, COALESCE(SUM(l.credit_minor), 0) AS credits ' +
        'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id ';
      if (budget.cost_centre_id) {
        sql += 'JOIN cost_allocations ca ON ca.voucher_line_id = l.id ';
      }
      sql += 'WHERE l.ledger_id = ? AND v.company_id = ? AND v.status = ? AND v.date BETWEEN ? AND ?';
      if (budget.cost_centre_id) {
        sql += ' AND ca.cost_centre_id = ?';
        params.push(budget.cost_centre_id);
      }
      const actual = asRows(this.database.prepare(sql, params))[0];
      const isIncome = INCOME_GROUPS.has(budget.group_name);
      const actualMinor = isIncome
        ? Number(actual.credits) - Number(actual.debits)
        : Math.abs(Number(actual.debits) - Number(actual.credits));
      const varianceMinor = Number(budget.amount_minor) - actualMinor;
      return { ...budget, actual_minor: actualMinor, variance_minor: varianceMinor };
    });
    return { rows };
  }

  getComparativeTrialBalance(companyId, input) {
    const rangeA = normalizeDateRange({ from: input?.fromA, to: input?.toA });
    const rangeB = normalizeDateRange({ from: input?.fromB, to: input?.toB });
    this.assertBookRange(companyId, rangeA);
    this.assertBookRange(companyId, rangeB);
    const ledgers = asRows(this.database.prepare(
      'SELECT id, name, group_name FROM ledgers WHERE company_id = ? ORDER BY name',
      [companyId]
    ));
    const periodNet = (range) => {
      const rows = asRows(this.database.prepare(
        'SELECT l.ledger_id, COALESCE(SUM(l.debit_minor - l.credit_minor), 0) AS net_minor ' +
        'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id ' +
        "WHERE v.company_id = ? AND v.status = 'Posted' AND v.date BETWEEN ? AND ? GROUP BY l.ledger_id",
        [companyId, range.from, range.to]
      ));
      return new Map(rows.map((r) => [r.ledger_id, Number(r.net_minor)]));
    };
    const mapA = periodNet(rangeA);
    const mapB = periodNet(rangeB);
    const rows = ledgers.map((ledger) => {
      const netA = mapA.get(ledger.id) || 0;
      const netB = mapB.get(ledger.id) || 0;
      return {
        ...ledger,
        period_a_minor: netA,
        period_b_minor: netB,
        variance_minor: netB - netA
      };
    }).filter((row) => row.period_a_minor !== 0 || row.period_b_minor !== 0);
    return { rangeA, rangeB, rows };
  }

  getComparativeProfitAndLoss(companyId, input) {
    const rangeA = normalizeDateRange({ from: input?.fromA, to: input?.toA });
    const rangeB = normalizeDateRange({ from: input?.fromB, to: input?.toB });
    this.assertBookRange(companyId, rangeA);
    this.assertBookRange(companyId, rangeB);
    const ledgers = asRows(this.database.prepare(
      'SELECT id, name, group_name FROM ledgers WHERE company_id = ? ORDER BY name',
      [companyId]
    ));
    const periodMap = (range) => new Map(asRows(this.database.prepare(
      'SELECT l.ledger_id, COALESCE(SUM(l.debit_minor), 0) AS debits, COALESCE(SUM(l.credit_minor), 0) AS credits ' +
      'FROM voucher_lines l JOIN vouchers v ON v.id = l.voucher_id ' +
      "WHERE v.company_id = ? AND v.status = 'Posted' AND v.date BETWEEN ? AND ? GROUP BY l.ledger_id",
      [companyId, range.from, range.to]
    )).map((r) => [r.ledger_id, r]));
    const mapA = periodMap(rangeA);
    const mapB = periodMap(rangeB);
    const buildRows = (groups, isIncome) => ledgers.filter((l) => groups.has(l.group_name)).map((l) => {
      const a = mapA.get(l.id) || { debits: 0, credits: 0 };
      const b = mapB.get(l.id) || { debits: 0, credits: 0 };
      const amtA = isIncome ? Number(a.credits) - Number(a.debits) : Number(a.debits) - Number(a.credits);
      const amtB = isIncome ? Number(b.credits) - Number(b.debits) : Number(b.debits) - Number(b.credits);
      return { ...l, period_a_minor: amtA, period_b_minor: amtB, variance_minor: amtB - amtA };
    }).filter((row) => row.period_a_minor !== 0 || row.period_b_minor !== 0);
    const income = buildRows(INCOME_GROUPS, true);
    const expenses = buildRows(EXPENSE_GROUPS, false);
    const incomeTotalA = income.reduce((s, r) => s + r.period_a_minor, 0);
    const incomeTotalB = income.reduce((s, r) => s + r.period_b_minor, 0);
    const expenseTotalA = expenses.reduce((s, r) => s + r.period_a_minor, 0);
    const expenseTotalB = expenses.reduce((s, r) => s + r.period_b_minor, 0);
    return {
      rangeA, rangeB, income, expenses,
      totals: {
        incomeA: incomeTotalA, incomeB: incomeTotalB,
        expenseA: expenseTotalA, expenseB: expenseTotalB,
        netProfitA: incomeTotalA - expenseTotalA,
        netProfitB: incomeTotalB - expenseTotalB
      }
    };
  }

  createCurrency(companyId, input) {
    const code = String(input?.code || '').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) throw new Error('Currency code must be a 3-letter ISO code (e.g. USD, EUR).');
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 60) throw new Error('Currency name must be between 2 and 60 characters.');
    const symbol = String(input?.symbol || '').trim().slice(0, 6);
    if (!symbol) throw new Error('Enter a currency symbol.');
    const decimalPlaces = Number(input?.decimalPlaces ?? 2);
    if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 4) throw new Error('Decimal places must be between 0 and 4.');
    const rate = parseRupees(input?.exchangeRate || '1');
    if (rate <= 0) throw new Error('Exchange rate must be greater than zero.');
    const rateBp = rate * 100;
    const duplicate = asRows(this.database.prepare('SELECT id FROM currencies WHERE company_id = ? AND code = ?', [companyId, code])).length > 0;
    if (duplicate) throw new Error('That currency already exists in this company.');
    this.mutate(() => this.database.run(
      'INSERT INTO currencies (id, company_id, code, name, symbol, decimal_places, is_base, exchange_rate_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)',
      [randomUUID(), companyId, code, name, symbol, decimalPlaces, rateBp, new Date().toISOString()]
    ));
    return this.getWorkspaceState();
  }

  updateCurrencyRate(companyId, currencyId, rateInput) {
    const currency = asRows(this.database.prepare('SELECT id, is_base FROM currencies WHERE id = ? AND company_id = ?', [currencyId, companyId]))[0];
    if (!currency) throw new Error('That currency could not be found.');
    if (currency.is_base) throw new Error('The base currency rate is always 1.00.');
    const rate = parseRupees(rateInput || '0');
    if (rate <= 0) throw new Error('Exchange rate must be greater than zero.');
    this.mutate(() => this.database.run(
      'UPDATE currencies SET exchange_rate_bp = ? WHERE id = ? AND company_id = ?',
      [rate * 100, currencyId, companyId]
    ));
    return this.getWorkspaceState();
  }

  updateCurrencyDetails(companyId, currencyId, input) {
    const currency = asRows(this.database.prepare('SELECT id, is_base FROM currencies WHERE id = ? AND company_id = ?', [currencyId, companyId]))[0];
    if (!currency) throw new Error('That currency could not be found.');
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 60) throw new Error('Currency name must be between 2 and 60 characters.');
    const symbol = String(input?.symbol || '').trim().slice(0, 8);
    if (!symbol) throw new Error('Enter a currency symbol.');
    const decimalPlaces = Number(input?.decimalPlaces ?? 2);
    if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 4) throw new Error('Decimal places must be between 0 and 4.');
    let rateBp = 10000;
    if (!currency.is_base) {
      const numericRate = Number(input?.exchangeRate);
      if (!Number.isFinite(numericRate) || numericRate <= 0) throw new Error('Exchange rate must be greater than zero.');
      rateBp = Math.max(1, Math.round(numericRate * 10000));
    }
    this.mutate(() => this.database.run(
      'UPDATE currencies SET name = ?, symbol = ?, decimal_places = ?, exchange_rate_bp = ? WHERE id = ? AND company_id = ?',
      [name, symbol, decimalPlaces, rateBp, currencyId, companyId]
    ));
    return this.getWorkspaceState();
  }

  syncLiveCurrencies(companyId, ratesMap, getMeta) {
    const existingRows = asRows(this.database.prepare('SELECT id, code, is_base FROM currencies WHERE company_id = ?', [companyId]));
    const existingByCode = new Map(existingRows.map((r) => [String(r.code).toUpperCase(), r]));
    const now = new Date().toISOString();
    let count = 0;

    this.mutate(() => {
      for (const [rawCode, rawRate] of Object.entries(ratesMap || {})) {
        const code = String(rawCode || '').trim().toUpperCase();
        const numericRate = Number(rawRate);
        if (!/^[A-Z]{3}$/.test(code) || !Number.isFinite(numericRate) || numericRate <= 0) continue;
        const rateBp = Math.max(1, Math.round(numericRate * 10000));
        const existing = existingByCode.get(code);
        if (existing) {
          if (!existing.is_base) {
            this.database.run('UPDATE currencies SET exchange_rate_bp = ? WHERE id = ? AND company_id = ?', [rateBp, existing.id, companyId]);
            count += 1;
          }
        } else {
          const meta = getMeta(code);
          this.database.run(
            'INSERT INTO currencies (id, company_id, code, name, symbol, decimal_places, is_base, exchange_rate_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)',
            [randomUUID(), companyId, code, meta.name, meta.symbol, meta.decimals, rateBp, now]
          );
          count += 1;
        }
      }
    });

    return { workspace: this.getWorkspaceState(), count };
  }

  createStockGroup(companyId, input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Stock group name must be between 2 and 80 characters.');
    const parentId = input?.parentId ? String(input.parentId) : null;
    if (parentId) {
      const parent = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE id = ? AND company_id = ?', [parentId, companyId]))[0];
      if (!parent) throw new Error('Choose a valid parent stock group from this company.');
    }
    const duplicate = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (duplicate) throw new Error('A stock group with that name already exists in this company.');
    this.mutate(() => this.database.run(
      'INSERT INTO stock_groups (id, company_id, name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [randomUUID(), companyId, name, parentId, new Date().toISOString()]
    ));
    return this.getWorkspaceState();
  }

  updateStockGroup(companyId, groupId, input) {
    const current = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE id = ? AND company_id = ?', [groupId, companyId]))[0];
    if (!current) throw new Error('That stock group could not be found.');
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Stock group name must be between 2 and 80 characters.');
    const parentId = input?.parentId ? String(input.parentId) : null;
    if (parentId === groupId) throw new Error('A stock group cannot be its own parent.');
    if (parentId) {
      const parent = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE id = ? AND company_id = ?', [parentId, companyId]))[0];
      if (!parent) throw new Error('Choose a valid parent stock group from this company.');
    }
    const duplicate = asRows(this.database.prepare('SELECT id FROM stock_groups WHERE company_id = ? AND name = ? AND id <> ?', [companyId, name, groupId])).length > 0;
    if (duplicate) throw new Error('A stock group with that name already exists in this company.');
    this.mutate(() => this.database.run(
      'UPDATE stock_groups SET name = ?, parent_id = ? WHERE id = ? AND company_id = ?',
      [name, parentId, groupId, companyId]
    ));
    return this.getWorkspaceState();
  }

  createRecurringTemplate(companyId, input) {
    const name = String(input?.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new Error('Template name must be between 2 and 80 characters.');
    const frequency = String(input?.frequency || 'Monthly');
    if (!RECURRING_FREQUENCIES.has(frequency)) throw new Error('Choose a valid recurrence frequency.');
    const nextDueDate = String(input?.nextDueDate || '');
    if (!isValidISODate(nextDueDate)) throw new Error('Choose a valid next due date.');
    this.assertVoucherDate(companyId, nextDueDate);
    const normalized = normalizeVoucherInput({
      date: nextDueDate,
      type: input?.voucherType,
      narration: input?.narration,
      lines: input?.lines
    });
    this.validateVoucherLedgers(companyId, normalized.lines);
    const duplicate = asRows(this.database.prepare('SELECT id FROM recurring_templates WHERE company_id = ? AND name = ?', [companyId, name])).length > 0;
    if (duplicate) throw new Error('A recurring template with that name already exists.');
    const templateJson = JSON.stringify({
      type: normalized.type,
      narration: normalized.narration,
      lines: normalized.lines
    });
    this.mutate(() => this.database.run(
      'INSERT INTO recurring_templates (id, company_id, name, voucher_type, template_json, frequency, next_due_date, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)',
      [randomUUID(), companyId, name, normalized.type, templateJson, frequency, nextDueDate, new Date().toISOString()]
    ));
    return this.getWorkspaceState();
  }

  toggleRecurringTemplate(companyId, templateId) {
    const row = asRows(this.database.prepare('SELECT id, is_active FROM recurring_templates WHERE id = ? AND company_id = ?', [templateId, companyId]))[0];
    if (!row) throw new Error('That recurring template could not be found.');
    this.mutate(() => this.database.run(
      'UPDATE recurring_templates SET is_active = ? WHERE id = ? AND company_id = ?',
      [row.is_active ? 0 : 1, templateId, companyId]
    ));
    return this.getWorkspaceState();
  }

  processRecurringVouchers(companyId, asAtDate = localDateText(new Date())) {
    if (!isValidISODate(asAtDate)) throw new Error('Choose a valid processing date.');
    const templates = asRows(this.database.prepare(
      'SELECT * FROM recurring_templates WHERE company_id = ? AND is_active = 1 AND next_due_date <= ? ORDER BY next_due_date',
      [companyId, asAtDate]
    ));
    let postedCount = 0;
    this.mutate(() => {
      for (const template of templates) {
        const spec = JSON.parse(template.template_json || '{}');
        let due = template.next_due_date;
        let guard = 0;
        while (due <= asAtDate && guard < 24) {
          const voucherId = randomUUID();
          const next = asRows(this.database.prepare(
            'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM vouchers WHERE company_id = ?',
            [companyId]
          ))[0].next_number;
          const voucherCode = this.allocateVoucherCode(companyId, spec.type || template.voucher_type);
          const narration = (spec.narration ? spec.narration + ' · ' : '') + 'Recurring: ' + template.name;
          this.database.run(
            'INSERT INTO vouchers (id, company_id, number, voucher_code, date, type, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [voucherId, companyId, next, voucherCode, due, spec.type || template.voucher_type, narration.slice(0, 500), 'Posted', new Date().toISOString()]
          );
          this.insertVoucherLines(voucherId, spec.lines || []);
          this.recordVoucherEvent(companyId, voucherId, 'Created (Recurring)', { template_id: template.id, template_name: template.name, date: due });
          postedCount += 1;
          due = advanceDateByFrequency(due, template.frequency);
          guard += 1;
        }
        this.database.run(
          'UPDATE recurring_templates SET next_due_date = ? WHERE id = ?',
          [due, template.id]
        );
      }
    });
    return { postedCount, workspace: this.getWorkspaceState() };
  }

  searchVouchers(companyId, input) {
    const query = String(input?.query || '').trim().toLowerCase();
    const type = String(input?.type || '').trim();
    const from = String(input?.from || '').trim();
    const to = String(input?.to || '').trim();
    const minAmount = input?.minAmount ? parseRupees(input.minAmount) : null;
    const maxAmount = input?.maxAmount ? parseRupees(input.maxAmount) : null;
    const conditions = ['v.company_id = ?'];
    const params = [companyId];
    if (type) {
      conditions.push('v.type = ?');
      params.push(type);
    }
    if (from && isValidISODate(from)) {
      conditions.push('v.date >= ?');
      params.push(from);
    }
    if (to && isValidISODate(to)) {
      conditions.push('v.date <= ?');
      params.push(to);
    }
    if (query) {
      conditions.push("(LOWER(v.narration) LIKE ? OR LOWER(v.voucher_code) LIKE ? OR CAST(v.number AS TEXT) LIKE ?)");
      const like = '%' + query + '%';
      params.push(like, like, like);
    }
    let rows = asRows(this.database.prepare(`
      SELECT v.id, v.number, v.voucher_code, v.date, v.type, v.narration, v.status,
        CASE WHEN v.type = 'Stock Journal'
          THEN (SELECT COALESCE(SUM(s.amount_minor), 0) FROM stock_journal_lines s WHERE s.voucher_id = v.id)
          ELSE COALESCE(SUM(l.debit_minor), 0) END AS total_minor
      FROM vouchers v LEFT JOIN voucher_lines l ON l.voucher_id = v.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY v.id ORDER BY v.date DESC, v.number DESC LIMIT 200
    `, params));
    if (minAmount !== null) rows = rows.filter((r) => Number(r.total_minor) >= minAmount);
    if (maxAmount !== null) rows = rows.filter((r) => Number(r.total_minor) <= maxAmount);
    return rows;
  }

  getGroupSummary(companyId) {
    const todayText = localDateText(new Date());
    const company = asRows(this.database.prepare(
      'SELECT books_start_date FROM companies WHERE id = ?',
      [companyId]
    ))[0];
    if (!company) throw new Error('That company could not be found.');
    const rows = asRows(this.database.prepare(
      'SELECT a.group_name, COUNT(DISTINCT a.id) AS ledger_count, ' +
      "COALESCE(SUM(CASE WHEN ? >= ? THEN a.opening_debit_minor ELSE 0 END), 0) AS opening_debit_minor, " +
      "COALESCE(SUM(CASE WHEN ? >= ? THEN a.opening_credit_minor ELSE 0 END), 0) AS opening_credit_minor, " +
      "COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date BETWEEN ? AND ? THEN l.debit_minor ELSE 0 END), 0) AS period_debits, " +
      "COALESCE(SUM(CASE WHEN v.status = 'Posted' AND v.date BETWEEN ? AND ? THEN l.credit_minor ELSE 0 END), 0) AS period_credits " +
      'FROM ledgers a LEFT JOIN voucher_lines l ON l.ledger_id = a.id ' +
      'LEFT JOIN vouchers v ON v.id = l.voucher_id AND v.company_id = a.company_id ' +
      'WHERE a.company_id = ? GROUP BY a.group_name ORDER BY a.group_name',
      [todayText, company.books_start_date, todayText, company.books_start_date, company.books_start_date, todayText, company.books_start_date, todayText, companyId]
    )).map((row) => {
      const netMinor = Number(row.opening_debit_minor) - Number(row.opening_credit_minor)
        + Number(row.period_debits) - Number(row.period_credits);
      return {
        ...row,
        net_minor: netMinor,
        closing_debit_minor: Math.max(netMinor, 0),
        closing_credit_minor: Math.max(-netMinor, 0)
      };
    });
    return { asAt: todayText, rows };
  }

  getMonthlySummary(companyId, input) {
    const ledgerId = input?.ledgerId ? String(input.ledgerId) : '';
    const company = asRows(this.database.prepare(
      'SELECT books_start_date, fiscal_start_month FROM companies WHERE id = ?',
      [companyId]
    ))[0];
    if (!company) throw new Error('That company could not be found.');
    const todayText = localDateText(new Date());
    const params = [companyId, 'Posted', company.books_start_date, todayText];
    let sql = "SELECT strftime('%Y-%m', v.date) AS month, " +
      'COUNT(DISTINCT v.id) AS voucher_count, ' +
      'COALESCE(SUM(l.debit_minor), 0) AS debit_minor, ' +
      'COALESCE(SUM(l.credit_minor), 0) AS credit_minor ' +
      'FROM vouchers v JOIN voucher_lines l ON l.voucher_id = v.id ' +
      'WHERE v.company_id = ? AND v.status = ? AND v.date BETWEEN ? AND ?';
    if (ledgerId) {
      sql += ' AND l.ledger_id = ?';
      params.push(ledgerId);
    }
    sql += " GROUP BY strftime('%Y-%m', v.date) ORDER BY month";
    const rows = asRows(this.database.prepare(sql, params));
    return { ledgerId, rows };
  }

  close() {
    if (this.database) this.database.close();
  }
}

module.exports = { LedgerDatabase };
