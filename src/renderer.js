const state = { workspace: null, authSession: null, authMode: 'signin', authBusy: false, authMessage: null, cloudMeta: null, cloudBusy: false, view: 'overview', report: 'trialBalance', outstandingType: 'Receivable', masterTab: 'gst', booksTab: 'dayBook', booksFrom: '', booksTo: '', booksLedgerId: '', cashBankLedgerId: '', bankReconLedgerId: '', bankImportPreview: null, booksData: null, cashFlowFrom: '', cashFlowTo: '', cashFlowData: null, gstSummary: null, costCentreData: null, budgetData: null, compTrialData: null, compPlData: null, compFromA: '', compToA: '', compFromB: '', compToB: '', searchResults: null, groupSummaryData: null, monthlySummaryData: null, monthlyLedgerId: '', syncInfo: null, calcHistory: [], taxInvoiceVoucher: null, voucherDraft: null, invoiceDraft: null, currentDate: '', toastTimer: null };
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
const GO_TO_COMMANDS = [
  ['Gateway of LedgerDesk', 'Return to the main company menu', 'gateway'],
  ['Create company', 'Set up a company workspace', 'create-company'],
  ['Vouchers', 'Open the transaction register', 'vouchers'],
  ['New accounting voucher', 'Create a journal, payment, receipt, or other voucher', 'new-voucher'],
  ['Sales invoice', 'Create a GST sales invoice', 'sales-invoice'],
  ['Purchase invoice', 'Create a GST purchase invoice', 'purchase-invoice'],
  ['Orders', 'Review sales and purchase order balances', 'orders'],
  ['Sales order', 'Record a customer order without posting to the books', 'new-sales-order'],
  ['Purchase order', 'Record a supplier order without posting to the books', 'new-purchase-order'],
  ['Delivery and receipt notes', 'Review goods dispatched and received', 'fulfillment-documents'],
  ['Delivery Note', 'Record goods dispatched to a customer', 'new-delivery-note'],
  ['Receipt Note', 'Record goods received from a supplier', 'new-receipt-note'],
  ['Ledgers', 'Open the chart of accounts', 'ledgers'],
  ['Create ledger', 'Add an account to the chart', 'new-ledger'],
  ['GST setup', 'Edit company state, GSTIN, and address', 'gst-setup'],
  ['Party masters', 'Open customer and supplier details', 'parties'],
  ['Add party', 'Create a customer or supplier master', 'new-party'],
  ['Items and services', 'Open HSN/SAC, rates, and stock quantities', 'items'],
  ['Add item or service', 'Create an item or service master', 'new-item'],
  ['Stock Journal', 'Adjust stock quantity and value for goods', 'new-stock-journal'],
  ['Day Book', 'Review vouchers by date', 'day-book'],
  ['Account Ledger', 'Review dated activity and running balance', 'account-ledger'],
  ['Cash/Bank Book', 'Review cash and bank receipts, payments, and balances', 'cash-bank-book'],
  ['Bank Reconciliation', 'Import a statement and match bank activity with posted entries', 'bank-reconciliation'],
  ['Trial Balance', 'Review ledger debit and credit balances', 'trial-balance'],
  ['Final Accounts (Trading, P&L & Balance Sheet)', 'Combined Trading Account, Profit & Loss A/c, and Balance Sheet', 'final-accounts'],
  ['GST Summary', 'Review posted invoice tax totals', 'gst-summary'],
  ['Cash Flow', 'Review monthly cash and bank movement', 'cash-flow'],
  ['Stock Summary', 'Review item quantities and reorder levels', 'stock-summary'],
  ['Receivables', 'Review open customer bills and due dates', 'receivables'],
  ['Payables', 'Review open supplier bills and due dates', 'payables'],
  ['Cost Centres', 'Create and manage departmental cost centres', 'cost-centres'],
  ['Create Cost Centre', 'Add a new cost centre', 'new-cost-centre'],
  ['Cost Centre Report', 'Review debits, credits, and net by cost centre', 'cost-centre-report'],
  ['Budgets', 'Set and review ledger budget targets', 'budgets'],
  ['Budget Variance Report', 'Compare budgeted vs actual amounts', 'budget-report'],
  ['Comparative Trial Balance', 'Compare trial balance across two periods', 'comparative-trial'],
  ['Comparative Profit & Loss', 'Compare income and expenses across two periods', 'comparative-pl'],
  ['Currencies', 'Manage currencies and exchange rates', 'currencies'],
  ['Stock Groups', 'Categorize inventory items hierarchically', 'stock-groups'],
  ['Recurring Vouchers', 'Manage templates for scheduled posting', 'recurring-vouchers'],
  ['Voucher Numbering', 'Configure prefixes and sequences per voucher type', 'voucher-numbering'],
  ['Voucher Search', 'Find vouchers by narration, type, date, or amount', 'voucher-search'],
  ['Ratio Analysis', 'Working capital, liquidity, and profitability ratios', 'ratio-analysis'],
  ['Group Summary', 'Aggregated balances by account group', 'group-summary'],
  ['Monthly Summary', 'Month-by-month debits, credits, and voucher counts', 'monthly-summary'],
  ['Mobile Sync & Step-by-Step Guide', 'Wi-Fi IP, port 4789, and Android sync instructions', 'sync-center'],
  ['Themes & Appearance', 'Switch between 15 Tally, Green, Black, and Dark themes', 'open-themes']
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>\"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function renderThemeGrid() {
  const grid = $('#theme-grid');
  if (!grid || !window.LEDGERDESK_THEMES) return;
  const currentId = window.getSavedLedgerDeskThemeId ? window.getSavedLedgerDeskThemeId() : 'tally-prime-blue';
  grid.innerHTML = window.LEDGERDESK_THEMES.map((theme) => {
    const active = theme.id === currentId;
    const swatches = [
      theme.vars['--navy-dark'],
      theme.vars['--navy'],
      theme.vars['--gold'],
      theme.vars['--canvas'],
      theme.vars['--surface']
    ].map((c) => '<span class="theme-swatch" style="background:' + escapeHtml(c) + '"></span>').join('');
    const badge = active ? 'Active' : (theme.isDark ? 'Dark' : 'Light');
    return '<button type="button" class="theme-card' + (active ? ' active' : '') + '" data-action="select-theme" data-theme-id="' + escapeHtml(theme.id) + '">' +
      '<div class="theme-card-head"><span class="theme-card-title">' + escapeHtml(theme.name) + '</span><span class="theme-badge">' + badge + '</span></div>' +
      '<div class="theme-card-sub">' + escapeHtml(theme.subtitle) + '</div>' +
      '<div class="theme-swatch-row">' + swatches + '</div>' +
    '</button>';
  }).join('');
}

function openThemeDialog() {
  state.view = 'themes';
  state.themeFilter = state.themeFilter || 'all';
  render();
}

function themesStudioPage() {
  const themes = window.LEDGERDESK_THEMES || [];
  const currentId = window.getSavedLedgerDeskThemeId ? window.getSavedLedgerDeskThemeId() : 'tally-prime-blue';
  const filter = state.themeFilter || 'all';
  const cfg = window.getSavedCustomThemeConfig ? window.getSavedCustomThemeConfig() : {};

  const tabs = [
    ['all', 'All Themes (' + themes.length + ')'],
    ['light', 'Light (' + themes.filter((t) => !t.isDark).length + ')'],
    ['dark', 'Dark (' + themes.filter((t) => t.isDark).length + ')'],
    ['custom', 'Custom Palette']
  ].map(([id, label]) =>
    '<button type="button" class="theme-tab-btn' + (filter === id ? ' active' : '') + '" data-action="set-theme-filter" data-filter="' + id + '">' + label + '</button>'
  ).join('');

  let contentHtml = '';
  if (filter === 'custom') {
    contentHtml = '<div class="custom-theme-box" style="margin-top:0">' +
      '<h3>Custom Theme Color Palette</h3>' +
      '<p>Pick your own colors for LedgerDesk and apply them live.</p>' +
      '<div class="custom-palette-grid">' +
        '<label class="palette-picker"><span>Top Header</span><input id="ct-header" type="color" value="' + escapeHtml(cfg.headerBg || '#194d27') + '"></label>' +
        '<label class="palette-picker"><span>Accent / Menu</span><input id="ct-accent" type="color" value="' + escapeHtml(cfg.accentBg || '#266b38') + '"></label>' +
        '<label class="palette-picker"><span>Highlight / Gold</span><input id="ct-highlight" type="color" value="' + escapeHtml(cfg.highlightBg || '#ffe066') + '"></label>' +
        '<label class="palette-picker"><span>Background</span><input id="ct-canvas" type="color" value="' + escapeHtml(cfg.canvasBg || '#f3faf4') + '"></label>' +
        '<label class="palette-picker"><span>Card Surface</span><input id="ct-surface" type="color" value="' + escapeHtml(cfg.surfaceBg || '#ffffff') + '"></label>' +
        '<label class="palette-picker"><span>Text Color</span><input id="ct-text" type="color" value="' + escapeHtml(cfg.textColor || '#14261a') + '"></label>' +
      '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--ink)"><input id="ct-dark" type="checkbox"' + (cfg.isDark ? ' checked' : '') + '> Dark Mode (light text on dark cards)</label>' +
        '<button type="button" class="button button-primary" data-action="save-custom-theme">Apply Custom Theme</button>' +
      '</div>' +
    '</div>';
  } else {
    const visible = themes.filter((t) => filter === 'all' || (filter === 'dark' ? t.isDark : !t.isDark));
    const cards = visible.map((theme) => {
      const active = theme.id === currentId;
      const badge = active ? 'Active' : (theme.isDark ? 'Dark' : 'Light');
      return '<button type="button" class="theme-studio-card' + (active ? ' active' : '') + '" data-action="select-theme" data-theme-id="' + escapeHtml(theme.id) + '">' +
        '<div class="theme-mini-preview" style="background:' + escapeHtml(theme.vars['--canvas']) + '">' +
          '<div class="theme-mini-bar" style="background:linear-gradient(90deg,' + escapeHtml(theme.vars['--navy-dark']) + ',' + escapeHtml(theme.vars['--navy']) + ')">' +
            '<span class="theme-mini-dot" style="background:' + escapeHtml(theme.vars['--gold']) + '"></span>' +
            '<span style="width:36px;height:5px;border-radius:3px;background:rgba(255,255,255,0.45)"></span>' +
          '</div>' +
          '<div class="theme-mini-body">' +
            '<div class="theme-mini-card" style="background:' + escapeHtml(theme.vars['--surface']) + ';border:1px solid ' + escapeHtml(theme.vars['--line']) + '">' +
              '<span style="width:52%;height:6px;border-radius:3px;background:' + escapeHtml(theme.vars['--ink']) + ';opacity:0.75"></span>' +
              '<span style="width:18px;height:10px;border-radius:3px;background:' + escapeHtml(theme.vars['--gold']) + '"></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="theme-card-head"><span class="theme-card-title">' + escapeHtml(theme.name) + '</span><span class="theme-badge">' + badge + '</span></div>' +
        '<div class="theme-card-sub">' + escapeHtml(theme.subtitle) + '</div>' +
      '</button>';
    }).join('');
    contentHtml = '<div class="theme-studio-grid">' + cards + '</div>';
  }

  return heading('THEME STUDIO · 15 PRESETS + CUSTOM', 'Appearance & Themes', 'Preview and switch between classic Tally palettes, dark modes, or build your own custom theme.') +
    '<div class="theme-studio-tabs">' + tabs + '</div>' +
    contentHtml;
}

function inrFromMinor(value) {
  return rupees.format(Number(value || 0) / 100);
}

function quantityText(quantityMilli) {
  return (Number(quantityMilli || 0) / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove('show'), 3100);
}

function renderGoToResults(query = '') {
  const search = String(query).trim().toLocaleLowerCase('en-IN');
  const matches = GO_TO_COMMANDS.filter(([label, description]) =>
    !search || (label + ' ' + description).toLocaleLowerCase('en-IN').includes(search)
  );
  $('#go-to-results').innerHTML = matches.length
    ? matches.map(([label, description, command], index) => '<button type=\"button\" class=\"go-to-result' + (index === 0 ? ' selected' : '') + '\" role=\"option\" aria-selected=\"' + (index === 0 ? 'true' : 'false') + '\" data-go-to-command=\"' + escapeHtml(command) + '\"><strong>' + escapeHtml(label) + '</strong><small>' + escapeHtml(description) + '</small></button>').join('')
    : '<div class=\"go-to-empty\">No matching commands.</div>';
}

function openGoTo() {
  const dialog = $('#go-to-dialog');
  if (!dialog.open) {
    $('#go-to-search').value = '';
    renderGoToResults();
    dialog.showModal();
  }
  $('#go-to-search').focus();
}

function navigateGoTo(command) {
  if (command === 'create-company') return openDialog('company-dialog');
  if (command !== 'gateway' && !state.workspace?.activeCompany) return notify('Create or select a company first.');
  if (command === 'new-voucher') return runShortcut('voucher:Journal');
  if (command === 'new-stock-journal') return openStockJournalDialog();
  if (command === 'sales-invoice') return runShortcut('invoice:Sales');
  if (command === 'purchase-invoice') return runShortcut('invoice:Purchase');
  if (command === 'new-sales-order') return openSalesOrder('Sales');
  if (command === 'new-purchase-order') return openSalesOrder('Purchase');
  if (command === 'new-delivery-note') return openFulfillmentDocument('Delivery Note');
  if (command === 'new-receipt-note') return openFulfillmentDocument('Receipt Note');
  if (command === 'new-ledger' || command === 'new-party' || command === 'new-item') {
    if (!state.workspace.activeCompany) return notify('Create or select a company first.');
    if (command === 'new-ledger') return openLedgerDialog();
    if (command === 'new-party') return openPartyDialog();
    return openItemDialog();
  }
  if (command === 'new-cost-centre') return openCostCentreDialog();
  if (command === 'gateway') state.view = 'overview';
  if (command === 'vouchers') state.view = 'vouchers';
  if (command === 'orders') state.view = 'orders';
  if (command === 'fulfillment-documents') state.view = 'fulfillments';
  if (command === 'ledgers') state.view = 'ledgers';
  if (command === 'cost-centres') state.view = 'costCentres';
  if (command === 'budgets') state.view = 'budgets';
  if (command === 'currencies') state.view = 'currencies';
  if (command === 'stock-groups') state.view = 'stockGroups';
  if (command === 'recurring-vouchers') state.view = 'recurring';
  if (command === 'voucher-numbering') state.view = 'numbering';
  if (command === 'voucher-search') state.view = 'voucherSearch';
  if (command === 'gst-setup') { state.view = 'masters'; state.masterTab = 'gst'; }
  if (command === 'parties') { state.view = 'masters'; state.masterTab = 'parties'; }
  if (command === 'items') { state.view = 'masters'; state.masterTab = 'items'; }
  if (command === 'day-book') { state.view = 'books'; state.booksTab = 'dayBook'; state.booksData = null; }
  if (command === 'account-ledger') { state.view = 'books'; state.booksTab = 'ledger'; state.booksData = null; }
  if (command === 'cash-bank-book') { state.view = 'books'; state.booksTab = 'cashBank'; state.booksData = null; }
  if (command === 'bank-reconciliation') {
    state.view = 'books'; state.booksTab = 'bankRecon'; state.booksData = null;
    state.bankReconLedgerId = state.bankReconLedgerId || state.workspace.ledgers.find((ledger) => ledger.group_name === 'Bank Accounts')?.id || '';
  }
  if (command === 'sync-center') {
    state.view = 'syncCenter';
    window.ledgerDesk.getCloudStatus?.().then((meta) => {
      state.cloudMeta = meta;
      if (state.view === 'syncCenter') render();
    }).catch(() => {});
  }
  if (command === 'final-accounts') { state.view = 'finalAccounts'; state.faTab = (state.faTab && state.faTab !== 'all') ? state.faTab : 'trading'; render(); return; }
  if (command === 'open-themes') return openThemeDialog();
  const reportCommands = {
    'trial-balance': 'trialBalance', 'trading-account': 'tradingAccount', 'profit-and-loss': 'profitAndLoss', 'balance-sheet': 'balanceSheet',
    'gst-summary': 'gstSummary', 'stock-summary': 'stockSummary', 'cash-flow': 'cashFlow',
    'comparative-trial': 'comparativeTrial', 'comparative-pl': 'comparativePl',
    'budget-report': 'budgetReport', 'cost-centre-report': 'costCentreReport',
    'ratio-analysis': 'ratioAnalysis', 'group-summary': 'groupSummary', 'monthly-summary': 'monthlySummary'
  };
  if (reportCommands[command]) { state.view = 'reports'; state.report = reportCommands[command]; }
  if (command === 'receivables' || command === 'payables') {
    state.view = 'reports'; state.report = 'outstandings';
    state.outstandingType = command === 'receivables' ? 'Receivable' : 'Payable';
  }
  render();
  if (state.view === 'books') refreshBooks();
  if (state.view === 'reports' && state.report === 'gstSummary') refreshGstSummary();
  if (state.view === 'reports' && state.report === 'cashFlow') refreshCashFlow();
  if (state.view === 'reports' && state.report === 'budgetReport') refreshBudgetReport();
  if (state.view === 'reports' && state.report === 'costCentreReport') refreshCostCentreReport();
  if (state.view === 'reports' && state.report === 'groupSummary') refreshGroupSummary();
  if (state.view === 'reports' && state.report === 'monthlySummary') refreshMonthlySummary();
  if (state.view === 'budgets') refreshBudgetReport();
  if (state.view === 'reports' && state.report === 'comparativeTrial') {
    const c = state.workspace.activeCompany;
    const today = state.currentDate || localDateToday();
    refreshComparativeTrial(c.books_start_date, today, c.books_start_date, today);
  }
  if (state.view === 'reports' && state.report === 'comparativePl') {
    const c = state.workspace.activeCompany;
    const today = state.currentDate || localDateToday();
    refreshComparativePL(c.books_start_date, today, c.books_start_date, today);
  }
}

function heading(kicker, title, description, action = '') {
  return '<div class=\"page-heading\"><div><div class=\"eyebrow\">' + escapeHtml(kicker) + '</div><h1>' + escapeHtml(title) + '</h1><p>' + escapeHtml(description) + '</p></div>' + action + '</div>';
}

function emptyRow(columnCount, text) {
  return '<tr><td class=\"empty-row\" colspan=\"' + columnCount + '\">' + escapeHtml(text) + '</td></tr>';
}

function voucherRows(vouchers, compact = false) {
  if (!vouchers.length) return emptyRow(compact ? 5 : 7, 'No vouchers yet. Create one to begin recording transactions.');
  return vouchers.map((voucher) => {
    const cancelled = voucher.status === 'Cancelled';
    const codeLabel = voucher.voucher_code || ('#' + String(voucher.number).padStart(4, '0'));
    const cells = '<td><span class=\"voucher-number\">' + escapeHtml(codeLabel) + '</span></td><td>' + escapeHtml(formatDate(voucher.date)) + '</td><td><span class=\"type-pill\">' + escapeHtml(voucher.type) + '</span></td><td>' + escapeHtml(voucher.narration || '—') + '</td><td class=\"numeric\">' + inrFromMinor(voucher.total_minor) + '</td>';
    if (compact) return '<tr' + (cancelled ? ' class=\"cancelled-row\"' : '') + '>' + cells + '</tr>';
    const status = cancelled ? '<span class=\"status-cancelled\">Cancelled</span>' : '<span class=\"balance-ok\">Posted</span>';
    const actions = cancelled
      ? '<button class=\"row-action\" data-action=\"view-voucher\" data-id=\"' + escapeHtml(voucher.id) + '\">View</button>'
      : '<button class=\"row-action\" data-action=\"edit-voucher\" data-id=\"' + escapeHtml(voucher.id) + '\">Edit</button><button class=\"row-action danger\" data-action=\"cancel-voucher\" data-id=\"' + escapeHtml(voucher.id) + '\">Cancel</button>';
    return '<tr' + (cancelled ? ' class=\"cancelled-row\"' : '') + '>' + cells + '<td>' + status + '</td><td><div class=\"row-actions\">' + actions + '</div></td></tr>';
  }).join('');
}

function tallyMenuItem(label, hotkey, attrs, hint = '') {
  const idx = label.toLocaleLowerCase().indexOf(hotkey.toLocaleLowerCase());
  const formatted = idx >= 0
    ? escapeHtml(label.slice(0, idx)) + '<span class="hotkey">' + escapeHtml(label[idx]) + '</span>' + escapeHtml(label.slice(idx + 1))
    : escapeHtml(label);
  return '<button type="button" class="tally-menu-item" data-hotkey="' + escapeHtml(hotkey.toLowerCase()) + '" ' + attrs + '><span>' + formatted + '</span>' + (hint ? '<kbd>' + escapeHtml(hint) + '</kbd>' : '') + '</button>';
}

function tallyMenuBox(title, sectionsHtml) {
  return '<div class="gateway-right"><div class="tally-menu-box" role="menu"><div class="tally-menu-title">' + escapeHtml(title) + '</div><div class="tally-menu-body">' + sectionsHtml + '</div></div></div>';
}

function gatewayLeftPane(workspace, company, today, periodStart, periodEnd) {
  const companies = workspace.companies || [];
  const lastVoucher = workspace.recentVouchers?.[0];
  const companyRows = companies.length
    ? companies.map((c) => {
      const isActive = company && c.id === company.id;
      const lastDate = isActive && lastVoucher ? formatDate(lastVoucher.date) : (isActive ? 'No entries' : '—');
      return '<tr class="gateway-company-row' + (isActive ? ' active-company' : '') + '" data-action="select-company" data-id="' + escapeHtml(c.id) + '"><td>' + escapeHtml(c.name) + '</td><td class="numeric">' + escapeHtml(lastDate) + '</td></tr>';
    }).join('')
    : '<tr><td colspan="2" class="empty-row">No company selected. Press Alt+F3 or click Create Company.</td></tr>';
  const syncLabel = state.syncInfo?.addresses?.[0] ? ' · Sync IP: ' + state.syncInfo.addresses[0] + ':' + (state.syncInfo.port || 4789) : '';
  const footerInfo = company
    ? '<span>' + workspace.totals.vouchers + ' posted vouchers · ' + workspace.ledgers.length + ' ledgers · ' + escapeHtml(company.currency || 'INR') + escapeHtml(syncLabel) + '</span><button class="gateway-link" data-action="backup">Back up data (Y)</button>'
    : '<span>Educational accounting workspace · Local SQLite' + escapeHtml(syncLabel) + '</span>';
  return '<section class="gateway-left">' +
    '<div class="gateway-period-bar"><div><small>Current Period</small><strong>' + (company ? escapeHtml(formatDate(periodStart) + ' to ' + formatDate(periodEnd)) : '—') + '</strong></div><div><small>Current Date</small><strong>' + escapeHtml(formatDate(today)) + '</strong></div></div>' +
    '<div class="gateway-companies-head">List of Selected Companies</div>' +
    '<table class="gateway-companies-table"><thead><tr><th>Name of Company</th><th class="numeric">Date of Last Entry</th></tr></thead><tbody>' + companyRows + '</tbody></table>' +
    '<div class="gateway-left-footer">' + footerInfo + '</div>' +
    (company ? currencySlideHtml(workspace, true) : '') +
    '</section>';
}

function currencySlideHtml(workspace, compact = false) {
  const company = workspace.activeCompany;
  if (!company) return '';
  const baseCode = company.currency || 'INR';
  const nonBase = (workspace.currencies || []).filter((c) => !c.is_base && Number(c.exchange_rate_bp) > 0);
  if (!nonBase.length) {
    return '<div class="currency-slide-wrap"><div class="currency-slide-head"><span>LIVE WORLD CURRENCIES (AUTO)</span><span class="currency-live-dot">● Connecting...</span></div></div>';
  }
  const featuredOrder = ['USD', 'EUR', 'GBP', 'AED', 'JPY', 'SGD', 'AUD', 'CAD', 'SAR', 'CHF', 'CNY', 'KRW', 'THB', 'MYR', 'QAR', 'KWD'];
  const sorted = [...nonBase].sort((a, b) => {
    const ia = featuredOrder.indexOf(a.code);
    const ib = featuredOrder.indexOf(b.code);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.code.localeCompare(b.code);
  });
  const slice = compact ? sorted.slice(0, 24) : sorted;
  const makeCard = (c) => {
    const rate = Number(c.exchange_rate_bp) / 10000;
    const inv = rate > 0 ? (1 / rate) : 0;
    return '<div class="currency-slide-card">' +
      '<strong>' + escapeHtml(c.code) + ' (' + escapeHtml(c.symbol) + ')</strong>' +
      '<span>1 ' + escapeHtml(c.code) + ' = ' + inv.toFixed(2) + ' ' + escapeHtml(baseCode) + '</span>' +
      '<span>1 ' + escapeHtml(baseCode) + ' = ' + rate.toFixed(4) + ' ' + escapeHtml(c.code) + '</span>' +
    '</div>';
  };
  const cardsHtml = slice.map(makeCard).join('');
  const statusText = state.lastCurrencySync
    ? '● Live Auto-Sync (' + nonBase.length + ' currencies)'
    : '● Cached (' + nonBase.length + ' currencies)';
  return '<div class="currency-slide-wrap">' +
    '<div class="currency-slide-head"><span>LIVE WORLD CURRENCY SLIDE</span><span class="currency-live-dot">' + escapeHtml(statusText) + '</span></div>' +
    '<div class="currency-slide-viewport"><div class="currency-slide-track">' + cardsHtml + cardsHtml + '</div></div>' +
  '</div>';
}

function dashboard() {
  const workspace = state.workspace;
  const company = workspace.activeCompany;
  const today = state.currentDate || localDateToday();
  const fiscalMonth = Number(company?.fiscal_start_month || 4);
  const fiscalYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < fiscalMonth ? 1 : 0);
  const periodStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
  const periodEnd = String(fiscalYear + 1).padStart(4, '0') + '-' + String(fiscalMonth - 1 || 12).padStart(2, '0') + '-' + String(new Date(fiscalYear + 1, fiscalMonth - 1, 0).getDate()).padStart(2, '0');
  const left = gatewayLeftPane(workspace, company, today, periodStart, periodEnd);
  if (!company) {
    const menu = tallyMenuBox('Company',
      '<div class="tally-menu-section">Company</div>' +
      tallyMenuItem('Create Company', 'C', 'data-action="create-company"', 'Alt+F3')
    );
    return '<div class="gateway-layout">' + left + menu + '</div>';
  }
  const menuHtml =
    '<div class="tally-menu-section">Masters</div>' +
    tallyMenuItem('Create', 'C', 'data-view="createMaster"') +
    tallyMenuItem('Alter', 'A', 'data-view="alterMaster"') +
    tallyMenuItem('Chart of Accounts', 'H', 'data-view="ledgers"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Transactions</div>' +
    tallyMenuItem('Vouchers', 'V', 'data-action="new-voucher"', 'F10') +
    tallyMenuItem('Voucher Register', 'E', 'data-view="vouchers"') +
    tallyMenuItem('Day Book', 'K', 'data-action="day-book"') +
    tallyMenuItem('Orders', 'O', 'data-view="orders"') +
    tallyMenuItem('Delivery & Receipt Notes', 'N', 'data-view="fulfillments"') +
    tallyMenuItem('Recurring Vouchers', 'R', 'data-view="recurring"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Utilities</div>' +
    tallyMenuItem('Banking', 'Y', 'data-view="bankingMenu"') +
    tallyMenuItem('Live Currencies (Auto)', 'U', 'data-action="currencies"') +
    tallyMenuItem('Voucher Search', 'F', 'data-view="voucherSearch"', 'Ctrl+F') +
    tallyMenuItem('Mobile Sync & Guide', 'Z', 'data-action="sync-center"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Reports</div>' +
    tallyMenuItem('Final Accounts', 'F', 'data-action="final-accounts"') +
    tallyMenuItem('Balance Sheet', 'B', 'data-action="balance-sheet"') +
    tallyMenuItem('Trading Account', 'T', 'data-action="trading-account"') +
    tallyMenuItem('Profit & Loss A/c', 'P', 'data-action="profit-and-loss"') +
    tallyMenuItem('Stock Summary', 'S', 'data-action="stock-summary"') +
    tallyMenuItem('Ratio Analysis', 'R', 'data-action="ratio-analysis"') +
    tallyMenuItem('Display More Reports', 'D', 'data-view="moreReports"') +
    '<div class="tally-menu-divider"></div>' +
    tallyMenuItem('Quit', 'Q', 'data-action="help"', 'Esc');
  return '<div class="gateway-layout">' + left + tallyMenuBox('Gateway of LedgerDesk', menuHtml) + '</div>';
}

function createMasterMenu() {
  const workspace = state.workspace;
  const company = workspace.activeCompany;
  if (!company) return dashboard();
  const today = state.currentDate || localDateToday();
  const fiscalMonth = Number(company.fiscal_start_month || 4);
  const fiscalYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < fiscalMonth ? 1 : 0);
  const periodStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
  const periodEnd = String(fiscalYear + 1).padStart(4, '0') + '-' + String(fiscalMonth - 1 || 12).padStart(2, '0') + '-' + String(new Date(fiscalYear + 1, fiscalMonth - 1, 0).getDate()).padStart(2, '0');
  const left = gatewayLeftPane(workspace, company, today, periodStart, periodEnd);
  const menuHtml =
    '<div class="tally-menu-section">Accounting Masters</div>' +
    tallyMenuItem('Ledger', 'L', 'data-action="new-ledger"') +
    tallyMenuItem('Cost Centre', 'C', 'data-action="new-cost-centre"', 'Alt+F4') +
    tallyMenuItem('Budget', 'B', 'data-action="new-budget"', 'Alt+F5') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Inventory Masters</div>' +
    tallyMenuItem('Stock Group', 'G', 'data-action="new-stock-group"') +
    tallyMenuItem('Stock Item', 'I', 'data-action="new-item"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Statutory &amp; Party</div>' +
    tallyMenuItem('Party Master', 'P', 'data-action="new-party"') +
    tallyMenuItem('GST Details', 'T', 'data-action="gst-setup"') +
    '<div class="tally-menu-divider"></div>' +
    tallyMenuItem('Back to Gateway', 'Q', 'data-view="overview"', 'Esc');
  return '<div class="gateway-layout">' + left + tallyMenuBox('Master Creation', menuHtml) + '</div>';
}

function alterMasterMenu() {
  const workspace = state.workspace;
  const company = workspace.activeCompany;
  if (!company) return dashboard();
  const today = state.currentDate || localDateToday();
  const fiscalMonth = Number(company.fiscal_start_month || 4);
  const fiscalYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < fiscalMonth ? 1 : 0);
  const periodStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
  const periodEnd = String(fiscalYear + 1).padStart(4, '0') + '-' + String(fiscalMonth - 1 || 12).padStart(2, '0') + '-' + String(new Date(fiscalYear + 1, fiscalMonth - 1, 0).getDate()).padStart(2, '0');
  const left = gatewayLeftPane(workspace, company, today, periodStart, periodEnd);
  const menuHtml =
    '<div class="tally-menu-section">Accounting Masters</div>' +
    tallyMenuItem('Ledger', 'L', 'data-view="ledgers"') +
    tallyMenuItem('Cost Centre', 'C', 'data-view="costCentres"') +
    tallyMenuItem('Budget', 'B', 'data-view="budgets"') +
    tallyMenuItem('Currency', 'U', 'data-view="currencies"') +
    tallyMenuItem('Voucher Numbering', 'V', 'data-view="numbering"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Inventory Masters</div>' +
    tallyMenuItem('Stock Group', 'G', 'data-view="stockGroups"') +
    tallyMenuItem('Stock Item', 'I', 'data-view="masters" data-master-tab="items"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Statutory &amp; Party</div>' +
    tallyMenuItem('Party Master', 'P', 'data-view="masters" data-master-tab="parties"') +
    tallyMenuItem('GST Registration', 'T', 'data-view="masters" data-master-tab="gst"') +
    '<div class="tally-menu-divider"></div>' +
    tallyMenuItem('Back to Gateway', 'Q', 'data-view="overview"', 'Esc');
  return '<div class="gateway-layout">' + left + tallyMenuBox('Master Alteration', menuHtml) + '</div>';
}

function displayMoreReportsMenu() {
  const workspace = state.workspace;
  const company = workspace.activeCompany;
  if (!company) return dashboard();
  const today = state.currentDate || localDateToday();
  const fiscalMonth = Number(company.fiscal_start_month || 4);
  const fiscalYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < fiscalMonth ? 1 : 0);
  const periodStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
  const periodEnd = String(fiscalYear + 1).padStart(4, '0') + '-' + String(fiscalMonth - 1 || 12).padStart(2, '0') + '-' + String(new Date(fiscalYear + 1, fiscalMonth - 1, 0).getDate()).padStart(2, '0');
  const left = gatewayLeftPane(workspace, company, today, periodStart, periodEnd);
  const menuHtml =
    '<div class="tally-menu-section">Accounting</div>' +
    tallyMenuItem('Trial Balance', 'T', 'data-action="trial-balance"') +
    tallyMenuItem('Comparative Trial Balance', 'M', 'data-action="comparative-trial"') +
    tallyMenuItem('Comparative Profit & Loss', 'P', 'data-action="comparative-pl"') +
    tallyMenuItem('Day Book', 'D', 'data-action="day-book"') +
    tallyMenuItem('Account Ledger', 'L', 'data-action="account-ledger"') +
    tallyMenuItem('Cash/Bank Book', 'K', 'data-action="cash-bank-book"') +
    tallyMenuItem('Cash Flow', 'C', 'data-action="cash-flow"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Statements of Accounts</div>' +
    tallyMenuItem('Outstandings & Ageing', 'O', 'data-action="receivables"') +
    tallyMenuItem('Cost Centre Report', 'R', 'data-action="cost-centre-report"') +
    tallyMenuItem('Budget Variance', 'B', 'data-action="budget-report"') +
    '<div class="tally-menu-divider"></div>' +
    '<div class="tally-menu-section">Statutory</div>' +
    tallyMenuItem('GST Summary', 'G', 'data-action="gst-summary"') +
    '<div class="tally-menu-divider"></div>' +
    tallyMenuItem('Back to Gateway', 'Q', 'data-view="overview"', 'Esc');
  return '<div class="gateway-layout">' + left + tallyMenuBox('Display More Reports', menuHtml) + '</div>';
}

function bankingMenu() {
  const workspace = state.workspace;
  const company = workspace.activeCompany;
  if (!company) return dashboard();
  const today = state.currentDate || localDateToday();
  const fiscalMonth = Number(company.fiscal_start_month || 4);
  const fiscalYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < fiscalMonth ? 1 : 0);
  const periodStart = String(fiscalYear).padStart(4, '0') + '-' + String(fiscalMonth).padStart(2, '0') + '-01';
  const periodEnd = String(fiscalYear + 1).padStart(4, '0') + '-' + String(fiscalMonth - 1 || 12).padStart(2, '0') + '-' + String(new Date(fiscalYear + 1, fiscalMonth - 1, 0).getDate()).padStart(2, '0');
  const left = gatewayLeftPane(workspace, company, today, periodStart, periodEnd);
  const menuHtml =
    '<div class="tally-menu-section">Banking</div>' +
    tallyMenuItem('Bank Reconciliation', 'R', 'data-action="bank-reconciliation"') +
    tallyMenuItem('Import Bank Statement (CSV)', 'I', 'data-action="import-bank-statement"') +
    tallyMenuItem('Cash / Bank Book', 'C', 'data-action="cash-bank-book"') +
    '<div class="tally-menu-divider"></div>' +
    tallyMenuItem('Back to Gateway', 'Q', 'data-view="overview"', 'Esc');
  return '<div class="gateway-layout">' + left + tallyMenuBox('Banking Utilities', menuHtml) + '</div>';
}

function gatewayOption(label, note, view, masterTab, shortcut, action) {
  const attributes = action
    ? 'data-action=\"' + escapeHtml(action) + '\"'
    : 'data-view=\"' + escapeHtml(view) + '\"' + (masterTab ? ' data-master-tab=\"' + escapeHtml(masterTab) + '\"' : '');
  return '<button class=\"gateway-option\" ' + attributes + '><span>' + escapeHtml(label) + '</span><small>' + escapeHtml(note) + '</small>' + (shortcut ? '<kbd>' + escapeHtml(shortcut) + '</kbd>' : '') + '</button>';
}

function localDateToday() {
  const date = new Date();
  return String(date.getFullYear()).padStart(4, '0') + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function localDateAfterDays(dateText, days) {
  const date = new Date(dateText + 'T00:00:00');
  date.setDate(date.getDate() + Number(days));
  return String(date.getFullYear()).padStart(4, '0') + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function monthName(value) {
  return new Date(2020, Number(value || 4) - 1, 1).toLocaleDateString('en-IN', { month: 'long' });
}

function defaultBooksStartDate(month) {
  const current = new Date();
  const monthNumber = Number(month);
  const year = current.getMonth() + 1 >= monthNumber ? current.getFullYear() : current.getFullYear() - 1;
  return String(year).padStart(4, '0') + '-' + String(monthNumber).padStart(2, '0') + '-01';
}

function statCard(label, value, subline) {
  return '<div class=\"stat-card\"><div class=\"stat-label\">' + escapeHtml(label) + '</div><strong>' + escapeHtml(value) + '</strong><small>' + escapeHtml(subline) + '</small></div>';
}

function ledgerCurrentBalanceText(ledgerId) {
  if (!ledgerId) return '';
  const tb = (state.workspace?.trialBalance || []).find((r) => r.id === ledgerId);
  if (!tb) return 'Cur Bal: ₹0.00';
  const net = Number(tb.net_minor || 0);
  return 'Cur Bal: ' + inrFromMinor(Math.abs(net)) + (net < 0 ? ' Cr' : net > 0 ? ' Dr' : '');
}

function invoiceEntryPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const draft = state.invoiceDraft || { id: '', type: 'Sales', date: state.currentDate || localDateToday(), dueDate: localDateAfterDays(state.currentDate || localDateToday(), 30), partyId: '', placeOfSupplyCode: company.state_code || '', narration: '', lines: [{}] };
  const type = draft.type || 'Sales';
  const series = (state.workspace.voucherNumbering || []).find((s) => s.voucher_type === type);
  const nextCode = draft.voucher_code || (series ? series.prefix + '-' + String(series.next_number).padStart(4, '0') : 'New');
  const dayName = draft.date ? new Date(draft.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long' }) : '';
  const readOnly = draft.status === 'Cancelled';
  const allowedRoles = type === 'Sales' ? ['Customer', 'Both'] : ['Supplier', 'Both'];
  const partyOpts = '<option value="">Choose Party A/c Name</option>' + (state.workspace.parties || [])
    .filter((p) => allowedRoles.includes(p.role))
    .map((p) => '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name + (p.gstin ? ' · ' + p.gstin : '')) + '</option>').join('');
  const itemOpts = '<option value="">Choose Stock Item / Service</option>' + (state.workspace.items || [])
    .map((item) => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.name + ' (' + (item.hsn_sac || 'HSN') + ')') + '</option>').join('');
  const linesHtml = (draft.lines?.length ? draft.lines : [{}]).map((line) => {
    const itemId = line?.item_id || line?.itemId || '';
    const orderLineId = line?.order_line_id || line?.orderLineId || '';
    const qty = line?.quantity_milli ? (Number(line.quantity_milli) / 1000).toFixed(3) : '1.000';
    const rate = line?.unit_rate_minor ? minorToInput(line.unit_rate_minor) : '';
    const disc = line?.discount_minor ? minorToInput(line.discount_minor) : '0.00';
    const track = line?.tracking_number || '';
    return '<div class="tally-inv-line">' +
      '<input name="orderLineId" type="hidden" value="' + escapeHtml(orderLineId) + '">' +
      '<select name="itemId" required data-selected="' + escapeHtml(itemId) + '"' + (readOnly ? ' disabled' : '') + '>' + itemOpts + '</select>' +
      '<input name="quantity" type="number" min="0.001" step="0.001" value="' + escapeHtml(qty) + '" required' + (readOnly ? ' disabled' : '') + '>' +
      '<input name="unitRate" type="number" min="0.01" step="0.01" placeholder="0.00" value="' + escapeHtml(rate) + '" required' + (readOnly || orderLineId ? ' disabled' : '') + '>' +
      '<input name="discount" type="number" min="0" step="0.01" value="' + escapeHtml(disc) + '"' + (readOnly ? ' disabled' : '') + '>' +
      '<input name="trackingNumber" type="text" maxlength="100" placeholder="Optional" value="' + escapeHtml(track) + '"' + (readOnly ? ' disabled' : '') + '>' +
      '<div class="tally-inv-line-amount">₹0.00</div>' +
      (readOnly ? '<span></span>' : '<button type="button" class="remove-line" data-action="remove-screen-inv-line" aria-label="Remove line">×</button>') +
      '</div>';
  }).join('');
  const printBtn = draft.id ? '<button type="button" class="button button-quiet" data-action="print-screen-invoice">Print Invoice</button>' : '';
  return '<form id="screen-invoice-form" class="tally-voucher-screen">' +
    '<input name="id" type="hidden" value="' + escapeHtml(draft.id || '') + '">' +
    '<input name="type" type="hidden" value="' + escapeHtml(type) + '">' +
    '<div class="tally-vch-header">' +
      '<div class="tally-vch-header-left"><span class="tally-vch-ribbon" data-vch="' + escapeHtml(type) + '">' + escapeHtml(type) + ' Invoice</span>' +
      '<strong>No. ' + escapeHtml(nextCode) + '</strong></div>' +
      '<div class="tally-vch-meta"><label>Date <input name="date" type="date" value="' + escapeHtml(draft.date) + '" required' + (readOnly ? ' disabled' : '') + '></label><span>' + escapeHtml(dayName) + '</span>' + printBtn + '</div>' +
    '</div>' +
    '<div class="tally-inv-party-bar">' +
      '<label class="field">Party A/c Name<select name="partyId" required data-selected="' + escapeHtml(draft.partyId || '') + '"' + (readOnly || draft.lockParty ? ' disabled' : '') + '>' + partyOpts + '</select></label>' +
      '<label class="field">Place of Supply<select name="placeOfSupplyCode" required' + (readOnly ? ' disabled' : '') + '>' + gstStateOptions(draft.placeOfSupplyCode || company.state_code || '') + '</select></label>' +
      '<label class="field">Bill Due Date<input name="dueDate" type="date" value="' + escapeHtml(draft.dueDate || draft.date) + '" required' + (readOnly ? ' disabled' : '') + '></label>' +
    '</div>' +
    '<div class="tally-vch-body">' +
      '<div class="tally-inv-grid-head"><span>NAME OF ITEM</span><span style="text-align:right">QTY</span><span style="text-align:right">RATE (₹)</span><span style="text-align:right">DISC (₹)</span><span>TRACKING NO.</span><span style="text-align:right">TAXABLE (₹)</span><span></span></div>' +
      '<div id="screen-inv-lines" class="tally-vch-lines">' + linesHtml + '</div>' +
      '<div id="screen-inv-totals" class="tally-inv-tax-summary"></div>' +
      (readOnly ? '' : '<div style="margin-top:6px"><button type="button" id="add-screen-inv-line" class="link-button">＋ Add item</button></div>') +
      '<div class="tally-vch-footer">' +
        '<label class="field" style="margin:0">Narration<textarea name="narration" rows="2" maxlength="500" placeholder="Enter narration..."' + (readOnly ? ' disabled' : '') + '>' + escapeHtml(draft.narration || '') + '</textarea></label>' +
        (readOnly ? '<button type="button" class="button button-quiet" data-view="vouchers">Back to Register</button>' : '<div class="tally-accept-box"><span>Accept?</span><button type="submit" class="button button-primary">Yes (Ctrl+A)</button><button type="button" class="button button-quiet" data-view="overview">No (Esc)</button></div>') +
      '</div>' +
    '</div>' +
    '</form>';
}

function updateScreenInvoiceTotals() {
  const form = $('#screen-invoice-form');
  if (!form) return;
  const interstate = form.elements.placeOfSupplyCode.value !== state.workspace.activeCompany?.state_code;
  let taxableTotal = 0, cgstTotal = 0, sgstTotal = 0, igstTotal = 0;
  $$('.tally-inv-line', $('#screen-inv-lines')).forEach((row) => {
    const item = state.workspace.items.find((c) => c.id === row.querySelector('[name="itemId"]').value);
    const orderLineId = row.querySelector('[name="orderLineId"]').value;
    const orderLine = orderLineId ? (state.workspace.orders || []).flatMap((o) => o.lines).find((l) => l.id === orderLineId) : null;
    const qty = Math.round(Number(row.querySelector('[name="quantity"]').value || 0) * 1000);
    const rate = Math.round(Number(row.querySelector('[name="unitRate"]').value || 0) * 100);
    const disc = Math.round(Number(row.querySelector('[name="discount"]').value || 0) * 100);
    const gross = Math.round(qty * rate / 1000);
    const taxable = Math.max(0, gross - disc);
    const tax = Math.round(taxable * Number(orderLine?.gst_rate_bp ?? item?.gst_rate_bp ?? 0) / 10000);
    const cgst = interstate ? 0 : Math.floor(tax / 2);
    const sgst = interstate ? 0 : tax - cgst;
    const igst = interstate ? tax : 0;
    taxableTotal += taxable; cgstTotal += cgst; sgstTotal += sgst; igstTotal += igst;
    const amtEl = row.querySelector('.tally-inv-line-amount');
    if (amtEl) amtEl.textContent = inrFromMinor(taxable);
  });
  const grand = taxableTotal + cgstTotal + sgstTotal + igstTotal;
  const taxPart = igstTotal
    ? '<span>IGST: <strong>' + inrFromMinor(igstTotal) + '</strong></span>'
    : '<span>CGST: <strong>' + inrFromMinor(cgstTotal) + '</strong></span><span>SGST: <strong>' + inrFromMinor(sgstTotal) + '</strong></span>';
  if ($('#screen-inv-totals')) {
    $('#screen-inv-totals').innerHTML = '<span>Taxable: <strong>' + inrFromMinor(taxableTotal) + '</strong></span>' + taxPart + '<span>Invoice Total: <strong>' + inrFromMinor(grand) + '</strong></span>';
  }
}

function featuresPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  return heading('COMPANY FEATURES (F11)', 'Company Features', 'Enable and configure accounting, inventory, and statutory features for ' + company.name) +
    '<div class="tally-f11-grid">' +
      '<section class="panel"><div class="panel-heading"><div><h2>Statutory &amp; Taxation (GST)</h2><p>Company state, GSTIN, and invoice registration details</p></div></div>' +
        '<form id="gst-settings-form" class="master-form"><div class="master-form-fields">' +
        '<label class="field">State<select name="stateCode" required>' + gstStateOptions(company.state_code) + '</select></label>' +
        '<label class="field">Registration type<select name="registrationType"><option' + (company.gst_registration_type === 'Unregistered' ? ' selected' : '') + '>Unregistered</option><option' + (company.gst_registration_type === 'Regular' ? ' selected' : '') + '>Regular</option><option' + (company.gst_registration_type === 'Composition' ? ' selected' : '') + '>Composition</option></select></label>' +
        '<label class="field wide-field">GSTIN<input name="gstin" maxlength="15" value="' + escapeHtml(company.gstin || '') + '" autocapitalize="characters"></label>' +
        '<label class="field wide-field">Business address<textarea name="address" rows="2" maxlength="500">' + escapeHtml(company.address || '') + '</textarea></label>' +
        '</div><div class="master-form-actions"><span>Local educational validation</span><button class="button button-primary">Save GST Features</button></div></form></section>' +
      '<section class="panel"><div class="panel-heading"><div><h2>Accounting &amp; Inventory Modules</h2><p>Active LedgerDesk Prime capabilities</p></div></div>' +
        '<table><tbody>' +
        '<tr><td><strong>Cost Centres &amp; Allocations</strong></td><td>' + (state.workspace.costCentres?.length || 0) + ' active</td><td><button class="row-action" data-view="costCentres">Manage</button></td></tr>' +
        '<tr><td><strong>Budgets &amp; Variance Controls</strong></td><td>' + (state.workspace.budgets?.length || 0) + ' configured</td><td><button class="row-action" data-view="budgets">Manage</button></td></tr>' +
        '<tr><td><strong>Multi-Currency Master</strong></td><td>' + (state.workspace.currencies?.length || 1) + ' currencies</td><td><button class="row-action" data-view="currencies">Manage</button></td></tr>' +
        '<tr><td><strong>Stock Groups &amp; Categorization</strong></td><td>' + (state.workspace.stockGroups?.length || 0) + ' groups</td><td><button class="row-action" data-view="stockGroups">Manage</button></td></tr>' +
        '<tr><td><strong>Voucher Numbering Series (F12)</strong></td><td>' + (state.workspace.voucherNumbering?.length || 9) + ' series</td><td><button class="row-action" data-view="numbering">Configure</button></td></tr>' +
        '</tbody></table></section>' +
    '</div>';
}

function voucherEntryPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const draft = state.voucherDraft || { id: '', type: 'Payment', date: state.currentDate || localDateToday(), narration: '', lines: [{}, {}] };
  const types = ['Contra', 'Payment', 'Receipt', 'Journal', 'Sales', 'Purchase', 'Credit Note', 'Debit Note'];
  const typeOptions = types.map((t) => '<option' + (t === draft.type ? ' selected' : '') + '>' + t + '</option>').join('');
  const series = (state.workspace.voucherNumbering || []).find((s) => s.voucher_type === draft.type);
  const nextCode = draft.voucher_code || (series ? series.prefix + '-' + String(series.next_number).padStart(4, '0') : 'New');
  const dayName = draft.date ? new Date(draft.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long' }) : '';
  const readOnly = draft.status === 'Cancelled';
  const ledgerOpts = '<option value="">Choose ledger</option>' + (state.workspace.ledgers || []).map((l) => '<option value="' + escapeHtml(l.id) + '">' + escapeHtml(l.name) + '</option>').join('');
  const centreOpts = '<option value="">None</option>' + (state.workspace.costCentres || []).map((c) => '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.name) + '</option>').join('');
  const linesHtml = (draft.lines?.length ? draft.lines : [{}, {}]).map((line) => {
    const lid = line?.ledger_id || line?.ledgerId || '';
    const cid = line?.cost_centre_id || line?.costCentreId || '';
    const deb = Number(line?.debit_minor || line?.debit) ? minorToInput(line.debit_minor ?? line.debit) : '';
    const crd = Number(line?.credit_minor || line?.credit) ? minorToInput(line.credit_minor ?? line.credit) : '';
    return '<div class="tally-vch-line">' +
      '<div><select name="ledgerId" required data-selected="' + escapeHtml(lid) + '"' + (readOnly ? ' disabled' : '') + '>' + ledgerOpts + '</select><div class="tally-cur-bal">' + escapeHtml(ledgerCurrentBalanceText(lid)) + '</div></div>' +
      '<select name="costCentreId" data-selected="' + escapeHtml(cid) + '"' + (readOnly ? ' disabled' : '') + '>' + centreOpts + '</select>' +
      '<input name="debit" type="number" min="0" step="0.01" placeholder="0.00" value="' + escapeHtml(deb) + '"' + (readOnly ? ' disabled' : '') + '>' +
      '<input name="credit" type="number" min="0" step="0.01" placeholder="0.00" value="' + escapeHtml(crd) + '"' + (readOnly ? ' disabled' : '') + '>' +
      (readOnly ? '<span></span>' : '<button type="button" class="remove-line" data-action="remove-screen-vch-line" aria-label="Remove line">×</button>') +
      '</div>';
  }).join('');
  return '<form id="screen-voucher-form" class="tally-voucher-screen">' +
    '<input name="id" type="hidden" value="' + escapeHtml(draft.id || '') + '">' +
    '<div class="tally-vch-header">' +
      '<div class="tally-vch-header-left"><span class="tally-vch-ribbon" data-vch="' + escapeHtml(draft.type) + '">' + escapeHtml(draft.type) + '</span>' +
      '<label>Type <select name="type"' + (readOnly ? ' disabled' : '') + '>' + typeOptions + '</select></label>' +
      '<strong>No. ' + escapeHtml(nextCode) + '</strong></div>' +
      '<div class="tally-vch-meta"><label>Date <input name="date" type="date" value="' + escapeHtml(draft.date) + '" required' + (readOnly ? ' disabled' : '') + '></label><span>' + escapeHtml(dayName) + '</span></div>' +
    '</div>' +
    '<div class="tally-vch-body">' +
      '<div class="tally-vch-grid-head"><span>PARTICULARS</span><span>COST CENTRE</span><span style="text-align:right">DEBIT (₹)</span><span style="text-align:right">CREDIT (₹)</span><span></span></div>' +
      '<div id="screen-vch-lines" class="tally-vch-lines">' + linesHtml + '</div>' +
      '<div class="tally-vch-totals-bar"><span id="screen-vch-diff">Difference: ₹0.00 · Balanced</span><span id="screen-vch-debit">Dr ₹0.00</span><span id="screen-vch-credit">Cr ₹0.00</span></div>' +
      (readOnly ? '' : '<div style="margin-top:6px"><button type="button" id="add-screen-vch-line" class="link-button">＋ Add line</button></div>') +
      '<div class="tally-vch-footer">' +
        '<label class="field" style="margin:0">Narration<textarea name="narration" rows="2" maxlength="500" placeholder="Enter narration..."' + (readOnly ? ' disabled' : '') + '>' + escapeHtml(draft.narration || '') + '</textarea></label>' +
        (readOnly ? '<button type="button" class="button button-quiet" data-view="vouchers">Back to Register</button>' : '<div class="tally-accept-box"><span>Accept?</span><button type="submit" class="button button-primary">Yes (Ctrl+A)</button><button type="button" class="button button-quiet" data-view="overview">No (Esc)</button></div>') +
      '</div>' +
    '</div>' +
    '</form>';
}

function vouchersPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const action = '<button class=\"button button-primary\" data-action=\"new-voucher\"><span>＋</span> New voucher</button>';
  return heading('TRANSACTION REGISTER', 'Vouchers', 'Record, review, edit, and cancel transactions for ' + company.name, action) +
    '<div class=\"section-toolbar\"><p>' + state.workspace.recentVouchers.length + ' vouchers · cancelled entries remain in the register</p><button class=\"button button-quiet\" data-action=\"export-vouchers\">Export CSV</button></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>NO.</th><th>DATE</th><th>TYPE</th><th>NARRATION</th><th class=\"numeric\">AMOUNT (₹)</th><th>STATUS</th><th></th></tr></thead><tbody>' + voucherRows(state.workspace.recentVouchers) + '</tbody></table></div></section>' +
    '<p class=\"module-note\">Cancelled vouchers stay visible for review and are excluded from posted balances. CSV export includes every voucher line and its status.</p>';
}

function ordersPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const action = '<button class=\"button button-quiet\" data-action=\"new-purchase-order\">＋ Purchase order</button><button class=\"button button-primary\" data-action=\"new-sales-order\">＋ Sales order</button>';
  const rows = state.workspace.orders.length
    ? state.workspace.orders.map((order) => {
      const code = (order.type === 'Sales' ? 'SO' : 'PO') + '-' + String(order.number).padStart(4, '0');
      const status = order.fulfillment_status === 'Cancelled'
        ? '<span class=\"status-cancelled\">Cancelled</span>'
        : order.fulfillment_status === 'Completed'
          ? '<span class=\"balance-ok\">Completed</span>'
          : '<span class=\"type-pill\">' + escapeHtml(order.fulfillment_status) + '</span>';
      const noteAction = Number(order.remaining_document_quantity_milli) > 0
        ? '<button class=\"row-action\" data-action=\"record-fulfillment\" data-id=\"' + escapeHtml(order.id) + '\">' + (order.type === 'Sales' ? 'Record delivery' : 'Record receipt') + '</button>' : '';
      const actions = order.status === 'Open'
        ? noteAction + (order.remaining_quantity_milli > 0 ? '<button class=\"row-action\" data-action=\"invoice-order\" data-id=\"' + escapeHtml(order.id) + '\">Invoice remaining</button>' : '') +
          '<button class=\"row-action danger\" data-action=\"cancel-order\" data-id=\"' + escapeHtml(order.id) + '\">Cancel</button>'
        : '—';
      const lineText = order.status === 'Cancelled'
        ? '<small>Order cancelled</small>'
        : order.lines.slice(0, 3).map((line) => '<small>' + escapeHtml(line.item_name) + ' · ' + quantityText(Math.max(Number(line.remaining_quantity_milli), 0)) + ' ' + escapeHtml(line.unit) + ' to invoice · ' + quantityText(Math.max(Number(line.remaining_document_quantity_milli), 0)) + ' to ' + (order.type === 'Sales' ? 'deliver' : 'receive') + '</small>').join('');
      const extraLines = order.status === 'Open' && order.lines.length > 3 ? '<small>+' + (order.lines.length - 3) + ' more lines</small>' : '';
      return '<tr><td><span class=\"voucher-number\">' + escapeHtml(code) + '</span></td><td>' + escapeHtml(formatDate(order.date)) + '</td><td>' + escapeHtml(formatDate(order.due_date)) + '</td><td>' + escapeHtml(order.type === 'Sales' ? 'Sales order' : 'Purchase order') + '</td><td>' + escapeHtml(order.party_name) + '</td><td><div class=\"order-line-summary\"><strong>' + order.lines.length + ' lines</strong>' + lineText + extraLines + '</div></td><td class=\"numeric\">' + inrFromMinor(order.ordered_value_minor) + '</td><td class=\"numeric\">' + inrFromMinor(order.status === 'Cancelled' ? 0 : order.remaining_value_minor) + '</td><td>' + status + '</td><td><div class=\"row-actions\">' + actions + '</div></td></tr>';
    }).join('')
    : emptyRow(10, 'No orders yet. Sales and purchase orders will appear here.');
  return heading('ORDER PROCESSING', 'Orders', 'Track agreed quantities and invoice fulfillment for ' + company.name, action) +
    '<div class=\"section-toolbar\"><p>' + state.workspace.orders.length + ' sales and purchase orders</p></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>ORDER</th><th>DATE</th><th>DUE DATE</th><th>TYPE</th><th>PARTY</th><th>ORDER LINES</th><th class=\"numeric\">ORDER VALUE (₹)</th><th class=\"numeric\">OPEN VALUE (₹)</th><th>STATUS</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>' +
    '<p class=\"module-note\">Orders do not post to ledgers or move stock. Invoices fulfill bill quantities; Delivery and Receipt Notes record goods movement. A shared tracking number keeps an invoice and its note from moving the same stock twice.</p>';
}

function fulfillmentDocumentsPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const action = '<button class=\"button button-quiet\" data-action=\"new-receipt-note\">＋ Receipt Note</button><button class=\"button button-primary\" data-action=\"new-delivery-note\">＋ Delivery Note</button>';
  const documents = state.workspace.fulfillmentDocuments || [];
  const rows = documents.length
    ? documents.map((document) => {
      const code = (document.kind === 'Delivery Note' ? 'DN-' : 'RN-') + String(document.number).padStart(4, '0');
      const orderCode = document.order_number
        ? (document.type === 'Sales' ? 'SO-' : 'PO-') + String(document.order_number).padStart(4, '0') : '—';
      const status = document.status === 'Cancelled'
        ? '<span class=\"status-cancelled\">Cancelled</span>'
        : '<span class=\"balance-ok\">Posted</span>';
      const cancel = document.status === 'Posted'
        ? '<button class=\"row-action danger\" data-action=\"cancel-fulfillment-document\" data-id=\"' + escapeHtml(document.id) + '\">Cancel</button>' : '—';
      const lines = document.lines.slice(0, 2).map((line) => escapeHtml(line.item_name) + ' · ' + quantityText(line.quantity_milli) + ' ' + escapeHtml(line.unit)).join('<br>');
      return '<tr><td><span class=\"voucher-number\">' + escapeHtml(code) + '</span></td><td>' + escapeHtml(formatDate(document.date)) + '</td><td>' + escapeHtml(document.kind) + '</td><td>' + escapeHtml(document.party_name) + '</td><td>' + escapeHtml(document.tracking_number || '—') + '</td><td>' + escapeHtml(orderCode) + '</td><td>' + (lines || '—') + (document.lines.length > 2 ? '<br><small>+' + (document.lines.length - 2) + ' more lines</small>' : '') + '</td><td class=\"numeric\">' + inrFromMinor(document.total_value_minor) + '</td><td>' + status + '</td><td>' + cancel + '</td></tr>';
    }).join('')
    : emptyRow(10, 'No Delivery Notes or Receipt Notes have been recorded.');
  return heading('INVENTORY DOCUMENTS', 'Delivery & Receipt Notes', 'Record goods dispatched or received, with order and tracking references.', action) +
    '<div class=\"section-toolbar\"><p>' + documents.length + ' inventory documents · no ledger postings</p></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>NO.</th><th>DATE</th><th>TYPE</th><th>PARTY</th><th>TRACKING NO.</th><th>ORDER</th><th>ITEMS</th><th class=\"numeric\">VALUE (₹)</th><th>STATUS</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>' +
    '<p class=\"module-note\">Posted Delivery Notes reduce goods on hand and Receipt Notes increase it. Matching invoices use the same tracking number and do not duplicate those quantities. Cancelled documents do not affect stock.</p>';
}

function ledgersPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const action = '<button class=\"button button-primary\" data-action=\"new-ledger\"><span>＋</span> Create Ledger</button>';
  const balanceById = new Map((state.workspace.trialBalance || []).map((r) => [r.id, r]));
  const grouped = new Map();
  for (const ledger of state.workspace.ledgers) {
    if (!grouped.has(ledger.group_name)) grouped.set(ledger.group_name, []);
    grouped.get(ledger.group_name).push(ledger);
  }
  const rows = [];
  for (const [groupName, list] of [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    rows.push('<tr class="tally-coa-group"><td colspan="4">' + escapeHtml(groupName) + ' (' + list.length + ')</td></tr>');
    for (const ledger of list) {
      const isAdjustment = ledger.name === 'Opening Balance Adjustments';
      const debit = Number(ledger.opening_debit_minor || 0);
      const credit = Number(ledger.opening_credit_minor || 0);
      const opening = debit ? inrFromMinor(debit) + ' Dr' : credit ? inrFromMinor(credit) + ' Cr' : '—';
      const tb = balanceById.get(ledger.id);
      const closingNet = tb ? Number(tb.net_minor || 0) : 0;
      const closing = closingNet ? inrFromMinor(Math.abs(closingNet)) + (closingNet < 0 ? ' Cr' : ' Dr') : '—';
      const edit = isAdjustment ? 'System managed' : '<button class=\"row-action\" data-action=\"edit-ledger\" data-id=\"' + escapeHtml(ledger.id) + '\">Alter</button>';
      rows.push('<tr><td class="tree-indent"><strong>' + escapeHtml(ledger.name) + '</strong></td><td>' + escapeHtml(opening) + '</td><td class="numeric"><strong>' + escapeHtml(closing) + '</strong></td><td><div class="row-actions">' + edit + '</div></td></tr>');
    }
  }
  const body = rows.length ? rows.join('') : emptyRow(4, 'No ledgers yet.');
  return heading('CHART OF ACCOUNTS (H)', 'Chart of Accounts', 'Hierarchical groups and ledgers for ' + company.name, action) +
    '<div class=\"section-toolbar\"><p>' + state.workspace.ledgers.length + ' ledgers across ' + grouped.size + ' groups</p></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>PARTICULARS (GROUP / LEDGER)</th><th>OPENING BALANCE</th><th class=\"numeric\">CLOSING BALANCE</th><th></th></tr></thead><tbody>' + body + '</tbody></table></div></section>';
}

function gstStateName(code) {
  return (state.workspace.gstStates || []).find(([stateCode]) => stateCode === String(code))?.[1] || '';
}

function gstStateOptions(selected = '', includePrompt = true) {
  const prompt = includePrompt ? '<option value=\"\">Choose state</option>' : '';
  return prompt + (state.workspace.gstStates || []).map(([code, name]) =>
    '<option value=\"' + escapeHtml(code) + '\"' + (String(selected) === code ? ' selected' : '') + '>' + escapeHtml(code + ' · ' + name) + '</option>'
  ).join('');
}

function mastersPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const tabs = [['gst', 'GST setup'], ['parties', 'Parties'], ['items', 'Items & services']]
    .map(([key, label]) => '<button class=\"report-tab' + (state.masterTab === key ? ' active' : '') + '\" data-master-tab=\"' + key + '\">' + label + '</button>').join('');
  let body = '';
  if (state.masterTab === 'gst') {
    body = '<section class=\"panel master-panel\"><form id=\"gst-settings-form\" class=\"master-form\"><div class=\"panel-heading\"><div><h2>Company GST registration</h2><p>These details are saved with each tax invoice.</p></div></div><div class=\"master-form-fields\">' +
      '<label class=\"field\">State<select name=\"stateCode\" required>' + gstStateOptions(company.state_code) + '</select></label>' +
      '<label class=\"field\">Registration type<select name=\"registrationType\"><option' + (company.gst_registration_type === 'Unregistered' ? ' selected' : '') + '>Unregistered</option><option' + (company.gst_registration_type === 'Regular' ? ' selected' : '') + '>Regular</option><option' + (company.gst_registration_type === 'Composition' ? ' selected' : '') + '>Composition</option></select></label>' +
      '<label class=\"field\">GSTIN<input name=\"gstin\" maxlength=\"15\" value=\"' + escapeHtml(company.gstin || '') + '\" autocapitalize=\"characters\"></label>' +
      '<label class=\"field wide-field\">Business address<textarea name=\"address\" rows=\"3\" maxlength=\"500\">' + escapeHtml(company.address || '') + '</textarea></label>' +
      '</div><div class=\"master-form-actions\"><span>GST portal validation and filing are not connected.</span><button class=\"button button-primary\">Save GST details</button></div></form></section>';
  } else if (state.masterTab === 'parties') {
    const rows = state.workspace.parties.length
      ? state.workspace.parties.map((party) => '<tr><td><strong>' + escapeHtml(party.name) + '</strong></td><td>' + escapeHtml(party.role) + '</td><td>' + escapeHtml(party.gstin || '—') + '</td><td>' + escapeHtml(gstStateName(party.state_code)) + '</td><td><button class=\"row-action\" data-action=\"edit-party\" data-id=\"' + escapeHtml(party.id) + '\">Edit</button></td></tr>').join('')
      : emptyRow(5, 'No party masters yet.');
    body = '<div class=\"section-toolbar\"><p>' + state.workspace.parties.length + ' parties</p><button class=\"button button-primary\" data-action=\"new-party\">＋ Add party</button></div><section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>PARTY</th><th>ROLE</th><th>GSTIN</th><th>STATE</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  } else {
    const stockById = new Map((state.workspace.stockSummary || []).map((stock) => [stock.id, stock]));
    const rows = state.workspace.items.length
      ? state.workspace.items.map((item) => {
        const stock = stockById.get(item.id);
        const onHand = stock ? quantityText(stock.on_hand_quantity_milli) + ' ' + item.unit : '—';
        return '<tr><td><strong>' + escapeHtml(item.name) + '</strong></td><td>' + escapeHtml(item.kind) + '</td><td>' + escapeHtml(item.hsn_sac || '—') + '</td><td>' + escapeHtml(item.unit) + '</td><td>' + (Number(item.gst_rate_bp) / 100).toFixed(2) + '%</td><td class=\"numeric\">' + inrFromMinor(item.unit_rate_minor) + '</td><td class=\"numeric\">' + escapeHtml(onHand) + '</td><td class=\"numeric\">' + (stock ? inrFromMinor(stock.stock_value_minor) : '—') + '</td><td><button class=\"row-action\" data-action=\"edit-item\" data-id=\"' + escapeHtml(item.id) + '\">Edit</button></td></tr>';
      }).join('')
      : emptyRow(9, 'No item or service masters yet.');
    body = '<div class=\"section-toolbar\"><p>' + state.workspace.items.length + ' items and services · goods quantities update from posted tax invoices and Stock Journals</p><button class=\"button button-primary\" data-action=\"new-item\">＋ Add item or service</button></div><section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>NAME</th><th>TYPE</th><th>HSN / SAC</th><th>UNIT</th><th>GST RATE</th><th class=\"numeric\">DEFAULT RATE (₹)</th><th class=\"numeric\">ON HAND</th><th class=\"numeric\">STOCK VALUE (₹)</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }
  return heading('BUSINESS MASTERS', 'Masters', 'Manage GST registration, parties, and items for ' + company.name) +
    '<div class=\"report-tabs\">' + tabs + '</div>' + body;
}

function trialBalanceReport() {
  const balance = state.workspace.trialBalance || [];
  const totals = state.workspace.trialBalanceTotals || { debits: 0, credits: 0 };
  const asAt = formatDate(state.workspace.reportRange?.to);
  const balanced = Number(totals.debits || 0) === Number(totals.credits || 0);
  const rows = balance.length
    ? balance.map((ledger) => '<tr class="gateway-company-row" data-action="drill-ledger" data-id="' + escapeHtml(ledger.id) + '" title="Click to view Account Ledger"><td><strong>' + escapeHtml(ledger.name) + '</strong></td><td class=\"ledger-group\">' + escapeHtml(ledger.group_name) + '</td><td class=\"numeric\">' + inrFromMinor(ledger.debits) + '</td><td class=\"numeric\">' + inrFromMinor(ledger.credits) + '</td></tr>').join('')
    : emptyRow(4, 'Add an opening balance or post a voucher to see account balances.');
  return '<div class=\"section-toolbar\"><div class=\"report-summary\"><span>As at ' + escapeHtml(asAt) + '</span><span class=\"' + (balanced ? 'balance-ok' : 'status-cancelled') + '\">' + (balanced ? 'Balanced' : 'Difference found') + '</span></div><button class=\"button button-quiet\" data-action=\"export-vouchers\">Export voucher CSV</button></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>LEDGER</th><th>GROUP</th><th class=\"numeric\">DEBIT (₹)</th><th class=\"numeric\">CREDIT (₹)</th></tr></thead><tbody>' + rows + '<tr class=\"statement-total\"><td colspan=\"2\">Total</td><td class=\"numeric\">' + inrFromMinor(totals.debits) + '</td><td class=\"numeric\">' + inrFromMinor(totals.credits) + '</td></tr></tbody></table></div></section>';
}

function finalAccountsPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const pl = state.workspace.profitAndLoss || {};
  const bs = state.workspace.balanceSheet || {};
  const gp = pl.grossProfitMinor ?? 0;
  const np = pl.netProfitMinor ?? 0;
  const tab = (state.faTab && state.faTab !== 'all') ? state.faTab : 'trading';

  const hero = '<div class="final-accounts-hero">' +
    '<div class="fa-kpi-card"><small>1. Trading Result</small><strong>' + inrFromMinor(gp) + '</strong><span>' + (gp >= 0 ? 'Gross Profit c/d' : 'Gross Loss c/d') + '</span></div>' +
    '<div class="fa-kpi-card"><small>2. Profit &amp; Loss Result</small><strong>' + inrFromMinor(np) + '</strong><span>' + (np >= 0 ? 'Net Profit' : 'Net Loss') + '</span></div>' +
    '<div class="fa-kpi-card"><small>3. Balance Sheet Total</small><strong>' + inrFromMinor(bs.assetTotalMinor || 0) + '</strong><span>' + (Math.abs(bs.differenceMinor || 0) < 1 ? 'Balanced ✓' : 'Diff: ' + inrFromMinor(bs.differenceMinor)) + '</span></div>' +
  '</div>';

  const tabs = [
    ['trading', '1. Trading Account'],
    ['pl', '2. Profit & Loss A/c'],
    ['bs', '3. Balance Sheet']
  ].map(([k, label]) => '<button type="button" class="fa-segment-btn' + (tab === k ? ' active' : '') + '" data-action="set-fa-tab" data-tab="' + k + '">' + label + '</button>').join('');

  const wrapCard = (title, badge, bodyHtml) =>
    '<section class="fa-section-card"><div class="fa-section-header"><h3>' + title + '</h3><span>' + badge + '</span></div><div style="padding:14px">' + bodyHtml + '</div></section>';

  let body = '';
  if (tab === 'trading') {
    body += wrapCard('1. Trading Account', 'Gross Profit: ' + inrFromMinor(gp), tradingAccountReport());
  } else if (tab === 'pl') {
    body += wrapCard('2. Profit & Loss Account', 'Net Profit: ' + inrFromMinor(np), profitAndLossReport());
  } else {
    body += wrapCard('3. Balance Sheet', 'Assets: ' + inrFromMinor(bs.assetTotalMinor || 0), balanceSheetReport());
  }

  return heading('FINAL ACCOUNTS · COMBINED STATEMENT', 'Final Accounts', 'Trading Account, Profit & Loss A/c, and Balance Sheet for ' + company.name) +
    hero +
    '<div class="fa-segment-bar">' + tabs + '</div>' +
    body;
}

function tradingAccountReport() {
  const report = state.workspace.profitAndLoss;
  const range = state.workspace.reportRange || {};
  const section = (title, rows, totalLabel, total, extraRowHtml = '') => {
    const body = rows.length
      ? rows.map((row) => '<tr class="gateway-company-row" data-action="drill-ledger" data-id="' + escapeHtml(row.id) + '" title="Click to view Account Ledger"><td>' + escapeHtml(row.name) + ' <small class="ledger-group">(' + escapeHtml(row.group_name) + ')</small></td><td class="numeric">' + inrFromMinor(row.amount_minor) + '</td></tr>').join('')
      : (extraRowHtml ? '' : emptyRow(2, 'No entries in this section.'));
    return '<div class="tally-t-col"><div class="tally-t-col-head"><span>' + title + '</span><span>Amount (₹)</span></div><table><tbody>' + body + extraRowHtml + '<tr class="statement-total"><td>' + totalLabel + '</td><td class="numeric">' + inrFromMinor(total) + '</td></tr></tbody></table></div>';
  };
  const gp = report.grossProfitMinor ?? 0;
  const tradingDr = report.tradingExpenses || [];
  const tradingCr = report.tradingIncome || [];
  const tradingDrTotal = (report.tradingExpenseTotalMinor || 0) + (gp > 0 ? gp : 0);
  const tradingCrTotal = (report.tradingIncomeTotalMinor || 0) + (gp < 0 ? Math.abs(gp) : 0);
  const gpCarryDownDr = gp >= 0
    ? '<tr class="statement-total"><td>Gross Profit c/d (Transferred to P&amp;L A/c)</td><td class="numeric">' + inrFromMinor(gp) + '</td></tr>'
    : '';
  const gpCarryDownCr = gp < 0
    ? '<tr class="statement-total"><td>Gross Loss c/d (Transferred to P&amp;L A/c)</td><td class="numeric">' + inrFromMinor(Math.abs(gp)) + '</td></tr>'
    : '';
  return '<div class="section-toolbar"><span>Trading Account · ' + escapeHtml(formatDate(range.from)) + ' – ' + escapeHtml(formatDate(range.to)) + '</span></div>' +
    '<div class="tally-t-report">' +
      section('Particulars (Purchases &amp; Direct Expenses / Dr)', tradingDr, 'Total', tradingDrTotal, gpCarryDownDr) +
      section('Particulars (Sales &amp; Direct Incomes / Cr)', tradingCr, 'Total', tradingCrTotal, gpCarryDownCr) +
    '</div>' +
    '<section class="panel profit-total"><span>Gross Profit / (Loss) — Current Financial Year</span><strong>' + inrFromMinor(gp) + '</strong></section>';
}

function profitAndLossReport() {
  const report = state.workspace.profitAndLoss;
  const range = state.workspace.reportRange || {};
  const section = (title, rows, totalLabel, total, extraRowHtml = '') => {
    const body = rows.length
      ? rows.map((row) => '<tr class="gateway-company-row" data-action="drill-ledger" data-id="' + escapeHtml(row.id) + '" title="Click to view Account Ledger"><td>' + escapeHtml(row.name) + ' <small class="ledger-group">(' + escapeHtml(row.group_name) + ')</small></td><td class="numeric">' + inrFromMinor(row.amount_minor) + '</td></tr>').join('')
      : (extraRowHtml ? '' : emptyRow(2, 'No entries in this section.'));
    return '<div class="tally-t-col"><div class="tally-t-col-head"><span>' + title + '</span><span>Amount (₹)</span></div><table><tbody>' + body + extraRowHtml + '<tr class="statement-total"><td>' + totalLabel + '</td><td class="numeric">' + inrFromMinor(total) + '</td></tr></tbody></table></div>';
  };

  const gp = report.grossProfitMinor ?? (report.netProfitMinor || 0);
  const indDr = report.indirectExpenses || report.expenses || [];
  const indCr = report.indirectIncome || report.income || [];
  const gpBroughtDownCr = gp >= 0
    ? '<tr class="statement-total"><td>Gross Profit b/d (From Trading A/c)</td><td class="numeric">' + inrFromMinor(gp) + '</td></tr>'
    : '';
  const gpBroughtDownDr = gp < 0
    ? '<tr class="statement-total"><td>Gross Loss b/d (From Trading A/c)</td><td class="numeric">' + inrFromMinor(Math.abs(gp)) + '</td></tr>'
    : '';
  const plDrTotal = (report.indirectExpenseTotalMinor ?? report.expenseTotalMinor ?? 0) + (gp < 0 ? Math.abs(gp) : 0);
  const plCrTotal = (report.indirectIncomeTotalMinor ?? report.incomeTotalMinor ?? 0) + (gp > 0 ? gp : 0);

  return '<div class="section-toolbar"><span>Profit &amp; Loss Account · ' + escapeHtml(formatDate(range.from)) + ' – ' + escapeHtml(formatDate(range.to)) + '</span></div>' +
    '<div class="tally-t-report">' +
      section('Particulars (Indirect Expenses / Dr)', indDr, 'Total', plDrTotal, gpBroughtDownDr) +
      section('Particulars (Indirect Incomes / Cr)', indCr, 'Total', plCrTotal, gpBroughtDownCr) +
    '</div>' +
    '<section class="panel profit-total"><span>Net Profit / (Loss) — Current Financial Year</span><strong>' + inrFromMinor(report.netProfitMinor) + '</strong></section>';
}

function cashFlowReport() {
  const company = state.workspace.activeCompany;
  const from = state.cashFlowFrom || company.books_start_date;
  const to = state.cashFlowTo || state.currentDate || localDateToday();
  const data = state.cashFlowData;
  const rows = data?.periods.length
    ? data.periods.map((period) => {
      const month = new Date(period.month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      return '<tr><td><strong>' + escapeHtml(month) + '</strong><small class="table-subline">' + escapeHtml(formatDate(period.from)) + ' – ' + escapeHtml(formatDate(period.to)) + '</small></td><td class="numeric">' + inrFromMinor(period.receipts_minor) + '</td><td class="numeric">' + inrFromMinor(period.payments_minor) + '</td><td class="numeric">' + inrFromMinor(period.movement_minor) + '</td><td class="numeric"><strong>' + inrFromMinor(period.closing_balance_minor) + '</strong></td></tr>';
    }).join('')
    : emptyRow(5, 'No cash or bank activity in this period.');
  return '<form id="cash-flow-filter-form" class="books-filters"><label class="field">From<input name="from" type="date" min="' + escapeHtml(company.books_start_date) + '" value="' + escapeHtml(from) + '" required></label>' +
    '<label class="field">To<input name="to" type="date" value="' + escapeHtml(to) + '" required></label><button class="button button-quiet" type="submit">Apply dates</button></form>' +
    (data ? '<div class="stat-grid cash-flow-cards">' +
      statCard('Opening cash and bank', inrFromMinor(data.opening_balance_minor), 'At the start of the selected period') +
      statCard('External receipts', inrFromMinor(data.receipts_minor), 'Cash received from non-cash accounts') +
      statCard('External payments', inrFromMinor(data.payments_minor), 'Cash paid to non-cash accounts') +
      statCard('Closing cash and bank', inrFromMinor(data.closing_balance_minor), 'After all posted movements') +
      '</div>' : '<section class="panel books-empty">Choose a period, then select Apply dates to load the cash flow.</section>') +
    (data ? '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>PERIOD</th><th class="numeric">RECEIPTS (₹)</th><th class="numeric">PAYMENTS (₹)</th><th class="numeric">NET MOVEMENT (₹)</th><th class="numeric">CLOSING BALANCE (₹)</th></tr></thead><tbody>' + rows + '</tbody></table></div></section><p class="module-note">Internal transfers between cash and bank ledgers affect balances but are excluded from external receipts and payments. This learning summary is not a statutory cash flow statement.</p>' : '');
}

function balanceSheetReport() {
  const report = state.workspace.balanceSheet;
  const asAt = formatDate(state.workspace.reportRange?.to);
  const section = (title, rows, totalLabel, total) => {
    const body = rows.length
      ? rows.map((row) => {
        const clickable = row.id && row.id !== 'accumulated-result';
        return '<tr' + (clickable ? ' class="gateway-company-row" data-action="drill-ledger" data-id="' + escapeHtml(row.id) + '" title="Click to view Account Ledger"' : '') + '><td>' + escapeHtml(row.name) + ' <small class="ledger-group">(' + escapeHtml(row.group_name) + ')</small></td><td class="numeric">' + inrFromMinor(row.amount_minor) + '</td></tr>';
      }).join('')
      : emptyRow(2, 'No balances in this section.');
    return '<div class="tally-t-col"><div class="tally-t-col-head"><span>' + title + '</span><span>Amount (₹)</span></div><table><tbody>' + body + '<tr class="statement-total"><td>' + totalLabel + '</td><td class="numeric">' + inrFromMinor(total) + '</td></tr></tbody></table></div>';
  };
  const status = Math.abs(report.differenceMinor) < 1
    ? '<span class=\"balance-ok\">Balanced</span>'
    : '<span class=\"status-cancelled\">Difference ' + inrFromMinor(report.differenceMinor) + '</span>';
  return '<div class=\"section-toolbar\"><span>As at ' + escapeHtml(asAt) + '</span>' + status + '</div><div class=\"tally-t-report\">' +
    section('Liabilities', report.liabilities, 'Total', report.liabilityTotalMinor) +
    section('Assets', report.assets, 'Total', report.assetTotalMinor) +
    '</div>';
}

function gstSummaryReport() {
  const data = state.gstSummary;
  if (!data) return '<section class=\"panel books-empty\">Loading GST invoice summary…</section>';
  const rows = data.rows.length
    ? data.rows.map((row) => '<tr><td>' + (row.type === 'Sales' ? 'Outward supplies' : 'Inward supplies') + '</td><td>' + escapeHtml(gstStateName(row.place_of_supply_code) || row.place_of_supply_code) + '</td><td>' + row.invoices + '</td><td class=\"numeric\">' + inrFromMinor(row.taxable_minor) + '</td><td class=\"numeric\">' + inrFromMinor(row.cgst_minor) + '</td><td class=\"numeric\">' + inrFromMinor(row.sgst_minor) + '</td><td class=\"numeric\">' + inrFromMinor(row.igst_minor) + '</td><td class=\"numeric\">' + inrFromMinor(row.total_minor) + '</td></tr>').join('')
    : emptyRow(8, 'No posted GST invoices in this financial-year range.');
  return '<div class=\"section-toolbar\"><span>Invoice summary · ' + escapeHtml(formatDate(data.range.from)) + ' to ' + escapeHtml(formatDate(data.range.to)) + '</span><button class=\"button button-quiet\" data-action=\"new-sales-invoice\">＋ Sales invoice</button></div><section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>SUPPLY TYPE</th><th>PLACE OF SUPPLY</th><th>INVOICES</th><th class=\"numeric\">TAXABLE (₹)</th><th class=\"numeric\">CGST (₹)</th><th class=\"numeric\">SGST (₹)</th><th class=\"numeric\">IGST (₹)</th><th class=\"numeric\">TOTAL (₹)</th></tr></thead><tbody>' + rows + '</tbody></table></div></section><p class=\"module-note\">This is an educational summary of posted LedgerDesk tax invoices. It is not a GST return or filing export.</p>';
}

function stockSummaryReport() {
  const rows = state.workspace.stockSummary || [];
  const body = rows.length
    ? rows.map((stock) => {
      const onHand = Number(stock.on_hand_quantity_milli);
      const reorder = Number(stock.reorder_quantity_milli);
      const status = onHand < 0 ? '<span class="status-cancelled">Negative</span>'
        : reorder > 0 && onHand <= reorder ? '<span class="status-cancelled">Below reorder</span>'
          : onHand === 0 ? '<span class="type-pill">No stock</span>' : '<span class="balance-ok">Available</span>';
      return '<tr><td><strong>' + escapeHtml(stock.name) + '</strong></td><td>' + escapeHtml(stock.unit) + '</td>' +
        '<td class="numeric">' + escapeHtml(quantityText(stock.opening_quantity_milli)) + '</td>' +
        '<td class="numeric">' + escapeHtml(quantityText(stock.purchase_quantity_milli)) + '</td>' +
        '<td class="numeric">' + escapeHtml(quantityText(stock.sales_quantity_milli)) + '</td>' +
        '<td class="numeric">' + escapeHtml(quantityText(stock.adjustment_quantity_milli)) + '</td>' +
        '<td class="numeric">' + escapeHtml(quantityText(stock.on_hand_quantity_milli)) + '</td>' +
        '<td class="numeric">' + inrFromMinor(stock.average_unit_cost_minor) + '</td>' +
        '<td class="numeric"><strong>' + inrFromMinor(stock.stock_value_minor) + '</strong></td>' +
        '<td class="numeric">' + escapeHtml(quantityText(stock.reorder_quantity_milli)) + '</td><td>' + status + '</td></tr>';
    }).join('')
    : emptyRow(11, 'Add a goods item to begin tracking quantities and stock value.');
  const low = rows.filter((stock) => Number(stock.reorder_quantity_milli) > 0 && Number(stock.on_hand_quantity_milli) <= Number(stock.reorder_quantity_milli)).length;
  const totalValue = rows.reduce((sum, stock) => sum + Number(stock.stock_value_minor || 0), 0);
  return '<div class="section-toolbar"><span>' + rows.length + ' stock items · ' + low + ' at or below reorder · Closing value <strong>' + inrFromMinor(totalValue) + '</strong></span><button class="button button-primary" data-action="new-stock-journal">＋ Stock Journal</button></div>' +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>ITEM</th><th>UNIT</th><th class="numeric">OPENING</th><th class="numeric">PURCHASES</th><th class="numeric">SALES</th><th class="numeric">STOCK JOURNAL</th><th class="numeric">ON HAND</th><th class="numeric">AVERAGE COST (₹)</th><th class="numeric">STOCK VALUE (₹)</th><th class="numeric">REORDER</th><th>STATUS</th></tr></thead><tbody>' + body + '</tbody></table></div></section>' +
    '<p class="module-note">Average Cost values closing stock using opening value, posted purchase cost, and Stock Journal adjustments divided by available quantity. Stock Journals update inventory quantities and value only; they do not post accounting ledger entries. Negative quantities are shown with zero stock value.</p>';
}

function outstandingsReport() {
  const isReceivable = state.outstandingType === 'Receivable';
  const invoiceType = isReceivable ? 'Sales' : 'Purchase';
  const bills = (state.workspace.openBills || []).filter((bill) => bill.type === invoiceType);
  const total = bills.reduce((sum, bill) => sum + Number(bill.outstanding_minor), 0);
  const buckets = [
    ['Not due', (days) => days <= 0], ['1–30 days', (days) => days >= 1 && days <= 30],
    ['31–60 days', (days) => days >= 31 && days <= 60], ['61–90 days', (days) => days >= 61 && days <= 90],
    ['Over 90 days', (days) => days > 90]
  ];
  const bucketCards = buckets.map(([label, matches]) => {
    const amount = bills.filter((bill) => matches(Number(bill.overdue_days))).reduce((sum, bill) => sum + Number(bill.outstanding_minor), 0);
    return '<div class=\"aging-card\"><span>' + label + '</span><strong>' + inrFromMinor(amount) + '</strong></div>';
  }).join('');
  const rows = bills.length
    ? bills.map((bill) => '<tr><td><strong>' + escapeHtml(bill.party_name) + '</strong></td><td>#' + String(bill.number).padStart(4, '0') + '</td><td>' + escapeHtml(formatDate(bill.date)) + '</td><td>' + escapeHtml(formatDate(bill.due_date)) + '</td><td class=\"numeric\">' + Math.max(0, Number(bill.overdue_days)) + '</td><td class=\"numeric\">' + inrFromMinor(bill.total_minor) + '</td><td class=\"numeric\">' + inrFromMinor(bill.settled_minor) + '</td><td class=\"numeric\"><strong>' + inrFromMinor(bill.outstanding_minor) + '</strong></td><td><button class=\"row-action\" data-action=\"settle-bill\" data-id=\"' + escapeHtml(bill.id) + '\">' + (isReceivable ? 'Receive' : 'Pay') + '</button></td></tr>').join('')
    : emptyRow(9, isReceivable ? 'No open sales bills.' : 'No open purchase bills.');
  const overdueCount = bills.filter((bill) => Number(bill.overdue_days) > 0).length;
  return '<div class=\"report-tabs\"><button class=\"report-tab' + (isReceivable ? ' active' : '') + '\" data-outstanding-type=\"Receivable\">Receivables</button><button class=\"report-tab' + (!isReceivable ? ' active' : '') + '\" data-outstanding-type=\"Payable\">Payables</button></div><div class=\"section-toolbar\"><span>' + bills.length + ' open bills · ' + overdueCount + ' overdue · Total ' + inrFromMinor(total) + '</span></div><div class=\"aging-grid\">' + bucketCards + '</div><section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>PARTY</th><th>BILL</th><th>DATE</th><th>DUE DATE</th><th class=\"numeric\">OVERDUE DAYS</th><th class=\"numeric\">ORIGINAL (₹)</th><th class=\"numeric\">SETTLED (₹)</th><th class=\"numeric\">BALANCE (₹)</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section><p class=\"module-note\">Ageing is based on due date. Receipt/payment allocations made from this report are bill-specific; general on-account allocations are not included.</p>';
}

function syncCenterPage() {
  const company = state.workspace?.activeCompany;
  const info = state.syncInfo;
  const primaryIp = info?.addresses?.[0] ? `${info.addresses[0]}:${info.port || 4789}` : 'Start Desktop app on Wi-Fi';
  const allIps = (info?.addresses || []).map((ip) => `${ip}:${info?.port || 4789}`).join('  ·  ') || '—';
  const devices = info?.connectedDevices || [];
  const devicesRows = devices.length
    ? devices.map((d) => '<tr><td><strong>' + escapeHtml(d.name) + '</strong></td><td>' + escapeHtml(d.ip) + '</td><td><span class="type-pill">' + escapeHtml(d.via) + '</span></td><td>' + escapeHtml(new Date(d.lastSeen).toLocaleTimeString()) + '</td></tr>').join('')
    : '<tr><td colspan="4" class="empty-row">No mobile devices connected yet. Open Sync on Android to connect.</td></tr>';
  const cloud = state.cloudMeta;
  const cloudStatusHtml = cloud === null
    ? 'Checking cloud backup…'
    : cloud.exists
      ? 'Last cloud backup: <strong>' + escapeHtml(new Date(cloud.updatedAt).toLocaleString()) + '</strong> · ' + escapeHtml(cloud.device || 'Device') + (cloud.companyName ? ' (' + escapeHtml(cloud.companyName) + ')' : '') + ' · ' + Math.round((cloud.sizeBytes || 0) / 1024) + ' KB'
      : 'No cloud backup saved for this account yet.';
  return heading('MOBILE & CLOUD INTERLINK (Z: SYNC)', 'Cloud & Mobile Sync', 'Access your LedgerDesk accounting data anywhere via Firebase Cloud Sync, or link with Android over Wi-Fi / USB.') +
    '<section class="panel" style="margin-bottom:14px"><div class="panel-heading"><div><h2>☁️ Firebase Cloud Sync (Data Anywhere)</h2><p>Signed in as ' + escapeHtml(state.authSession?.email || state.authSession?.displayName || 'User') + '</p></div></div>' +
      '<div style="padding:14px">' +
        '<p class="module-note" style="margin-top:0">' + cloudStatusHtml + '</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">' +
          '<button type="button" class="button button-primary" data-action="cloud-upload" ' + (state.cloudBusy ? 'disabled' : '') + '>' + (state.cloudBusy ? 'Syncing…' : '☁️ Upload Workspace to Cloud') + '</button>' +
          '<button type="button" class="button button-quiet" data-action="cloud-download" ' + (state.cloudBusy ? 'disabled' : '') + '>⬇️ Restore from Cloud</button>' +
          '<button type="button" class="button button-quiet" data-action="cloud-refresh" ' + (state.cloudBusy ? 'disabled' : '') + '>Refresh Status</button>' +
        '</div>' +
      '</div>' +
    '</section>' +
    '<div class="sync-grid">' +
      '<div style="display:grid;gap:12px;align-content:start">' +
        '<section class="panel"><div class="panel-heading"><div><h2>Desktop Sync Server (' + escapeHtml(info?.hostname || 'This PC') + ')</h2><p>' + (info?.listening ? 'Active and listening on port ' + info.port : 'Checking server status…') + '</p></div></div>' +
          '<div style="padding:12px">' +
            '<div class="eyebrow">ENTER THIS ON ANDROID</div>' +
            '<div class="sync-ip-box"><span>' + escapeHtml(primaryIp) + '</span><button type="button" class="row-action" data-action="copy-sync-ip" data-ip="' + escapeHtml(primaryIp) + '">Copy IP</button></div>' +
            '<p class="module-note">All detected IPs: <strong>' + escapeHtml(allIps) + '</strong></p>' +
            '<p class="module-note">Active company: <strong>' + escapeHtml(company?.name || 'None selected') + '</strong> (' + (state.workspace?.totals?.vouchers || 0) + ' vouchers)</p>' +
            '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' +
              '<button type="button" class="button button-primary" data-action="backup">Save .sqlite Backup (Y)</button>' +
              '<button type="button" class="button button-quiet" data-action="refresh-sync-info">Refresh Devices</button>' +
              '<button type="button" class="button button-quiet" data-action="check-updates">Check for Updates</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="panel table-panel"><div class="panel-heading"><div><h2>Connected Devices (' + devices.length + ')</h2><p>Phones &amp; clients linked to this Desktop</p></div></div>' +
          '<div class="table-wrap"><table><thead><tr><th>DEVICE</th><th>IP</th><th>VIA</th><th>LAST SEEN</th></tr></thead><tbody>' + devicesRows + '</tbody></table></div>' +
        '</section>' +
      '</div>' +
      '<section class="panel"><div class="panel-heading"><div><h2>Step-by-Step Sync Instructions (USB / Wi-Fi)</h2><p>Follow these 6 steps to link Android with Desktop</p></div></div>' +
        '<div class="sync-steps">' +
          '<div class="sync-step"><div class="sync-step-num">1</div><div><strong>Connect Both Devices to the Same Wi-Fi</strong><p>Make sure your Android phone and this computer are on the exact same Wi-Fi router (not mobile data or an isolated guest Wi-Fi).</p></div></div>' +
          '<div class="sync-step"><div class="sync-step-num">2</div><div><strong>Allow Firewall Access (If Prompted)</strong><p>On macOS/Windows, click <em>Allow</em> if the firewall asks about incoming connections for LedgerDesk / Electron on port 4789.</p></div></div>' +
          '<div class="sync-step"><div class="sync-step-num">3</div><div><strong>Open LedgerDesk Mobile → Sync</strong><p>Tap <em>Sync</em> in the top-right or bottom bar of the Android app.</p></div></div>' +
          '<div class="sync-step"><div class="sync-step-num">4</div><div><strong>Enter Desktop IP &amp; Test Connection</strong><p>Type <code>' + escapeHtml(primaryIp) + '</code> and tap <em>Test Connection</em>. You should see <em>Connected! Active company: ' + escapeHtml(company?.name || '...') + '</em>.</p></div></div>' +
          '<div class="sync-step"><div class="sync-step-num">5</div><div><strong>Pull Desktop Data to Android</strong><p>Tap <em>Pull from Desktop</em> on Android to copy your companies, ledgers, and vouchers onto your phone.</p></div></div>' +
          '<div class="sync-step"><div class="sync-step-num">6</div><div><strong>Push New Mobile Vouchers to Desktop</strong><p>In Android <em>Vouchers</em>, check <em>Also push to LedgerDesk Desktop over Wi-Fi</em> before tapping <em>Accept</em> — Desktop updates live.</p></div></div>' +
        '</div>' +
      '</section>' +
    '</div>';
}

function groupSummaryReport() {
  const data = state.groupSummaryData;
  if (!data) return '<section class="panel books-empty">Loading Group Summary…</section>';
  const rows = data.rows.length
    ? data.rows.map((r) => '<tr><td><strong>' + escapeHtml(r.group_name) + '</strong></td><td class="numeric">' + r.ledger_count + '</td><td class="numeric">' + inrFromMinor(r.period_debits) + '</td><td class="numeric">' + inrFromMinor(r.period_credits) + '</td><td class="numeric">' + (r.closing_debit_minor ? inrFromMinor(r.closing_debit_minor) : '—') + '</td><td class="numeric">' + (r.closing_credit_minor ? inrFromMinor(r.closing_credit_minor) : '—') + '</td></tr>').join('')
    : emptyRow(6, 'No account groups found.');
  return '<div class="section-toolbar"><span>Group-wise aggregated balances as at ' + escapeHtml(formatDate(data.asAt)) + '</span></div>' +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>ACCOUNT GROUP</th><th class="numeric">LEDGERS</th><th class="numeric">PERIOD DEBIT</th><th class="numeric">PERIOD CREDIT</th><th class="numeric">CLOSING DR</th><th class="numeric">CLOSING CR</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function monthlySummaryReport() {
  const data = state.monthlySummaryData;
  const ledgerOpts = '<option value="">All ledgers</option>' + (state.workspace.ledgers || [])
    .map((l) => '<option value="' + escapeHtml(l.id) + '"' + (l.id === state.monthlyLedgerId ? ' selected' : '') + '>' + escapeHtml(l.name) + '</option>').join('');
  const filter = '<form id="monthly-summary-form" class="books-filters"><label class="field books-ledger-picker">Ledger<select name="ledgerId">' + ledgerOpts + '</select></label><button class="button button-quiet" type="submit">Apply</button></form>';
  if (!data) return filter + '<section class="panel books-empty">Loading Monthly Summary…</section>';
  const rows = data.rows.length
    ? data.rows.map((r) => {
      const monthLabel = new Date(r.month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      return '<tr><td><strong>' + escapeHtml(monthLabel) + '</strong></td><td class="numeric">' + r.voucher_count + '</td><td class="numeric">' + inrFromMinor(r.debit_minor) + '</td><td class="numeric">' + inrFromMinor(r.credit_minor) + '</td></tr>';
    }).join('')
    : emptyRow(4, 'No posted voucher activity yet.');
  return filter + '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>MONTH</th><th class="numeric">VOUCHERS</th><th class="numeric">TOTAL DEBIT (₹)</th><th class="numeric">TOTAL CREDIT (₹)</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function ratioAnalysisReport() {
  const bs = state.workspace.balanceSheet || { assets: [], liabilities: [] };
  const pl = state.workspace.profitAndLoss || { incomeTotalMinor: 0, expenseTotalMinor: 0, netProfitMinor: 0 };
  const stockTotal = (state.workspace.stockSummary || []).reduce((s, r) => s + Number(r.stock_value_minor || 0), 0);
  const currentAssetGroups = new Set(['Current Assets', 'Cash-in-Hand', 'Bank Accounts', 'Sundry Debtors', 'Stock-in-Hand', 'Loans & Advances']);
  const currentLiabGroups = new Set(['Current Liabilities', 'Sundry Creditors', 'Duties & Taxes']);
  const currentAssets = bs.assets.filter((r) => currentAssetGroups.has(r.group_name)).reduce((s, r) => s + Number(r.amount_minor || 0), 0) + stockTotal;
  const currentLiabilities = bs.liabilities.filter((r) => currentLiabGroups.has(r.group_name)).reduce((s, r) => s + Number(r.amount_minor || 0), 0);
  const workingCapital = currentAssets - currentLiabilities;
  const currentRatio = currentLiabilities > 0 ? (currentAssets / currentLiabilities).toFixed(2) + ' : 1' : '—';
  const quickAssets = Math.max(0, currentAssets - stockTotal);
  const quickRatio = currentLiabilities > 0 ? (quickAssets / currentLiabilities).toFixed(2) + ' : 1' : '—';
  const netProfitPct = pl.incomeTotalMinor > 0 ? ((pl.netProfitMinor / pl.incomeTotalMinor) * 100).toFixed(2) + '%' : '—';
  const debtors = bs.assets.filter((r) => r.group_name === 'Sundry Debtors').reduce((s, r) => s + Number(r.amount_minor || 0), 0);
  const creditors = bs.liabilities.filter((r) => r.group_name === 'Sundry Creditors').reduce((s, r) => s + Number(r.amount_minor || 0), 0);
  return '<div class="stat-grid">' +
    statCard('Working Capital', inrFromMinor(workingCapital), 'Current Assets minus Current Liabilities') +
    statCard('Current Ratio', currentRatio, 'Current Assets / Current Liabilities') +
    statCard('Quick Ratio', quickRatio, '(Current Assets - Closing Stock) / Current Liabilities') +
    statCard('Net Profit %', netProfitPct, 'Net Profit / Total Income') +
    '</div>' +
    '<div class="tally-t-report">' +
    '<div class="tally-t-col"><div class="tally-t-col-head"><span>Principal Groups</span><span>Amount (₹)</span></div><table><tbody>' +
    '<tr><td>Current Assets (incl. Closing Stock)</td><td class="numeric">' + inrFromMinor(currentAssets) + '</td></tr>' +
    '<tr><td>Current Liabilities</td><td class="numeric">' + inrFromMinor(currentLiabilities) + '</td></tr>' +
    '<tr><td>Closing Stock Value</td><td class="numeric">' + inrFromMinor(stockTotal) + '</td></tr>' +
    '<tr><td>Sundry Debtors (Receivables)</td><td class="numeric">' + inrFromMinor(debtors) + '</td></tr>' +
    '<tr><td>Sundry Creditors (Payables)</td><td class="numeric">' + inrFromMinor(creditors) + '</td></tr>' +
    '</tbody></table></div>' +
    '<div class="tally-t-col"><div class="tally-t-col-head"><span>Principal Ratios</span><span>Value</span></div><table><tbody>' +
    '<tr><td>Current Ratio</td><td class="numeric"><strong>' + escapeHtml(currentRatio) + '</strong></td></tr>' +
    '<tr><td>Quick Ratio</td><td class="numeric"><strong>' + escapeHtml(quickRatio) + '</strong></td></tr>' +
    '<tr><td>Working Capital</td><td class="numeric"><strong>' + inrFromMinor(workingCapital) + '</strong></td></tr>' +
    '<tr><td>Net Profit Margin</td><td class="numeric"><strong>' + escapeHtml(netProfitPct) + '</strong></td></tr>' +
    '<tr><td>Total Income (FY)</td><td class="numeric">' + inrFromMinor(pl.incomeTotalMinor) + '</td></tr>' +
    '</tbody></table></div>' +
    '</div>';
}

function reportsPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const tabs = [
    ['trialBalance', 'Trial balance'], ['groupSummary', 'Group summary'], ['monthlySummary', 'Monthly summary'],
    ['comparativeTrial', 'Comparative trial'], ['tradingAccount', 'Trading account'], ['profitAndLoss', 'Profit & loss'],
    ['comparativePl', 'Comparative P&L'], ['balanceSheet', 'Balance sheet'], ['ratioAnalysis', 'Ratio analysis'],
    ['budgetReport', 'Budget variance'], ['costCentreReport', 'Cost centres'], ['gstSummary', 'GST summary'],
    ['stockSummary', 'Stock summary'], ['outstandings', 'Outstandings'], ['cashFlow', 'Cash flow']
  ].map(([key, title]) => '<button class=\"report-tab' + (state.report === key ? ' active' : '') + '\" data-report=\"' + key + '\">' + title + '</button>').join('');
  const reportBody = state.report === 'tradingAccount'
    ? tradingAccountReport()
    : state.report === 'profitAndLoss'
      ? profitAndLossReport()
    : state.report === 'groupSummary' ? groupSummaryReport()
      : state.report === 'monthlySummary' ? monthlySummaryReport()
        : state.report === 'comparativeTrial' ? comparativeTrialBalanceReport()
          : state.report === 'comparativePl' ? comparativePLReport()
            : state.report === 'balanceSheet' ? balanceSheetReport()
              : state.report === 'ratioAnalysis' ? ratioAnalysisReport()
                : state.report === 'budgetReport' ? budgetReportTab()
                  : state.report === 'costCentreReport' ? costCentreReportTab()
                    : state.report === 'gstSummary' ? gstSummaryReport()
                      : state.report === 'stockSummary' ? stockSummaryReport()
                        : state.report === 'outstandings' ? outstandingsReport()
                          : state.report === 'cashFlow' ? cashFlowReport() : trialBalanceReport();
  return heading('FINANCIAL REPORTS', 'Reports', 'Account balances and financial statements for ' + company.name + ' (Click any ledger to drill down)') +
    '<div class=\"report-tabs\">' + tabs + '</div>' + reportBody +
    '<p class=\"module-note\">Trial balance and balance sheet include opening balances and posted vouchers dated through today. Profit and loss covers the active financial year.</p>';
}

function comparativePeriodForm(formId) {
  const company = state.workspace.activeCompany;
  const today = state.currentDate || localDateToday();
  const fromA = state.compFromA || company.books_start_date;
  const toA = state.compToA || today;
  const fromB = state.compFromB || company.books_start_date;
  const toB = state.compToB || today;
  return '<form id="' + formId + '" class="comparative-filters">' +
    '<label class="field">Period A from<input name="fromA" type="date" min="' + escapeHtml(company.books_start_date) + '" value="' + escapeHtml(fromA) + '" required></label>' +
    '<label class="field">Period A to<input name="toA" type="date" value="' + escapeHtml(toA) + '" required></label>' +
    '<label class="field">Period B from<input name="fromB" type="date" min="' + escapeHtml(company.books_start_date) + '" value="' + escapeHtml(fromB) + '" required></label>' +
    '<label class="field">Period B to<input name="toB" type="date" value="' + escapeHtml(toB) + '" required></label>' +
    '<button class="button button-quiet" type="submit">Compare</button></form>';
}

function comparativeTrialBalanceReport() {
  const data = state.compTrialData;
  const form = comparativePeriodForm('comp-trial-form');
  if (!data) return form + '<section class="panel books-empty">Select two date ranges and click Compare to view period-over-period ledger activity.</section>';
  const formatNet = (minor) => inrFromMinor(Math.abs(minor)) + (minor < 0 ? ' Cr' : minor > 0 ? ' Dr' : '');
  const rows = data.rows.length
    ? data.rows.map((row) => {
      const varClass = row.variance_minor > 0 ? 'variance-positive' : row.variance_minor < 0 ? 'variance-negative' : '';
      return '<tr><td><strong>' + escapeHtml(row.name) + '</strong></td><td class="ledger-group">' + escapeHtml(row.group_name) + '</td><td class="numeric">' + escapeHtml(formatNet(row.period_a_minor)) + '</td><td class="numeric">' + escapeHtml(formatNet(row.period_b_minor)) + '</td><td class="numeric ' + varClass + '">' + (row.variance_minor > 0 ? '+' : '') + inrFromMinor(row.variance_minor) + '</td></tr>';
    }).join('')
    : emptyRow(5, 'No posted activity in either period.');
  return form + '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>LEDGER</th><th>GROUP</th><th class="numeric">PERIOD A NET</th><th class="numeric">PERIOD B NET</th><th class="numeric">VARIANCE (B - A)</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function comparativePLReport() {
  const data = state.compPlData;
  const form = comparativePeriodForm('comp-pl-form');
  if (!data) return form + '<section class="panel books-empty">Select two date ranges and click Compare to view comparative Profit &amp; Loss.</section>';
  const renderRows = (list) => list.length
    ? list.map((row) => {
      const varClass = row.variance_minor > 0 ? 'variance-positive' : row.variance_minor < 0 ? 'variance-negative' : '';
      return '<tr><td>' + escapeHtml(row.name) + '</td><td class="ledger-group">' + escapeHtml(row.group_name) + '</td><td class="numeric">' + inrFromMinor(row.period_a_minor) + '</td><td class="numeric">' + inrFromMinor(row.period_b_minor) + '</td><td class="numeric ' + varClass + '">' + (row.variance_minor > 0 ? '+' : '') + inrFromMinor(row.variance_minor) + '</td></tr>';
    }).join('')
    : emptyRow(5, 'No entries in either period.');
  const t = data.totals;
  return form +
    '<div class="statement-grid">' +
    '<section class="panel"><div class="panel-heading"><div><h2>Income</h2></div></div><div class="table-wrap"><table><thead><tr><th>LEDGER</th><th>GROUP</th><th class="numeric">PERIOD A</th><th class="numeric">PERIOD B</th><th class="numeric">VARIANCE</th></tr></thead><tbody>' + renderRows(data.income) + '<tr class="statement-total"><td colspan="2">Total income</td><td class="numeric">' + inrFromMinor(t.incomeA) + '</td><td class="numeric">' + inrFromMinor(t.incomeB) + '</td><td class="numeric">' + inrFromMinor(t.incomeB - t.incomeA) + '</td></tr></tbody></table></div></section>' +
    '<section class="panel"><div class="panel-heading"><div><h2>Expenses</h2></div></div><div class="table-wrap"><table><thead><tr><th>LEDGER</th><th>GROUP</th><th class="numeric">PERIOD A</th><th class="numeric">PERIOD B</th><th class="numeric">VARIANCE</th></tr></thead><tbody>' + renderRows(data.expenses) + '<tr class="statement-total"><td colspan="2">Total expenses</td><td class="numeric">' + inrFromMinor(t.expenseA) + '</td><td class="numeric">' + inrFromMinor(t.expenseB) + '</td><td class="numeric">' + inrFromMinor(t.expenseB - t.expenseA) + '</td></tr></tbody></table></div></section>' +
    '</div><section class="panel profit-total"><span>Net profit / (loss) comparison</span><strong>Period A: ' + inrFromMinor(t.netProfitA) + ' · Period B: ' + inrFromMinor(t.netProfitB) + '</strong></section>';
}

function budgetReportTab() {
  const data = state.budgetData;
  if (!data) return '<section class="panel books-empty">Loading budget variance report…</section>';
  const rows = data.rows.length
    ? data.rows.map((b) => {
      const varClass = b.variance_minor >= 0 ? 'variance-positive' : 'variance-negative';
      return '<tr><td><strong>' + escapeHtml(b.name) + '</strong></td><td>' + escapeHtml(b.ledger_name) + '</td><td>' + escapeHtml(b.cost_centre_name || 'All') + '</td><td>' + escapeHtml(formatDate(b.period_from)) + ' – ' + escapeHtml(formatDate(b.period_to)) + '</td><td class="numeric">' + inrFromMinor(b.amount_minor) + '</td><td class="numeric">' + inrFromMinor(b.actual_minor) + '</td><td class="numeric ' + varClass + '">' + inrFromMinor(b.variance_minor) + '</td></tr>';
    }).join('')
    : emptyRow(7, 'No budgets configured yet.');
  return '<div class="section-toolbar"><span>' + data.rows.length + ' budget targets</span><button class="button button-primary" data-action="new-budget">＋ Create budget</button></div>' +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>BUDGET</th><th>LEDGER</th><th>COST CENTRE</th><th>PERIOD</th><th class="numeric">BUDGET (₹)</th><th class="numeric">ACTUAL (₹)</th><th class="numeric">VARIANCE (₹)</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function costCentreReportTab() {
  const company = state.workspace.activeCompany;
  const from = state.booksFrom || company.books_start_date;
  const to = state.booksTo || state.currentDate || localDateToday();
  const data = state.costCentreData;
  const form = '<form id="cost-centre-report-form" class="books-filters"><label class="field">From<input name="from" type="date" min="' + escapeHtml(company.books_start_date) + '" value="' + escapeHtml(from) + '" required></label><label class="field">To<input name="to" type="date" value="' + escapeHtml(to) + '" required></label><button class="button button-quiet" type="submit">Apply dates</button></form>';
  if (!data) return form + '<section class="panel books-empty">Choose dates and click Apply dates to load cost centre activity.</section>';
  const rows = data.rows.length
    ? data.rows.map((r) => '<tr><td class="' + (r.parent_id ? 'tree-indent' : '') + '"><strong>' + escapeHtml(r.name) + '</strong></td><td>' + escapeHtml(r.parent_name || 'Primary') + '</td><td class="numeric">' + r.voucher_count + '</td><td class="numeric">' + inrFromMinor(r.debit_minor) + '</td><td class="numeric">' + inrFromMinor(r.credit_minor) + '</td><td class="numeric"><strong>' + inrFromMinor(r.net_minor) + '</strong></td></tr>').join('')
    : emptyRow(6, 'No cost centres defined yet.');
  return form + '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>COST CENTRE</th><th>PARENT</th><th class="numeric">VOUCHERS</th><th class="numeric">DEBITS (₹)</th><th class="numeric">CREDITS (₹)</th><th class="numeric">NET (₹)</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function costCentresPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const centres = state.workspace.costCentres || [];
  const rows = centres.length
    ? centres.map((c) => '<tr><td class="' + (c.parent_id ? 'tree-indent' : '') + '"><strong>' + escapeHtml(c.name) + '</strong></td><td>' + escapeHtml(c.parent_name || 'Primary') + '</td><td><div class="row-actions"><button class="row-action" data-action="edit-cost-centre" data-id="' + escapeHtml(c.id) + '">Edit</button></div></td></tr>').join('')
    : emptyRow(3, 'No cost centres yet. Add one to track departmental expenses or revenues.');
  return heading('COST ACCOUNTING', 'Cost Centres', 'Allocate voucher lines to departments or projects in ' + company.name, '<button class="button button-primary" data-action="new-cost-centre">＋ Add cost centre</button>') +
    '<div class="section-toolbar"><p>' + centres.length + ' cost centres</p><button class="button button-quiet" data-action="cost-centre-report">View Cost Centre Report</button></div>' +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>COST CENTRE</th><th>PARENT</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function budgetsPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  return heading('BUDGETS & CONTROLS', 'Budgets', 'Set period targets and monitor variance for ' + company.name, '<button class="button button-primary" data-action="new-budget">＋ Create budget</button>') +
    budgetReportTab();
}

function currenciesPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const baseCode = company.currency || 'INR';
  const query = (state.currencyQuery || '').trim().toLowerCase();
  const currencies = (state.workspace.currencies || []).filter((c) => {
    if (!query) return true;
    return String(c.code || '').toLowerCase().includes(query) ||
      String(c.name || '').toLowerCase().includes(query) ||
      String(c.symbol || '').toLowerCase().includes(query);
  });
  const rows = currencies.length
    ? currencies.map((c) => {
      const rateNum = Number(c.exchange_rate_bp) / 10000;
      const rateText = rateNum.toFixed(4);
      const inverseText = rateNum > 0 ? (1 / rateNum).toFixed(4) + ' ' + escapeHtml(baseCode) : '—';
      const badge = c.is_base
        ? '<span class="balance-ok">Base currency</span>'
        : '<span class="currency-live-dot">● Auto Live</span>';
      return '<tr><td><strong>' + escapeHtml(c.code) + '</strong></td><td>' + escapeHtml(c.name) + '</td><td>' + escapeHtml(c.symbol) + '</td><td class="numeric">' + c.decimal_places + '</td><td class="numeric">' + escapeHtml(rateText) + '</td><td class="numeric">' + inverseText + '</td><td>' + badge + '</td></tr>';
    }).join('')
    : emptyRow(7, 'No currencies match your filter.');
  const statusPill = state.lastCurrencySync
    ? '<span class="balance-ok">● Live Auto-Updated (' + escapeHtml(state.lastCurrencySync.source) + ')</span>'
    : '<span class="currency-live-dot">● Auto-Syncing from Internet...</span>';
  return heading('AUTOMATIC LIVE WORLD CURRENCIES', 'Currencies (' + (state.workspace.currencies || []).length + ')', 'Automatically updated up-to-date exchange rates for ' + company.name, statusPill) +
    currencySlideHtml(state.workspace, false) +
    '<div style="margin:10px 0"><input id="currency-search" type="search" value="' + escapeHtml(state.currencyQuery || '') + '" placeholder="Filter currencies by code, name, or symbol (e.g. USD, $, Euro, AED)..." style="width:100%;max-width:420px;padding:6px 10px;border:1px solid var(--line);border-radius:3px;background:var(--surface);color:var(--ink)"></div>' +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>CODE</th><th>NAME</th><th>SYMBOL</th><th class="numeric">DECIMALS</th><th class="numeric">1 ' + escapeHtml(baseCode) + ' =</th><th class="numeric">1 UNIT =</th><th>STATUS</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function stockGroupsPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const groups = state.workspace.stockGroups || [];
  const rows = groups.length
    ? groups.map((g) => '<tr><td class="' + (g.parent_id ? 'tree-indent' : '') + '"><strong>' + escapeHtml(g.name) + '</strong></td><td>' + escapeHtml(g.parent_name || 'Primary') + '</td><td><div class="row-actions"><button class="row-action" data-action="edit-stock-group" data-id="' + escapeHtml(g.id) + '">Edit</button></div></td></tr>').join('')
    : emptyRow(3, 'No stock groups yet. Add groups to organize your inventory items.');
  return heading('INVENTORY MASTERS', 'Stock Groups', 'Hierarchical item categorization for ' + company.name, '<button class="button button-primary" data-action="new-stock-group">＋ Add stock group</button>') +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>STOCK GROUP</th><th>PARENT</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function recurringVouchersPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const templates = state.workspace.recurringTemplates || [];
  const rows = templates.length
    ? templates.map((t) => {
      const badge = t.is_active ? '<span class="recurring-badge">Active</span>' : '<span class="recurring-badge recurring-paused">Paused</span>';
      return '<tr><td><strong>' + escapeHtml(t.name) + '</strong></td><td><span class="type-pill">' + escapeHtml(t.voucher_type) + '</span></td><td>' + escapeHtml(t.frequency) + '</td><td>' + escapeHtml(formatDate(t.next_due_date)) + '</td><td>' + badge + '</td><td><div class="row-actions"><button class="row-action" data-action="toggle-recurring" data-id="' + escapeHtml(t.id) + '">' + (t.is_active ? 'Pause' : 'Resume') + '</button></div></td></tr>';
    }).join('')
    : emptyRow(6, 'No recurring voucher templates yet.');
  const actions = '<button class="button button-quiet" data-action="process-recurring">Post due vouchers now</button><button class="button button-primary" data-action="new-recurring">＋ New template</button>';
  return heading('AUTOMATION', 'Recurring Vouchers', 'Templates for scheduled voucher posting in ' + company.name, actions) +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>TEMPLATE</th><th>TYPE</th><th>FREQUENCY</th><th>NEXT DUE DATE</th><th>STATUS</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function voucherNumberingPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const series = state.workspace.voucherNumbering || [];
  const rows = series.map((s) => '<tr><td><strong>' + escapeHtml(s.voucher_type) + '</strong></td><td><span class="voucher-number">' + escapeHtml(s.prefix) + '</span></td><td class="numeric">' + s.next_number + '</td><td><span class="type-pill">' + escapeHtml(s.prefix + '-' + String(s.next_number).padStart(4, '0')) + '</span></td><td><div class="row-actions"><button class="row-action" data-action="edit-numbering" data-type="' + escapeHtml(s.voucher_type) + '">Configure</button></div></td></tr>').join('');
  return heading('VOUCHER SERIES', 'Voucher Numbering', 'Configure type-specific prefixes and sequence numbers for ' + company.name) +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>VOUCHER TYPE</th><th>PREFIX</th><th class="numeric">NEXT NUMBER</th><th>NEXT CODE PREVIEW</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function voucherSearchPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const results = state.searchResults;
  const typeOptions = [''].concat(['Journal', 'Payment', 'Receipt', 'Sales', 'Purchase', 'Contra', 'Credit Note', 'Debit Note', 'Stock Journal'])
    .map((t) => '<option value="' + escapeHtml(t) + '">' + escapeHtml(t || 'All types') + '</option>').join('');
  const form = '<form id="voucher-search-form" class="search-filters">' +
    '<label class="field">Search text<input name="query" placeholder="Narration, prefix, or number"></label>' +
    '<label class="field">Type<select name="type">' + typeOptions + '</select></label>' +
    '<label class="field">From<input name="from" type="date" min="' + escapeHtml(company.books_start_date) + '"></label>' +
    '<label class="field">To<input name="to" type="date"></label>' +
    '<label class="field">Min (₹)<input name="minAmount" type="number" min="0" step="0.01" placeholder="0.00"></label>' +
    '<label class="field">Max (₹)<input name="maxAmount" type="number" min="0" step="0.01" placeholder="Any"></label>' +
    '<button class="button button-primary" type="submit">Search</button></form>';
  const rows = results === null
    ? emptyRow(7, 'Enter search criteria and click Search.')
    : results.length
      ? results.map((v) => {
        const code = v.voucher_code || ('#' + String(v.number).padStart(4, '0'));
        const cancelled = v.status === 'Cancelled';
        return '<tr' + (cancelled ? ' class="cancelled-row"' : '') + '><td><span class="voucher-number">' + escapeHtml(code) + '</span></td><td>' + escapeHtml(formatDate(v.date)) + '</td><td><span class="type-pill">' + escapeHtml(v.type) + '</span></td><td>' + escapeHtml(v.narration || '—') + '</td><td class="numeric">' + inrFromMinor(v.total_minor) + '</td><td>' + (cancelled ? '<span class="status-cancelled">Cancelled</span>' : '<span class="balance-ok">Posted</span>') + '</td><td><button class="row-action" data-action="view-voucher" data-id="' + escapeHtml(v.id) + '">Open</button></td></tr>';
      }).join('')
      : emptyRow(7, 'No vouchers match those filters.');
  return heading('TRANSACTION SEARCH', 'Voucher Search', 'Find vouchers by narration, number, type, date, or amount in ' + company.name) +
    form +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>CODE</th><th>DATE</th><th>TYPE</th><th>NARRATION</th><th class="numeric">AMOUNT (₹)</th><th>STATUS</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function booksPage() {
  const company = state.workspace.activeCompany;
  if (!company) return dashboard();
  const todayText = localDateToday();
  const from = state.booksFrom || company.books_start_date;
  const to = state.booksTo || todayText;
  const cashBankLedgers = state.workspace.ledgers.filter((ledger) => ['Cash-in-Hand', 'Bank Accounts'].includes(ledger.group_name));
  const bankLedgers = state.workspace.ledgers.filter((ledger) => ledger.group_name === 'Bank Accounts');
  const ledgerList = ['cashBank', 'bankRecon'].includes(state.booksTab) ? (state.booksTab === 'bankRecon' ? bankLedgers : cashBankLedgers) : state.workspace.ledgers;
  const ledgerId = state.booksTab === 'cashBank'
    ? state.cashBankLedgerId || cashBankLedgers[0]?.id || ''
    : state.booksTab === 'bankRecon'
      ? state.bankReconLedgerId || bankLedgers[0]?.id || ''
    : state.booksLedgerId || state.workspace.ledgers[0]?.id || '';
  const tabs = [['dayBook', 'Day book'], ['ledger', 'Account ledger'], ['cashBank', 'Cash/Bank book'], ['bankRecon', 'Bank reconciliation']]
    .map(([key, label]) => `<button class="report-tab${state.booksTab === key ? ' active' : ''}" data-books-tab="${key}">${label}</button>`).join('');
  const ledgerPicker = ['ledger', 'cashBank', 'bankRecon'].includes(state.booksTab)
    ? `<label class="field books-ledger-picker">Ledger<select id="books-ledger-picker">${ledgerList.map((ledger) => `<option value="${escapeHtml(ledger.id)}"${ledger.id === ledgerId ? ' selected' : ''}>${escapeHtml(ledger.name)}</option>`).join('')}</select></label>`
    : '';
  const reportBody = state.booksTab === 'dayBook'
    ? dayBookTable()
    : state.booksTab === 'cashBank' ? cashBankBookTable()
      : state.booksTab === 'bankRecon' ? bankReconciliationTable() : ledgerStatementTable();
  const pageAction = state.booksTab === 'bankRecon'
    ? '<button class="button button-primary" data-action="import-bank-statement">＋ Import statement</button>'
    : '<button class="button button-primary" data-action="new-voucher"><span>＋</span> New voucher</button>';
  return heading('TRANSACTION BOOKS', 'Books', 'Review dated voucher activity and ledger balances for ' + company.name, pageAction) +
    `<div class="report-tabs">${tabs}</div>` +
    `<form id="books-filter-form" class="books-filters"><label class="field">From<input name="from" type="date" min="${escapeHtml(company.books_start_date)}" value="${escapeHtml(from)}" required></label>` +
      `<label class="field">To<input name="to" type="date" value="${escapeHtml(to)}" required></label>${ledgerPicker}<button class="button button-quiet" type="submit">Apply dates</button></form>` +
    reportBody + (state.booksTab === 'bankRecon'
      ? '<p class="module-note">Only exact amount matches can be linked. Statement imports do not create or change accounting vouchers. Review unmatched entries and record any missing book transactions separately.</p>'
      : '<p class="module-note">Cancelled entries remain visible for audit review and are excluded from running balances and posted totals.</p>');
}

function dayBookTable() {
  const data = state.booksData?.kind === 'dayBook' ? state.booksData.value : null;
  if (!data) return '<section class=\"panel books-empty\">Choose a date range, then select Apply dates to load the day book.</section>';
  const rows = data.entries.length
    ? data.entries.map((entry) => {
      const cancelled = entry.status === 'Cancelled';
      return '<tr' + (cancelled ? ' class=\"cancelled-row\"' : '') + '><td>' + escapeHtml(formatDate(entry.date)) + '</td><td><span class=\"voucher-number\">#' + String(entry.number).padStart(4, '0') + '</span></td><td><span class=\"type-pill\">' + escapeHtml(entry.type) + '</span></td><td>' + escapeHtml(entry.narration || '—') + '</td><td class=\"numeric\">' + inrFromMinor(entry.debit_minor) + '</td><td class=\"numeric\">' + inrFromMinor(entry.credit_minor) + '</td><td>' + (cancelled ? '<span class=\"status-cancelled\">Cancelled</span>' : '<span class=\"balance-ok\">Posted</span>') + '</td><td><button class=\"row-action\" data-action=\"view-voucher\" data-id=\"' + escapeHtml(entry.id) + '\">Open</button></td></tr>';
    }).join('')
    : emptyRow(8, 'No vouchers in this date range.');
  return '<div class=\"books-summary\"><span>' + data.totals.vouchers + ' posted vouchers in range</span><span>Posted debits <strong>' + inrFromMinor(data.totals.debits) + '</strong></span><span>Posted credits <strong>' + inrFromMinor(data.totals.credits) + '</strong></span></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>DATE</th><th>NO.</th><th>TYPE</th><th>NARRATION</th><th class=\"numeric\">DEBIT (₹)</th><th class=\"numeric\">CREDIT (₹)</th><th>STATUS</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function ledgerStatementTable() {
  const data = state.booksData?.kind === 'ledger' ? state.booksData.value : null;
  if (!data) return '<section class=\"panel books-empty\">Choose a ledger and date range, then select Apply dates.</section>';
  const balanceText = (minor) => inrFromMinor(Math.abs(Number(minor))) + (Number(minor) < 0 ? ' Cr' : ' Dr');
  const rows = data.entries.length
    ? data.entries.map((entry) => '<tr' + (entry.status === 'Cancelled' ? ' class=\"cancelled-row\"' : '') + '><td>' + escapeHtml(formatDate(entry.date)) + '</td><td><span class=\"voucher-number\">#' + String(entry.number).padStart(4, '0') + '</span></td><td>' + escapeHtml(entry.type) + '</td><td>' + escapeHtml(entry.narration || '—') + '</td><td class=\"numeric\">' + inrFromMinor(entry.debit_minor) + '</td><td class=\"numeric\">' + inrFromMinor(entry.credit_minor) + '</td><td class=\"numeric\">' + escapeHtml(balanceText(entry.running_balance_minor)) + '</td><td>' + (entry.status === 'Cancelled' ? '<span class=\"status-cancelled\">Cancelled</span>' : '<span class=\"balance-ok\">Posted</span>') + '</td></tr>').join('')
    : emptyRow(8, 'No ledger entries in this date range.');
  return '<div class=\"books-summary\"><span><strong>' + escapeHtml(data.ledger.name) + '</strong></span><span>Opening <strong>' + escapeHtml(balanceText(data.opening_balance_minor)) + '</strong></span><span>Closing <strong>' + escapeHtml(balanceText(data.closing_balance_minor)) + '</strong></span></div>' +
    '<section class=\"panel table-panel\"><div class=\"table-wrap\"><table><thead><tr><th>DATE</th><th>NO.</th><th>TYPE</th><th>NARRATION</th><th class=\"numeric\">DEBIT (₹)</th><th class=\"numeric\">CREDIT (₹)</th><th class=\"numeric\">RUNNING BALANCE</th><th>STATUS</th></tr></thead><tbody>' + rows +
    '<tr class=\"statement-total\"><td colspan=\"4\">Posted totals in range</td><td class=\"numeric\">' + inrFromMinor(data.totals.debits) + '</td><td class=\"numeric\">' + inrFromMinor(data.totals.credits) + '</td><td colspan=\"2\"></td></tr></tbody></table></div></section>';
}

function cashBankBookTable() {
  const data = state.booksData?.kind === 'cashBank' ? state.booksData.value : null;
  if (!data) return '<section class="panel books-empty">Choose a cash or bank ledger and date range, then select Apply dates.</section>';
  const balanceText = (minor) => inrFromMinor(Math.abs(Number(minor))) + (Number(minor) < 0 ? ' Cr' : ' Dr');
  const rows = data.entries.length
    ? data.entries.map((entry) => '<tr' + (entry.status === 'Cancelled' ? ' class="cancelled-row"' : '') + '><td>' + escapeHtml(formatDate(entry.date)) + '</td><td><span class="voucher-number">#' + String(entry.number).padStart(4, '0') + '</span></td><td>' + escapeHtml(entry.type) + '</td><td>' + escapeHtml(entry.particulars || entry.narration || '—') + '</td><td class="numeric">' + inrFromMinor(entry.debit_minor) + '</td><td class="numeric">' + inrFromMinor(entry.credit_minor) + '</td><td class="numeric">' + escapeHtml(balanceText(entry.running_balance_minor)) + '</td><td>' + (entry.status === 'Cancelled' ? '<span class="status-cancelled">Cancelled</span>' : '<span class="balance-ok">Posted</span>') + '</td></tr>').join('')
    : emptyRow(8, 'No cash or bank entries in this date range.');
  return '<div class="books-summary"><span><strong>' + escapeHtml(data.ledger.name) + '</strong></span><span>Opening <strong>' + escapeHtml(balanceText(data.opening_balance_minor)) + '</strong></span><span>Receipts <strong>' + inrFromMinor(data.totals.receipts) + '</strong></span><span>Payments <strong>' + inrFromMinor(data.totals.payments) + '</strong></span><span>Closing <strong>' + escapeHtml(balanceText(data.closing_balance_minor)) + '</strong></span></div>' +
    '<section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>DATE</th><th>NO.</th><th>TYPE</th><th>PARTICULARS</th><th class="numeric">RECEIPTS (₹)</th><th class="numeric">PAYMENTS (₹)</th><th class="numeric">RUNNING BALANCE</th><th>STATUS</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}

function bankReconciliationTable() {
  const bankLedgers = state.workspace.ledgers.filter((ledger) => ledger.group_name === 'Bank Accounts');
  if (!bankLedgers.length) {
    return '<section class="panel books-empty">Add a ledger in the Bank Accounts group before reconciling a statement.<br><button class="button button-quiet" data-action="new-ledger">＋ Add bank ledger</button></section>';
  }
  const data = state.booksData?.kind === 'bankRecon' ? state.booksData.value : null;
  if (!data) return '<section class="panel books-empty">Choose a bank ledger and date range, then select Apply dates to view reconciliation.</section>';
  const signedAmount = (amount) => (Number(amount) < 0 ? 'Payment · ' : 'Receipt · ') + inrFromMinor(Math.abs(Number(amount)));
  const candidatesFor = (bankLine) => data.booksOnly.filter((book) => Number(book.amount_minor) === Number(bankLine.amount_minor));
  const bankOnlyRows = data.bankOnly.length
    ? data.bankOnly.map((entry) => {
      const candidates = candidatesFor(entry);
      const options = candidates.length
        ? '<option value="">Choose matching book entry</option>' + candidates.map((book) => '<option value="' + escapeHtml(book.book_line_id) + '">' + escapeHtml(formatDate(book.date) + ' · #' + String(book.number).padStart(4, '0') + ' · ' + (book.narration || book.type) + ' · ' + signedAmount(book.amount_minor)) + '</option>').join('')
        : '<option value="">No book entry with this amount</option>';
      const action = candidates.length
        ? '<div class="bank-recon-action"><select class="bank-recon-select" aria-label="Book entry to match" id="bank-match-' + escapeHtml(entry.statement_line_id) + '">' + options + '</select><button class="row-action" data-action="reconcile-bank-line" data-id="' + escapeHtml(entry.statement_line_id) + '">Reconcile</button></div>'
        : '<span class="status-cancelled">Record the missing book entry</span>';
      return '<tr><td>' + escapeHtml(formatDate(entry.statement_date)) + '</td><td>' + escapeHtml(entry.description || '—') + (entry.reference ? '<small class="table-subline">Ref ' + escapeHtml(entry.reference) + '</small>' : '') + '</td><td>' + escapeHtml(entry.file_name) + '</td><td class="numeric">' + escapeHtml(signedAmount(entry.amount_minor)) + '</td><td>' + action + '</td></tr>';
    }).join('')
    : emptyRow(5, 'No imported bank entries waiting to be matched.');
  const booksOnlyRows = data.booksOnly.length
    ? data.booksOnly.map((entry) => '<tr><td>' + escapeHtml(formatDate(entry.date)) + '</td><td><span class="voucher-number">#' + String(entry.number).padStart(4, '0') + '</span></td><td>' + escapeHtml(entry.type) + '</td><td>' + escapeHtml(entry.narration || '—') + '</td><td class="numeric">' + escapeHtml(signedAmount(entry.amount_minor)) + '</td></tr>').join('')
    : emptyRow(5, 'Every posted bank transaction in this period is matched.');
  const reconciledRows = data.reconciled.length
    ? data.reconciled.map((entry) => '<tr><td>' + escapeHtml(formatDate(entry.statement_date)) + '</td><td>' + escapeHtml(formatDate(entry.voucher_date)) + '</td><td><span class="voucher-number">#' + String(entry.voucher_number).padStart(4, '0') + '</span> ' + escapeHtml(entry.voucher_type) + '</td><td>' + escapeHtml(entry.description || entry.voucher_narration || '—') + '</td><td class="numeric">' + escapeHtml(signedAmount(entry.amount_minor)) + '</td><td><button class="row-action" data-action="unlink-bank-line" data-id="' + escapeHtml(entry.statement_line_id) + '">Unlink</button></td></tr>').join('')
    : emptyRow(6, 'No reconciled bank entries in this period.');
  const totals = data.totals;
  const movementDifference = Number(totals.movementDifferenceMinor);
  return '<div class="books-summary bank-recon-cards"><span>Book opening <strong>' + escapeHtml(inrFromMinor(totals.openingBalanceMinor)) + '</strong></span><span>Book closing <strong>' + escapeHtml(inrFromMinor(totals.closingBookBalanceMinor)) + '</strong></span><span>Book movement <strong>' + escapeHtml(inrFromMinor(totals.bookMovementMinor)) + '</strong></span><span>Statement movement <strong>' + escapeHtml(inrFromMinor(totals.statementMovementMinor)) + '</strong></span><span>Movement difference <strong>' + (movementDifference > 0 ? '+' : '') + escapeHtml(inrFromMinor(movementDifference)) + '</strong></span></div>' +
    '<section class="bank-recon-section"><h3>Available only in bank · ' + data.bankOnly.length + '</h3><section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>STATEMENT DATE</th><th>PARTICULARS / REFERENCE</th><th>IMPORTED FILE</th><th class="numeric">AMOUNT</th><th>BOOK MATCH</th></tr></thead><tbody>' + bankOnlyRows + '</tbody></table></div></section></section>' +
    '<section class="bank-recon-section"><h3>Available only in books · ' + data.booksOnly.length + '</h3><section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>BOOK DATE</th><th>VOUCHER</th><th>TYPE</th><th>PARTICULARS</th><th class="numeric">AMOUNT</th></tr></thead><tbody>' + booksOnlyRows + '</tbody></table></div></section></section>' +
    '<section class="bank-recon-section"><h3>Reconciled · ' + data.reconciled.length + '</h3><section class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>STATEMENT DATE</th><th>BOOK DATE</th><th>VOUCHER</th><th>PARTICULARS</th><th class="numeric">AMOUNT</th><th></th></tr></thead><tbody>' + reconciledRows + '</tbody></table></div></section></section>';
}

async function refreshBooks(from, to) {
  const company = state.workspace?.activeCompany;
  if (!company) return;
  state.booksFrom = from || state.booksFrom || company.books_start_date;
  state.booksTo = to || state.booksTo || localDateToday();
  try {
    let kind = state.booksTab;
    let value;
    if (state.booksTab === 'dayBook') {
      value = await window.ledgerDesk.getDayBook({ from: state.booksFrom, to: state.booksTo });
    } else if (state.booksTab === 'cashBank') {
      const cashBankLedger = state.workspace.ledgers.find((ledger) => ledger.id === state.cashBankLedgerId)
        || state.workspace.ledgers.find((ledger) => ['Cash-in-Hand', 'Bank Accounts'].includes(ledger.group_name));
      state.cashBankLedgerId = cashBankLedger?.id || '';
      value = await window.ledgerDesk.getCashBankBook({ ledgerId: state.cashBankLedgerId, from: state.booksFrom, to: state.booksTo });
    } else if (state.booksTab === 'bankRecon') {
      const bankLedger = state.workspace.ledgers.find((ledger) => ledger.id === state.bankReconLedgerId)
        || state.workspace.ledgers.find((ledger) => ledger.group_name === 'Bank Accounts');
      state.bankReconLedgerId = bankLedger?.id || '';
      if (!bankLedger) { state.booksData = null; render(); return; }
      value = await window.ledgerDesk.getBankReconciliation({ ledgerId: state.bankReconLedgerId, from: state.booksFrom, to: state.booksTo });
    } else {
      state.booksLedgerId = state.booksLedgerId || state.workspace.ledgers[0]?.id || '';
      value = await window.ledgerDesk.getLedgerStatement({ ledgerId: state.booksLedgerId, from: state.booksFrom, to: state.booksTo });
    }
    state.booksData = { kind, value };
    render();
  } catch (error) { state.booksData = null; render(); notify(error.message); }
}

async function refreshGstSummary() {
  try {
    state.gstSummary = await window.ledgerDesk.getGstSummary();
    if (state.view === 'reports' && state.report === 'gstSummary') render();
  } catch (error) { state.gstSummary = null; notify(error.message); }
}

async function refreshGroupSummary() {
  try {
    state.groupSummaryData = await window.ledgerDesk.getGroupSummary();
    if (state.view === 'reports' && state.report === 'groupSummary') render();
  } catch (error) { state.groupSummaryData = null; notify(error.message); }
}

async function refreshMonthlySummary(ledgerId = state.monthlyLedgerId) {
  state.monthlyLedgerId = ledgerId || '';
  try {
    state.monthlySummaryData = await window.ledgerDesk.getMonthlySummary({ ledgerId: state.monthlyLedgerId });
    if (state.view === 'reports' && state.report === 'monthlySummary') render();
  } catch (error) { state.monthlySummaryData = null; notify(error.message); }
}

function evaluateCalcExpression(expr) {
  const tokens = String(expr || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens || tokens.join('') !== String(expr || '').replace(/[\s,]/g, '')) {
    throw new Error('Use numbers and +, -, *, /, ( ) only.');
  }
  let pos = 0;
  function parseExpr() {
    let val = parseTerm();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }
  function parseTerm() {
    let val = parseFactor();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const rhs = parseFactor();
      if (op === '/' && rhs === 0) throw new Error('Cannot divide by zero.');
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  }
  function parseFactor() {
    if (tokens[pos] === '-') { pos++; return -parseFactor(); }
    if (tokens[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos++] !== ')') throw new Error('Unclosed parenthesis.');
      return val;
    }
    const num = Number(tokens[pos++]);
    if (Number.isNaN(num)) throw new Error('Invalid expression.');
    return num;
  }
  const result = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(result)) throw new Error('Invalid expression.');
  return result;
}

function toggleCalculator() {
  const pane = $('#calculator-pane');
  if (!pane) return;
  pane.hidden = !pane.hidden;
  if (!pane.hidden) $('#calc-input')?.focus();
}

async function refreshBudgetReport() {
  try {
    state.budgetData = await window.ledgerDesk.getBudgetReport();
    if ((state.view === 'reports' && state.report === 'budgetReport') || state.view === 'budgets') render();
  } catch (error) { state.budgetData = null; notify(error.message); }
}

async function refreshCostCentreReport(from, to) {
  const company = state.workspace?.activeCompany;
  if (!company) return;
  const f = from || state.booksFrom || company.books_start_date;
  const t = to || state.booksTo || state.currentDate || localDateToday();
  try {
    state.costCentreData = await window.ledgerDesk.getCostCentreReport({ from: f, to: t });
    if (state.view === 'reports' && state.report === 'costCentreReport') render();
  } catch (error) { state.costCentreData = null; notify(error.message); }
}

async function refreshComparativeTrial(fromA, toA, fromB, toB) {
  state.compFromA = fromA; state.compToA = toA; state.compFromB = fromB; state.compToB = toB;
  try {
    state.compTrialData = await window.ledgerDesk.getComparativeTrialBalance({ fromA, toA, fromB, toB });
    render();
  } catch (error) { state.compTrialData = null; notify(error.message); }
}

async function refreshComparativePL(fromA, toA, fromB, toB) {
  state.compFromA = fromA; state.compToA = toA; state.compFromB = fromB; state.compToB = toB;
  try {
    state.compPlData = await window.ledgerDesk.getComparativeProfitAndLoss({ fromA, toA, fromB, toB });
    render();
  } catch (error) { state.compPlData = null; notify(error.message); }
}

function openCostCentreDialog(centre = null) {
  const form = $('#cost-centre-form');
  form.reset();
  form.elements.id.value = centre?.id || '';
  form.elements.name.value = centre?.name || '';
  const options = '<option value="">Primary (Top level)</option>' + (state.workspace.costCentres || [])
    .filter((c) => c.id !== centre?.id)
    .map((c) => '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.name) + '</option>').join('');
  form.elements.parentId.innerHTML = options;
  form.elements.parentId.value = centre?.parent_id || '';
  $('#cost-centre-title').textContent = centre ? 'Edit cost centre' : 'Add cost centre';
  $('#cost-centre-dialog').showModal();
}

function openBudgetDialog() {
  const form = $('#budget-form');
  form.reset();
  const company = state.workspace.activeCompany;
  form.elements.ledgerId.innerHTML = '<option value="">Choose ledger</option>' + state.workspace.ledgers
    .map((l) => '<option value="' + escapeHtml(l.id) + '">' + escapeHtml(l.name) + '</option>').join('');
  form.elements.costCentreId.innerHTML = '<option value="">All cost centres</option>' + (state.workspace.costCentres || [])
    .map((c) => '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.name) + '</option>').join('');
  form.elements.periodFrom.value = company.books_start_date;
  form.elements.periodTo.value = state.currentDate || localDateToday();
  $('#budget-dialog').showModal();
}

function openCurrencyDialog() {
  const form = $('#currency-form');
  form.reset();
  $('#currency-dialog').showModal();
}

function openStockGroupDialog(group = null) {
  const form = $('#stock-group-form');
  form.reset();
  form.elements.id.value = group?.id || '';
  form.elements.name.value = group?.name || '';
  form.elements.parentId.innerHTML = '<option value="">Primary (Top level)</option>' + (state.workspace.stockGroups || [])
    .filter((g) => g.id !== group?.id)
    .map((g) => '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.name) + '</option>').join('');
  form.elements.parentId.value = group?.parent_id || '';
  $('#stock-group-title').textContent = group ? 'Edit stock group' : 'Add stock group';
  $('#stock-group-dialog').showModal();
}

function openRecurringDialog() {
  const form = $('#recurring-form');
  form.reset();
  form.elements.nextDueDate.value = state.currentDate || localDateToday();
  $('#recurring-lines').innerHTML = '';
  addVoucherLine(null, $('#recurring-lines'));
  addVoucherLine(null, $('#recurring-lines'));
  $('#recurring-dialog').showModal();
}

function openNumberingDialog(voucherType) {
  const series = (state.workspace.voucherNumbering || []).find((s) => s.voucher_type === voucherType);
  if (!series) return;
  const form = $('#numbering-form');
  form.reset();
  form.elements.voucherType.value = series.voucher_type;
  form.elements.prefix.value = series.prefix;
  form.elements.nextNumber.value = series.next_number;
  $('#numbering-title').textContent = 'Numbering: ' + series.voucher_type;
  $('#numbering-dialog').showModal();
}

async function refreshCashFlow(from, to) {
  const company = state.workspace?.activeCompany;
  if (!company) return;
  state.cashFlowFrom = from || state.cashFlowFrom || company.books_start_date;
  state.cashFlowTo = to || state.cashFlowTo || state.currentDate || localDateToday();
  state.cashFlowData = null;
  if (state.view === 'reports' && state.report === 'cashFlow') render();
  try {
    state.cashFlowData = await window.ledgerDesk.getCashFlowReport({ from: state.cashFlowFrom, to: state.cashFlowTo });
    if (state.view === 'reports' && state.report === 'cashFlow') render();
  } catch (error) {
    state.cashFlowData = null;
    if (state.view === 'reports' && state.report === 'cashFlow') render();
    notify(error.message);
  }
}

function render() {
  if (!state.authSession) {
    renderAuthGate();
    return;
  }
  const gate = $('#auth-gate');
  if (gate) gate.hidden = true;
  const workspace = state.workspace;
  const picker = $('#company-picker');
  const headingElement = $('#company-heading');
  if (picker) {
    picker.innerHTML = (workspace.companies || []).map((company) => '<option value=\"' + escapeHtml(company.id) + '\"' + (workspace.activeCompany?.id === company.id ? ' selected' : '') + '>' + escapeHtml(company.name) + '</option>').join('');
    picker.disabled = !workspace.companies.length;
  }
  if (headingElement) {
    headingElement.textContent = workspace.activeCompany ? workspace.activeCompany.name : 'No company selected';
  }
  $('#company-state').innerHTML = gstStateOptions($('#company-state').value || workspace.activeCompany?.state_code || '');
  $$('.gst-state-select').forEach((select) => {
    const selected = select.value || workspace.activeCompany?.state_code || '';
    select.innerHTML = gstStateOptions(selected);
  });
  const views = {
    overview: dashboard, createMaster: createMasterMenu, alterMaster: alterMasterMenu,
    moreReports: displayMoreReportsMenu, bankingMenu: bankingMenu, voucherEntry: voucherEntryPage,
    invoiceEntry: invoiceEntryPage, features: featuresPage, syncCenter: syncCenterPage,
    vouchers: vouchersPage, orders: ordersPage, fulfillments: fulfillmentDocumentsPage,
    ledgers: ledgersPage, masters: mastersPage, books: booksPage, reports: reportsPage,
    costCentres: costCentresPage, budgets: budgetsPage, currencies: currenciesPage,
    stockGroups: stockGroupsPage, recurring: recurringVouchersPage, numbering: voucherNumberingPage,
    voucherSearch: voucherSearchPage, themes: themesStudioPage, finalAccounts: finalAccountsPage
  };
  $('#view').innerHTML = views[state.view]();
  if (state.view === 'voucherEntry') {
    $$('select[data-selected]', $('#view')).forEach((sel) => { sel.value = sel.dataset.selected || ''; });
    updateScreenVoucherTotals();
  }
  if (state.view === 'invoiceEntry') {
    $$('select[data-selected]', $('#view')).forEach((sel) => { sel.value = sel.dataset.selected || ''; });
    updateScreenInvoiceTotals();
  }
  const firstMenuItem = $('.tally-menu-item', $('#view'));
  if (firstMenuItem && !$('.tally-menu-item.selected', $('#view'))) {
    firstMenuItem.classList.add('selected');
  }
  $('#right-button-bar').innerHTML = shortcutBar();
  const pathNames = {
    overview: 'Gateway of LedgerDesk', createMaster: 'Gateway of LedgerDesk > Master Creation',
    alterMaster: 'Gateway of LedgerDesk > Master Alteration', moreReports: 'Gateway of LedgerDesk > Display More Reports',
    bankingMenu: 'Gateway of LedgerDesk > Banking', voucherEntry: 'Accounting Voucher Creation',
    invoiceEntry: 'Tax Invoice Entry', features: 'Company Features (F11)', syncCenter: 'Mobile Sync & Step-by-Step Guide',
    vouchers: 'Gateway > Voucher Register', orders: 'Gateway > Orders',
    fulfillments: 'Gateway > Delivery & Receipt Notes', ledgers: 'Gateway > Chart of Accounts',
    masters: 'Gateway > Masters', books: 'Gateway > Display > Account Books', reports: 'Gateway > Display > Reports',
    costCentres: 'Gateway > Cost Centres', budgets: 'Gateway > Budgets', currencies: 'Gateway > Currencies',
    stockGroups: 'Gateway > Stock Groups', recurring: 'Gateway > Recurring Vouchers',
    numbering: 'Gateway > Voucher Numbering', voucherSearch: 'Gateway > Voucher Search',
    themes: 'Settings > Theme Studio', finalAccounts: 'Gateway > Final Accounts'
  };
  const labelText = pathNames[state.view] || 'Gateway of LedgerDesk';
  $('#status-path').textContent = labelText;
  if ($('#screen-title')) $('#screen-title').textContent = labelText;
  if ($('#screen-company-label')) {
    const compName = workspace.activeCompany ? workspace.activeCompany.name : 'No Company Selected';
    const userLabel = state.authSession?.email || state.authSession?.displayName || '';
    $('#screen-company-label').innerHTML = escapeHtml(compName) +
      (userLabel ? '<span class="auth-user-pill"><span>' + escapeHtml(userLabel) + '</span><button type="button" class="auth-signout-btn" data-action="auth-sign-out">Sign Out</button></span>' : '');
  }
  const newVoucherTop = $('#new-voucher-top');
  if (newVoucherTop) newVoucherTop.disabled = !workspace.activeCompany;
}

function shortcutBar() {
  const entries = [
    ['F2', 'Date', 'date'], ['Alt+F2', 'Period', 'period'],
    ['F3', 'Company', 'company'], ['F4', 'Contra', 'voucher:Contra'],
    ['F5', 'Payment', 'voucher:Payment'], ['F6', 'Receipt', 'voucher:Receipt'],
    ['F7', 'Journal', 'voucher:Journal'], ['F8', 'Sales', 'invoice:Sales'],
    ['F9', 'Purchase', 'invoice:Purchase'], ['F10', 'Other Vch', 'voucher:Journal'],
    ['Alt+F7', 'Stock Jrn', 'stock-journal'], ['Alt+F4', 'Cost Ctr', 'cost-centres'],
    ['Alt+F5', 'Budgets', 'budgets'], ['F11', 'Features', 'features'], ['F12', 'Configure', 'configure']
  ];
  return entries.map(([key, label, action]) => '<button class=\"shortcut-button\" data-action=\"run-shortcut\" data-shortcut=\"' + escapeHtml(action) + '\"><kbd>' + escapeHtml(key) + '</kbd><span>' + escapeHtml(label) + '</span></button>').join('');
}

function minorToInput(value) {
  return (Number(value || 0) / 100).toFixed(2);
}

function openDialog(id) {
  const dialog = $('#' + id);
  if (id === 'company-dialog') {
    const form = $('#company-form');
    form.reset();
    form.elements.booksStartDate.value = defaultBooksStartDate(form.elements.fiscalStartMonth.value);
    form.elements.stateCode.value = '';
  }
  if (id === 'voucher-dialog') {
    const form = $('#voucher-form');
    form.reset();
    $$('input, select', form).forEach((control) => { control.disabled = false; });
    form.elements.id.value = '';
    form.elements.date.value = state.currentDate || localDateToday();
    $('#voucher-lines').innerHTML = '';
    $('#voucher-history').hidden = true;
    $('#voucher-history').innerHTML = '';
    $('#voucher-form .modal-head h2').textContent = 'New voucher';
    $('#voucher-form button[type=\"submit\"]').textContent = 'Save voucher';
    $('#voucher-form button[type=\"submit\"]').hidden = false;
    $('#add-voucher-line').hidden = false;
    addVoucherLine();
    addVoucherLine();
    updateVoucherDifference();
  }
  if (dialog && !dialog.open) dialog.showModal();
}

function openLedgerDialog(ledger = null) {
  const form = $('#ledger-form');
  form.reset();
  form.elements.id.value = ledger?.id || '';
  form.elements.name.value = ledger?.name || '';
  form.elements.groupName.value = ledger?.group_name || 'Current Assets';
  const debit = Number(ledger?.opening_debit_minor || 0);
  const credit = Number(ledger?.opening_credit_minor || 0);
  form.elements.openingAmount.value = debit || credit ? minorToInput(debit || credit) : '';
  form.elements.openingSide.value = credit ? 'credit' : 'debit';
  $('#ledger-form .modal-head h2').textContent = ledger ? 'Edit ledger' : 'Add a ledger';
  $('#ledger-save').textContent = ledger ? 'Save ledger' : 'Add ledger';
  $('#ledger-dialog').showModal();
}

function updateScreenVoucherTotals() {
  const container = $('#screen-vch-lines');
  if (!container) return;
  const debit = $$('[name="debit"]', container).reduce((sum, input) => sum + Math.round(Number(input.value || 0) * 100), 0);
  const credit = $$('[name="credit"]', container).reduce((sum, input) => sum + Math.round(Number(input.value || 0) * 100), 0);
  const diff = debit - credit;
  if ($('#screen-vch-debit')) $('#screen-vch-debit').textContent = 'Dr ' + inrFromMinor(debit);
  if ($('#screen-vch-credit')) $('#screen-vch-credit').textContent = 'Cr ' + inrFromMinor(credit);
  if ($('#screen-vch-diff')) {
    $('#screen-vch-diff').textContent = 'Difference: ' + inrFromMinor(Math.abs(diff)) + (diff === 0 ? ' · Balanced' : diff > 0 ? ' · Dr exceeds Cr' : ' · Cr exceeds Dr');
  }
}

function fillVoucherDialog(voucher) {
  state.voucherDraft = {
    id: voucher.id,
    voucher_code: voucher.voucher_code,
    type: voucher.type,
    date: voucher.date,
    narration: voucher.narration || '',
    status: voucher.status,
    lines: voucher.lines || []
  };
  state.view = 'voucherEntry';
  render();
}

async function openVoucher(voucherId) {
  try {
    const voucher = await window.ledgerDesk.getVoucher(voucherId);
    if (voucher.party_id) fillTaxInvoiceDialog(voucher);
    else if (voucher.type === 'Stock Journal') openStockJournalDialog(voucher);
    else fillVoucherDialog(voucher);
  } catch (error) { notify(error.message); }
}

function openPartyDialog(party = null) {
  const form = $('#party-form');
  form.reset();
  form.elements.id.value = party?.id || '';
  form.elements.name.value = party?.name || '';
  form.elements.role.value = party?.role || 'Customer';
  form.elements.registrationType.value = party?.registration_type || 'Unregistered';
  form.elements.stateCode.value = party?.state_code || state.workspace.activeCompany?.state_code || '';
  form.elements.gstin.value = party?.gstin || '';
  form.elements.address.value = party?.address || '';
  form.elements.creditDays.value = Number(party?.credit_days ?? 30);
  $('#party-form .modal-head h2').textContent = party ? 'Edit party' : 'Add a party';
  $('#party-save').textContent = party ? 'Save party' : 'Add party';
  $('#party-dialog').showModal();
}

function stockLineRate(itemId) {
  const item = state.workspace.items.find((entry) => entry.id === itemId);
  const stock = (state.workspace.stockSummary || []).find((entry) => entry.id === itemId);
  return Number(stock?.average_unit_cost_minor || 0) || Number(item?.unit_rate_minor || 0);
}

function updateStockJournalLineAmount(line) {
  const quantity = Number(line.querySelector('[name="quantity"]').value || 0);
  const rate = Number(line.querySelector('[name="unitRate"]').value || 0);
  const amountMinor = Math.round(quantity * rate * 100);
  line.querySelector('.stock-line-amount').textContent = inrFromMinor(Number.isSafeInteger(amountMinor) ? amountMinor : 0);
}

function addStockJournalLine(lineData = null) {
  const goods = state.workspace.items.filter((item) => item.kind === 'Goods');
  const selectedId = lineData?.item_id || lineData?.itemId || goods[0]?.id || '';
  const line = document.createElement('div');
  line.className = 'stock-journal-line';
  const itemOptions = goods.length
    ? goods.map((item) => '<option value="' + escapeHtml(item.id) + '"' + (item.id === selectedId ? ' selected' : '') + '>' + escapeHtml(item.name) + '</option>').join('')
    : '<option value="">Add a goods item first</option>';
  const unitRate = lineData ? Number(lineData.unit_rate_minor) : stockLineRate(selectedId);
  line.innerHTML = '<label class="field"><span>Item</span><select name="itemId" required>' + itemOptions + '</select></label>' +
    '<label class="field"><span>Direction</span><select name="direction"><option' + ((lineData?.direction || 'Increase') === 'Increase' ? ' selected' : '') + '>Increase</option><option' + (lineData?.direction === 'Decrease' ? ' selected' : '') + '>Decrease</option></select></label>' +
    '<label class="field"><span>Quantity</span><input name="quantity" type="number" min="0.001" step="0.001" value="' + (lineData ? (Number(lineData.quantity_milli) / 1000).toFixed(3) : '') + '" required></label>' +
    '<label class="field"><span>Rate (₹)</span><input name="unitRate" type="number" min="0" step="0.01" value="' + minorToInput(unitRate) + '" required></label>' +
    '<label class="field"><span>Value</span><output class="stock-line-amount">₹0.00</output></label>' +
    '<button type="button" class="remove-line" aria-label="Remove item line">×</button>';
  line.addEventListener('input', (event) => {
    updateStockJournalLineAmount(line);
  });
  line.querySelector('[name="itemId"]').addEventListener('change', (event) => {
    line.querySelector('[name="unitRate"]').value = minorToInput(stockLineRate(event.target.value));
    updateStockJournalLineAmount(line);
  });
  line.querySelector('.remove-line').addEventListener('click', () => {
    if ($$('.stock-journal-line', $('#stock-journal-lines')).length <= 1) return notify('A Stock Journal needs at least one item line.');
    line.remove();
  });
  $('#stock-journal-lines').append(line);
  updateStockJournalLineAmount(line);
}

function openStockJournalDialog(voucher = null) {
  if (!state.workspace?.activeCompany) return notify('Create or select a company first.');
  if (!state.workspace.items.some((item) => item.kind === 'Goods')) {
    return notify('Add a goods item before creating a Stock Journal.');
  }
  const form = $('#stock-journal-form');
  form.reset();
  form.elements.id.value = voucher?.id || '';
  form.elements.date.value = voucher?.date || state.currentDate || localDateToday();
  form.elements.narration.value = voucher?.narration || '';
  $('#stock-journal-lines').innerHTML = '';
  if (voucher?.stockLines?.length) voucher.stockLines.forEach((line) => addStockJournalLine(line));
  else addStockJournalLine();
  const readOnly = voucher?.status === 'Cancelled';
  $('#stock-journal-title').textContent = (voucher ? (readOnly ? 'View ' : 'Edit ') : 'New ') + 'Stock Journal' + (voucher ? ' #' + String(voucher.number).padStart(4, '0') : '');
  $('#stock-journal-save').textContent = readOnly ? 'View only' : voucher ? 'Save changes' : 'Save Stock Journal';
  $('#stock-journal-save').hidden = readOnly;
  $('#add-stock-journal-line').hidden = readOnly;
  $$('#stock-journal-form input, #stock-journal-form select, #stock-journal-form textarea').forEach((control) => { control.disabled = readOnly; });
  $$('.remove-line', $('#stock-journal-lines')).forEach((button) => { button.hidden = readOnly; });
  const history = $('#stock-journal-history');
  history.innerHTML = voucher?.events?.length
    ? '<strong>Voucher history</strong><ul>' + voucher.events.map((event) => '<li>' + escapeHtml(event.event_type) + ' · ' + escapeHtml(new Date(event.occurred_at).toLocaleString()) + '</li>').join('') + '</ul>'
    : '';
  history.hidden = !voucher?.events?.length;
  $('#stock-journal-dialog').showModal();
}

function openItemDialog(item = null) {
  const form = $('#item-form');
  form.reset();
  form.elements.id.value = item?.id || '';
  form.elements.name.value = item?.name || '';
  form.elements.kind.value = item?.kind || 'Goods';
  form.elements.hsnSac.value = item?.hsn_sac || '';
  form.elements.unit.value = item?.unit || 'Nos';
  form.elements.gstRate.value = item ? (Number(item.gst_rate_bp) / 100).toFixed(2) : '18.00';
  form.elements.unitRate.value = item ? minorToInput(item.unit_rate_minor) : '';
  form.elements.openingQuantity.value = item ? (Number(item.opening_quantity_milli || 0) / 1000).toFixed(3) : '0.000';
  form.elements.openingValue.value = item ? minorToInput(item.opening_value_minor || 0) : '0.00';
  form.elements.reorderQuantity.value = item ? (Number(item.reorder_quantity_milli || 0) / 1000).toFixed(3) : '0.000';
  form.elements.stockGroupId.innerHTML = '<option value="">Primary (No group)</option>' + (state.workspace.stockGroups || []).map((g) => '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.name) + '</option>').join('');
  form.elements.stockGroupId.value = item?.stock_group_id || '';
  const setStockFields = () => {
    const showStock = form.elements.kind.value === 'Goods';
    $$('.stock-field', form).forEach((field) => {
      field.hidden = !showStock;
      field.querySelector('input').disabled = !showStock;
    });
    $('.stock-note', form).hidden = !showStock;
  };
  form.elements.kind.onchange = setStockFields;
  setStockFields();
  $('#item-form .modal-head h2').textContent = item ? 'Edit item or service' : 'Add an item or service';
  $('#item-save').textContent = item ? 'Save item' : 'Add item';
  $('#item-dialog').showModal();
}

function openSalesOrder(type) {
  if (!['Sales', 'Purchase'].includes(type)) return;
  if (!state.workspace.activeCompany) return notify('Create or select a company first.');
  const form = $('#sales-order-form');
  form.reset();
  form.elements.type.value = type;
  form.elements.date.value = state.currentDate || localDateToday();
  form.elements.dueDate.value = localDateAfterDays(form.elements.date.value, 30);
  const allowedRoles = type === 'Sales' ? ['Customer', 'Both'] : ['Supplier', 'Both'];
  form.elements.partyId.innerHTML = '<option value=\"\">Choose party</option>' + state.workspace.parties
    .filter((party) => allowedRoles.includes(party.role))
    .map((party) => '<option value=\"' + escapeHtml(party.id) + '\">' + escapeHtml(party.name) + '</option>').join('');
  $('#sales-order-title').textContent = 'New ' + (type === 'Sales' ? 'sales' : 'purchase') + ' order';
  $('#sales-order-due-label').textContent = type === 'Sales' ? 'Delivery due date' : 'Receipt due date';
  $('#sales-order-lines').innerHTML = '';
  addSalesOrderLine();
  $('#sales-order-dialog').showModal();
}

function addSalesOrderLine(lineData = null) {
  const row = document.createElement('div');
  row.className = 'order-line';
  const choices = '<option value=\"\">Choose item or service</option>' + state.workspace.items.map((item) =>
    '<option value=\"' + escapeHtml(item.id) + '\">' + escapeHtml(item.name + ' · ' + item.unit) + '</option>'
  ).join('');
  row.innerHTML = '<select name=\"itemId\" aria-label=\"Item or service\" required>' + choices + '</select>' +
    '<input name=\"quantity\" type=\"number\" min=\"0.001\" step=\"0.001\" value=\"1.000\" inputmode=\"decimal\" aria-label=\"Quantity\" required>' +
    '<input name=\"unitRate\" type=\"number\" min=\"0.01\" step=\"0.01\" inputmode=\"decimal\" placeholder=\"0.00\" aria-label=\"Unit rate in rupees\" required>' +
    '<button type=\"button\" class=\"remove-line\" aria-label=\"Remove order line\">×</button>';
  if (lineData) {
    row.querySelector('[name=\"itemId\"]').value = lineData.item_id;
    row.querySelector('[name=\"quantity\"]').value = (Number(lineData.quantity_milli) / 1000).toFixed(3);
    row.querySelector('[name=\"unitRate\"]').value = minorToInput(lineData.unit_rate_minor);
  }
  $('#sales-order-lines').append(row);
  row.querySelector('[name=\"itemId\"]').addEventListener('change', (event) => {
    const item = state.workspace.items.find((candidate) => candidate.id === event.target.value);
    if (item) row.querySelector('[name=\"unitRate\"]').value = minorToInput(item.unit_rate_minor);
  });
  row.querySelector('.remove-line').addEventListener('click', () => {
    if ($$('.order-line', $('#sales-order-lines')).length <= 1) return notify('An order needs at least one line.');
    row.remove();
  });
}

async function saveSalesOrder(event) {
  const form = event.target;
  const input = {
    type: form.elements.type.value, date: form.elements.date.value, dueDate: form.elements.dueDate.value,
    partyId: form.elements.partyId.value, narration: form.elements.narration.value,
    lines: $$('.order-line', $('#sales-order-lines')).map((row) => ({
      itemId: row.querySelector('[name=\"itemId\"]').value,
      quantity: row.querySelector('[name=\"quantity\"]').value,
      unitRate: row.querySelector('[name=\"unitRate\"]').value
    }))
  };
  try {
    state.workspace = await window.ledgerDesk.createSalesOrder(input);
    $('#sales-order-dialog').close();
    state.view = 'orders';
    render();
    notify(input.type === 'Sales' ? 'Sales order saved. No ledger entries were posted.' : 'Purchase order saved. No ledger entries were posted.');
  } catch (error) { notify(error.message); }
}

function openFulfillmentDocument(kind, order = null) {
  if (!['Delivery Note', 'Receipt Note'].includes(kind)) return;
  if (!state.workspace.activeCompany) return notify('Create or select a company first.');
  const form = $('#fulfillment-form');
  form.reset();
  form.elements.kind.value = kind;
  form.elements.date.value = state.currentDate || localDateToday();
  $('#fulfillment-title').textContent = 'New ' + kind;
  $('#fulfillment-subtitle').textContent = kind === 'Delivery Note'
    ? 'Record goods dispatched to a customer. This document moves stock but does not post to ledgers.'
    : 'Record goods received from a supplier. This document moves stock but does not post to ledgers.';
  const type = kind === 'Delivery Note' ? 'Sales' : 'Purchase';
  const allowedRoles = type === 'Sales' ? ['Customer', 'Both'] : ['Supplier', 'Both'];
  form.elements.partyId.innerHTML = '<option value=\"\">Choose party</option>' + state.workspace.parties
    .filter((party) => allowedRoles.includes(party.role))
    .map((party) => '<option value=\"' + escapeHtml(party.id) + '\">' + escapeHtml(party.name) + '</option>').join('');
  const availableOrders = (state.workspace.orders || []).filter((entry) => entry.type === type && entry.status === 'Open'
    && entry.lines.some((line) => Number(line.remaining_document_quantity_milli) > 0));
  form.elements.orderId.innerHTML = '<option value=\"\">Not linked to an order</option>' + availableOrders.map((entry) => {
    const code = (type === 'Sales' ? 'SO-' : 'PO-') + String(entry.number).padStart(4, '0');
    return '<option value=\"' + escapeHtml(entry.id) + '\">' + escapeHtml(code + ' · ' + entry.party_name) + '</option>';
  }).join('');
  const setOrder = (selectedOrder) => {
    $('#fulfillment-lines').innerHTML = '';
    if (!selectedOrder) {
      form.elements.partyId.disabled = false;
      form.elements.trackingNumber.value = '';
      addFulfillmentLine();
      return;
    }
    form.elements.partyId.value = selectedOrder.party_id;
    form.elements.partyId.disabled = true;
    form.elements.trackingNumber.value = selectedOrder.lines.map((line) => line.invoice_tracking_number).find(Boolean)
      || (type === 'Sales' ? 'SO-' : 'PO-') + String(selectedOrder.number).padStart(4, '0');
    const remainingLines = selectedOrder.lines.filter((line) => Number(line.remaining_document_quantity_milli) > 0);
    if (remainingLines.length) remainingLines.forEach((line) => addFulfillmentLine({
      item_id: line.item_id, order_line_id: line.id,
      quantity_milli: line.remaining_document_quantity_milli, unit_rate_minor: line.unit_rate_minor
    }));
    else addFulfillmentLine();
  };
  form.elements.orderId.onchange = () => {
    const selectedOrder = availableOrders.find((entry) => entry.id === form.elements.orderId.value);
    setOrder(selectedOrder || null);
  };
  $('#fulfillment-lines').innerHTML = '';
  form.elements.partyId.disabled = false;
  form.elements.orderId.value = order?.id || '';
  if (order) setOrder(order);
  else addFulfillmentLine();
  $('#fulfillment-dialog').showModal();
}

function addFulfillmentLine(lineData = null) {
  const row = document.createElement('div');
  row.className = 'fulfillment-line';
  const goods = state.workspace.items.filter((item) => item.kind === 'Goods');
  const choices = '<option value=\"\">Choose goods item</option>' + goods.map((item) =>
    '<option value=\"' + escapeHtml(item.id) + '\">' + escapeHtml(item.name + ' · ' + item.unit) + '</option>'
  ).join('');
  row.innerHTML = '<input name=\"orderLineId\" type=\"hidden\"><select name=\"itemId\" aria-label=\"Goods item\" required>' + choices + '</select>' +
    '<input name=\"quantity\" type=\"number\" min=\"0.001\" step=\"0.001\" value=\"1.000\" inputmode=\"decimal\" aria-label=\"Quantity\" required>' +
    '<input name=\"unitRate\" type=\"number\" min=\"0.01\" step=\"0.01\" inputmode=\"decimal\" placeholder=\"0.00\" aria-label=\"Unit rate in rupees\" required>' +
    '<button type=\"button\" class=\"remove-line\" aria-label=\"Remove document line\">×</button>';
  if (lineData) {
    row.querySelector('[name=\"orderLineId\"]').value = lineData.order_line_id || '';
    row.querySelector('[name=\"itemId\"]').value = lineData.item_id;
    row.querySelector('[name=\"quantity\"]').value = (Number(lineData.quantity_milli) / 1000).toFixed(3);
    row.querySelector('[name=\"unitRate\"]').value = minorToInput(lineData.unit_rate_minor);
    row.querySelector('[name=\"unitRate\"]').disabled = Boolean(lineData.order_line_id);
  }
  $('#fulfillment-lines').append(row);
  row.querySelector('[name=\"itemId\"]').addEventListener('change', (event) => {
    row.querySelector('[name=\"orderLineId\"]').value = '';
    row.querySelector('[name=\"unitRate\"]').disabled = false;
    const item = goods.find((candidate) => candidate.id === event.target.value);
    if (item) row.querySelector('[name=\"unitRate\"]').value = minorToInput(item.unit_rate_minor);
  });
  row.querySelector('.remove-line').addEventListener('click', () => {
    if ($$('.fulfillment-line', $('#fulfillment-lines')).length <= 1) return notify('A document needs at least one goods line.');
    row.remove();
  });
}

async function saveFulfillmentDocument(event) {
  const form = event.target;
  const input = {
    kind: form.elements.kind.value, date: form.elements.date.value,
    partyId: form.elements.partyId.value, orderId: form.elements.orderId.value,
    trackingNumber: form.elements.trackingNumber.value, narration: form.elements.narration.value,
    lines: $$('.fulfillment-line', $('#fulfillment-lines')).map((row) => ({
      itemId: row.querySelector('[name=\"itemId\"]').value,
      orderLineId: row.querySelector('[name=\"orderLineId\"]').value,
      quantity: row.querySelector('[name=\"quantity\"]').value,
      unitRate: row.querySelector('[name=\"unitRate\"]').value
    }))
  };
  try {
    state.workspace = await window.ledgerDesk.createFulfillmentDocument(input);
    $('#fulfillment-dialog').close();
    state.view = 'fulfillments';
    render();
    notify(input.kind + ' saved. Stock quantities were updated with no ledger posting.');
  } catch (error) { notify(error.message); }
}

function openTaxInvoice(type, voucher = null, order = null) {
  if (!['Sales', 'Purchase'].includes(type)) return;
  if (!state.workspace?.activeCompany) return notify('Create or select a company first.');
  const requestedDate = voucher?.date || state.currentDate || localDateToday();
  const date = order && requestedDate < order.date ? order.date : requestedDate;
  const partyId = voucher?.party_id || order?.party_id || '';
  const initialParty = (state.workspace.parties || []).find((entry) => entry.id === partyId);
  const placeOfSupplyCode = voucher?.place_of_supply_code || initialParty?.state_code || state.workspace.activeCompany?.state_code || '';
  const dueDate = voucher?.due_date || localDateAfterDays(date, Number(initialParty?.credit_days ?? 30));
  const savedLines = voucher?.invoiceLines || (order ? order.lines.filter((line) => Number(line.remaining_quantity_milli) > 0).map((line) => {
    const linkedDocument = (state.workspace.fulfillmentDocuments || []).find((document) => document.status === 'Posted'
      && document.lines.some((documentLine) => documentLine.order_line_id === line.id));
    return {
      item_id: line.item_id, order_line_id: line.id, quantity_milli: line.remaining_quantity_milli,
      unit_rate_minor: line.unit_rate_minor, discount_minor: 0,
      tracking_number: linkedDocument?.tracking_number || line.invoice_tracking_number || ''
    };
  }) : []);
  state.taxInvoiceVoucher = voucher;
  state.invoiceDraft = {
    id: voucher?.id || '',
    voucher_code: voucher?.voucher_code || '',
    type,
    date,
    dueDate,
    partyId,
    lockParty: Boolean(order),
    placeOfSupplyCode,
    narration: voucher?.narration || '',
    status: voucher?.status || 'Posted',
    lines: savedLines.length ? savedLines : [{}]
  };
  state.view = 'invoiceEntry';
  render();
}

function fillTaxInvoiceDialog(voucher) {
  openTaxInvoice(voucher.type, voucher);
}

function addTaxInvoiceLine(lineData = null) {
  const row = document.createElement('div');
  row.className = 'invoice-line';
  const choices = '<option value=\"\">Choose item or service</option>' + state.workspace.items.map((item) =>
    '<option value=\"' + escapeHtml(item.id) + '\">' + escapeHtml(item.name + ' · HSN/SAC ' + (item.hsn_sac || 'required')) + '</option>'
  ).join('');
  row.innerHTML = '<input name=\"orderLineId\" type=\"hidden\"><select name=\"itemId\" aria-label=\"Item or service\" required>' + choices + '</select>' +
    '<input name=\"quantity\" type=\"number\" min=\"0.001\" step=\"0.001\" value=\"1.000\" inputmode=\"decimal\" aria-label=\"Quantity\" required>' +
    '<input name=\"unitRate\" type=\"number\" min=\"0.01\" step=\"0.01\" inputmode=\"decimal\" placeholder=\"0.00\" aria-label=\"Unit rate in rupees\" required>' +
    '<input name=\"discount\" type=\"number\" min=\"0\" step=\"0.01\" value=\"0.00\" inputmode=\"decimal\" aria-label=\"Line discount in rupees\">' +
    '<input name=\"trackingNumber\" type=\"text\" maxlength=\"100\" aria-label=\"Tracking number\" placeholder=\"Optional\">' +
    '<button type=\"button\" class=\"remove-line\" aria-label=\"Remove invoice line\">×</button>';
  if (lineData) {
    row.querySelector('[name=\"orderLineId\"]').value = lineData.order_line_id || '';
    row.querySelector('[name=\"itemId\"]').value = lineData.item_id;
    row.querySelector('[name=\"quantity\"]').value = (Number(lineData.quantity_milli) / 1000).toFixed(3);
    row.querySelector('[name=\"unitRate\"]').value = minorToInput(lineData.unit_rate_minor);
    row.querySelector('[name=\"discount\"]').value = minorToInput(lineData.discount_minor);
    row.querySelector('[name=\"trackingNumber\"]').value = lineData.tracking_number || '';
    row.querySelector('[name=\"unitRate\"]').disabled = Boolean(lineData.order_line_id);
  }
  $('#tax-invoice-lines').append(row);
  row.querySelector('[name=\"itemId\"]').addEventListener('change', (event) => {
    row.querySelector('[name=\"orderLineId\"]').value = '';
    row.querySelector('[name=\"unitRate\"]').disabled = false;
    const item = state.workspace.items.find((candidate) => candidate.id === event.target.value);
    if (item) row.querySelector('[name=\"unitRate\"]').value = minorToInput(item.unit_rate_minor);
    renderTaxInvoiceTotals();
  });
  row.addEventListener('input', renderTaxInvoiceTotals);
  row.querySelector('.remove-line').addEventListener('click', () => {
    if ($$('.invoice-line', $('#tax-invoice-lines')).length <= 1) return notify('A tax invoice needs at least one line.');
    row.remove();
    renderTaxInvoiceTotals();
  });
}

function readInvoicePreview() {
  const form = $('#tax-invoice-form');
  const interstate = form.elements.placeOfSupplyCode.value !== state.workspace.activeCompany?.state_code;
  return $$('.invoice-line', $('#tax-invoice-lines')).map((row) => {
    const item = state.workspace.items.find((candidate) => candidate.id === row.querySelector('[name=\"itemId\"]').value);
    const orderLineId = row.querySelector('[name=\"orderLineId\"]').value;
    const orderLine = orderLineId ? state.workspace.orders.flatMap((order) => order.lines).find((line) => line.id === orderLineId) : null;
    const quantityMilli = Math.round(Number(row.querySelector('[name=\"quantity\"]').value || 0) * 1000);
    const unitRateMinor = Math.round(Number(row.querySelector('[name=\"unitRate\"]').value || 0) * 100);
    const discountMinor = Math.round(Number(row.querySelector('[name=\"discount\"]').value || 0) * 100);
    const gross = Math.round(quantityMilli * unitRateMinor / 1000);
    const taxable = Math.max(0, gross - discountMinor);
    const tax = Math.round(taxable * Number(orderLine?.gst_rate_bp ?? item?.gst_rate_bp ?? 0) / 10000);
    const cgst = interstate ? 0 : Math.floor(tax / 2);
    const sgst = interstate ? 0 : tax - cgst;
    return { item, quantityMilli, unitRateMinor, discountMinor, taxable, cgst, sgst, igst: interstate ? tax : 0 };
  });
}

function renderTaxInvoiceTotals() {
  if (!$('#tax-invoice-totals')) return;
  const rows = readInvoicePreview();
  const total = rows.reduce((sum, row) => {
    sum.taxable += row.taxable; sum.cgst += row.cgst; sum.sgst += row.sgst; sum.igst += row.igst;
    return sum;
  }, { taxable: 0, cgst: 0, sgst: 0, igst: 0 });
  const taxes = total.cgst + total.sgst + total.igst;
  const taxLabel = total.igst
    ? '<div><span>IGST</span><strong>' + inrFromMinor(total.igst) + '</strong></div>'
    : '<div><span>CGST</span><strong>' + inrFromMinor(total.cgst) + '</strong></div><div><span>SGST</span><strong>' + inrFromMinor(total.sgst) + '</strong></div>';
  $('#tax-invoice-totals').innerHTML = '<div><span>Taxable value</span><strong>' + inrFromMinor(total.taxable) + '</strong></div>' + taxLabel + '<div class=\"invoice-grand-total\"><span>Invoice total</span><strong>' + inrFromMinor(total.taxable + taxes) + '</strong></div>';
}

function taxInvoicePrintMarkup(voucher) {
  const sales = voucher.type === 'Sales';
  const issuer = sales ? voucher.seller : voucher.party;
  const recipient = sales ? voucher.party : voucher.seller;
  const lines = voucher.invoiceLines.map((line) => {
    const quantity = (Number(line.quantity_milli) / 1000).toFixed(3).replace(/\.000$/, '');
    const tax = Number(line.cgst_minor) + Number(line.sgst_minor) + Number(line.igst_minor);
    const taxDetail = line.igst_minor
      ? 'IGST ' + inrFromMinor(line.igst_minor)
      : 'CGST ' + inrFromMinor(line.cgst_minor) + ' · SGST ' + inrFromMinor(line.sgst_minor);
    return '<tr><td>' + escapeHtml(line.item_name) + '<small>HSN/SAC ' + escapeHtml(line.hsn_sac) + '</small></td><td>' + escapeHtml(quantity + ' ' + line.unit) + '</td><td class=\"numeric\">' + inrFromMinor(line.unit_rate_minor) + '</td><td class=\"numeric\">' + inrFromMinor(line.taxable_minor) + '</td><td>' + (Number(line.gst_rate_bp) / 100).toFixed(2) + '%<small>' + taxDetail + '</small></td><td class=\"numeric\">' + inrFromMinor(Number(line.taxable_minor) + tax) + '</td></tr>';
  }).join('');
  const subtotalTax = (Number(voucher.taxable_minor) + Number(voucher.tax_minor));
  const stateName = gstStateName(voucher.place_of_supply_code);
  const registration = recipient.registration_type ? '<br>GST registration: ' + escapeHtml(recipient.registration_type) : '';
  return '<article class=\"print-invoice\"><header><div><div class=\"eyebrow\">' + (sales ? 'TAX INVOICE' : 'PURCHASE INVOICE COPY') + '</div><h1>' + escapeHtml(issuer.name || 'Company') + '</h1><p>' + escapeHtml(issuer.address || '') + '</p><p>GSTIN: ' + escapeHtml(issuer.gstin || '—') + ' · State: ' + escapeHtml(gstStateName(issuer.state_code) || issuer.state_code || '—') + '</p></div><div class=\"print-invoice-number\"><strong>' + (sales ? 'Invoice' : 'Voucher') + ' #' + String(voucher.number).padStart(4, '0') + '</strong><span>Date: ' + escapeHtml(formatDate(voucher.date)) + '</span><span>Due date: ' + escapeHtml(formatDate(voucher.due_date || voucher.date)) + '</span><span>Place of supply: ' + escapeHtml(stateName || voucher.place_of_supply_code) + '</span></div></header><section class=\"invoice-party\"><strong>' + (sales ? 'Bill to' : 'Supplier') + '</strong><div>' + escapeHtml(recipient.name || '') + '</div><p>' + escapeHtml(recipient.address || '') + '<br>GSTIN: ' + escapeHtml(recipient.gstin || 'Unregistered') + ' · State: ' + escapeHtml(gstStateName(recipient.state_code) || recipient.state_code || '—') + registration + '</p></section><table><thead><tr><th>ITEM / HSN-SAC</th><th>QTY</th><th class=\"numeric\">RATE</th><th class=\"numeric\">TAXABLE</th><th>GST</th><th class=\"numeric\">TOTAL</th></tr></thead><tbody>' + lines + '</tbody></table><div class=\"print-totals\"><span>Taxable value</span><strong>' + inrFromMinor(voucher.taxable_minor) + '</strong><span>GST</span><strong>' + inrFromMinor(voucher.tax_minor) + '</strong><span>Invoice total</span><strong>' + inrFromMinor(subtotalTax) + '</strong></div><p class=\"print-narration\">' + escapeHtml(voucher.narration || '') + '</p><footer>Educational preview · Review current GST requirements before issuing documents.</footer></article>';
}

function printTaxInvoice() {
  if (!state.taxInvoiceVoucher) return;
  $('#tax-invoice-print').innerHTML = taxInvoicePrintMarkup(state.taxInvoiceVoucher);
  document.body.classList.add('printing-tax-invoice');
  window.print();
}

function addVoucherLine(lineData = null, container = $('#voucher-lines')) {
  const line = document.createElement('div');
  line.className = 'voucher-line';
  const options = '<option value=\"\">Choose ledger</option>' + (state.workspace?.ledgers || []).map((ledger) => '<option value=\"' + escapeHtml(ledger.id) + '\">' + escapeHtml(ledger.name) + '</option>').join('');
  const centreOptions = '<option value=\"\">No cost centre</option>' + (state.workspace?.costCentres || []).map((c) => '<option value=\"' + escapeHtml(c.id) + '\">' + escapeHtml(c.name) + '</option>').join('');
  line.innerHTML = '<select name=\"ledgerId\" aria-label=\"Ledger\" required>' + options + '</select><select name=\"costCentreId\" aria-label=\"Cost centre\">' + centreOptions + '</select><input name=\"debit\" type=\"number\" min=\"0\" step=\"0.01\" inputmode=\"decimal\" aria-label=\"Debit in rupees\" placeholder=\"0.00\"><input name=\"credit\" type=\"number\" min=\"0\" step=\"0.01\" inputmode=\"decimal\" aria-label=\"Credit in rupees\" placeholder=\"0.00\"><button type=\"button\" class=\"remove-line\" aria-label=\"Remove line\">×</button>';
  if (lineData) {
    line.querySelector('[name=\"ledgerId\"]').value = lineData.ledger_id || lineData.ledgerId || '';
    line.querySelector('[name=\"costCentreId\"]').value = lineData.cost_centre_id || lineData.costCentreId || '';
    line.querySelector('[name=\"debit\"]').value = Number(lineData.debit_minor || lineData.debit) ? minorToInput(lineData.debit_minor ?? lineData.debit) : '';
    line.querySelector('[name=\"credit\"]').value = Number(lineData.credit_minor || lineData.credit) ? minorToInput(lineData.credit_minor ?? lineData.credit) : '';
  }
  container.append(line);
  line.addEventListener('input', (event) => {
    if (event.target.name === 'debit' && Number(event.target.value) > 0) line.querySelector('[name=\"credit\"]').value = '';
    if (event.target.name === 'credit' && Number(event.target.value) > 0) line.querySelector('[name=\"debit\"]').value = '';
    updateVoucherDifference();
  });
  line.querySelector('.remove-line').addEventListener('click', () => {
    if ($$('.voucher-line', container).length <= 2) return notify('A voucher needs at least two lines.');
    line.remove();
    updateVoucherDifference();
  });
}

function updateVoucherDifference() {
  const debit = $$('[name=\"debit\"]', $('#voucher-lines')).reduce((sum, input) => sum + Math.round(Number(input.value || 0) * 100), 0);
  const credit = $$('[name=\"credit\"]', $('#voucher-lines')).reduce((sum, input) => sum + Math.round(Number(input.value || 0) * 100), 0);
  const difference = debit - credit;
  $('#voucher-difference').textContent = inrFromMinor(Math.abs(difference)) + (difference === 0 ? ' · Balanced' : difference > 0 ? ' · Debit exceeds credit' : ' · Credit exceeds debit');
}

function bankHeaderIndex(headers, aliases) {
  const normalized = headers.map((header) => String(header).toLocaleLowerCase('en-IN').replace(/[^a-z0-9]/g, ''));
  const index = normalized.findIndex((header) => aliases.includes(header));
  return index < 0 ? '' : String(index);
}

function bankColumnOptions(headers, selected = '', includeNone = false) {
  const none = '<option value=""' + (selected === '' ? ' selected' : '') + '>' + (includeNone ? 'Not mapped' : 'Select column') + '</option>';
  return none + headers.map((header, index) => '<option value="' + index + '"' + (String(index) === String(selected) ? ' selected' : '') + '>' + escapeHtml(header) + '</option>').join('');
}

function openBankStatementImportDialog() {
  const bankLedgers = state.workspace?.ledgers.filter((ledger) => ledger.group_name === 'Bank Accounts') || [];
  if (!bankLedgers.length) return notify('Add a ledger in the Bank Accounts group before importing a statement.');
  state.bankReconLedgerId = state.bankReconLedgerId || bankLedgers[0].id;
  state.view = 'books';
  state.booksTab = 'bankRecon';
  state.booksData = null;
  state.bankImportPreview = null;
  const form = $('#bank-import-form');
  form.reset();
  form.elements.token.value = '';
  $('#bank-import-file-label').textContent = 'Choose a CSV statement to preview its columns.';
  $('#bank-import-fields').innerHTML = '';
  $('#bank-import-fields').hidden = true;
  $('#bank-import-preview').innerHTML = '';
  $('#bank-import-preview').hidden = true;
  $('#bank-import-submit').disabled = true;
  render();
  $('#bank-import-dialog').showModal();
}

function updateBankImportAmountFields() {
  const preview = state.bankImportPreview;
  const form = $('#bank-import-form');
  if (!preview) return;
  const mode = form.elements.amountMode.value;
  const headers = preview.headers;
  if (mode === 'signed') {
    const amount = bankHeaderIndex(headers, ['amount', 'transactionamount', 'value']);
    $('#bank-import-amount-fields').innerHTML = '<label class="field">Signed amount column<select name="amount" required>' + bankColumnOptions(headers, amount) + '</select><small>Positive deposits and negative withdrawals are supported. CR/DR suffixes are also read.</small></label>';
  } else {
    const debit = bankHeaderIndex(headers, ['debit', 'debitamount', 'withdrawal', 'withdrawals', 'withdrawalamount']);
    const credit = bankHeaderIndex(headers, ['credit', 'creditamount', 'deposit', 'deposits', 'depositamount']);
    $('#bank-import-amount-fields').innerHTML = '<div class="bank-import-mapping"><label class="field">Debit / withdrawal column<select name="debit">' + bankColumnOptions(headers, debit, true) + '</select></label><label class="field">Credit / deposit column<select name="credit">' + bankColumnOptions(headers, credit, true) + '</select></label></div>';
  }
}

async function chooseBankStatementFile() {
  try {
    const preview = await window.ledgerDesk.chooseBankStatement();
    if (!preview) return;
    state.bankImportPreview = preview;
    $('#bank-import-form').elements.token.value = preview.token;
    $('#bank-import-file-label').textContent = preview.fileName + ' · ' + preview.rowCount + ' data rows';
    const headers = preview.headers;
    const date = bankHeaderIndex(headers, ['date', 'transactiondate', 'valuedate', 'postingdate']);
    const description = bankHeaderIndex(headers, ['description', 'particulars', 'narration', 'transactiondetails', 'remarks']);
    const reference = bankHeaderIndex(headers, ['reference', 'referenceno', 'refno', 'chequeno', 'chequenumber', 'instrumentno', 'utr', 'transactionid']);
    const debit = bankHeaderIndex(headers, ['debit', 'debitamount', 'withdrawal', 'withdrawals', 'withdrawalamount']);
    const credit = bankHeaderIndex(headers, ['credit', 'creditamount', 'deposit', 'deposits', 'depositamount']);
    const mode = debit || credit ? 'debit-credit' : 'signed';
    $('#bank-import-fields').innerHTML = '<div class="form-note">Map the CSV columns below. Dates in DD/MM/YYYY and Excel serial format are supported. Zero-value rows are skipped.</div>' +
      '<div class="bank-import-mapping"><label class="field">Date column<select name="date" required>' + bankColumnOptions(headers, date) + '</select></label>' +
      '<label class="field">Description column<select name="description">' + bankColumnOptions(headers, description, true) + '</select></label>' +
      '<label class="field">Reference column<select name="reference">' + bankColumnOptions(headers, reference, true) + '</select></label>' +
      '<label class="field">Amount format<select name="amountMode"><option value="debit-credit"' + (mode === 'debit-credit' ? ' selected' : '') + '>Separate debit and credit columns</option><option value="signed"' + (mode === 'signed' ? ' selected' : '') + '>Signed amount column</option></select></label></div>' +
      '<div id="bank-import-amount-fields"></div>';
    $('#bank-import-fields').hidden = false;
    updateBankImportAmountFields();
    const shownHeaders = headers.slice(0, 8);
    const headerCells = shownHeaders.map((header) => '<th>' + escapeHtml(header) + '</th>').join('');
    const previewRows = preview.preview.map((row) => '<tr>' + shownHeaders.map((_header, index) => '<td>' + escapeHtml(row[index] || '') + '</td>').join('') + '</tr>').join('');
    $('#bank-import-preview').innerHTML = '<h3>Preview · first ' + preview.preview.length + ' rows</h3><section class="panel table-panel"><div class="table-wrap"><table><thead><tr>' + headerCells + '</tr></thead><tbody>' + previewRows + '</tbody></table></div></section>';
    $('#bank-import-preview').hidden = false;
    $('#bank-import-submit').disabled = false;
  } catch (error) { notify(error.message); }
}

async function saveBankStatementImport(event) {
  const form = event.target;
  const mapping = {
    date: form.elements.date.value,
    description: form.elements.description.value || null,
    reference: form.elements.reference.value || null,
    amountMode: form.elements.amountMode.value
  };
  if (!mapping.date) return notify('Choose the column that contains transaction dates.');
  if (mapping.amountMode === 'signed') {
    mapping.amount = form.elements.amount.value;
    if (mapping.amount === '') return notify('Choose the signed amount column.');
  } else {
    mapping.debit = form.elements.debit.value || null;
    mapping.credit = form.elements.credit.value || null;
    if (mapping.debit === null && mapping.credit === null) return notify('Choose a debit or credit column.');
  }
  try {
    const result = await window.ledgerDesk.importBankStatement({
      token: form.elements.token.value, ledgerId: state.bankReconLedgerId, mapping
    });
    $('#bank-import-dialog').close();
    state.view = 'books';
    state.booksTab = 'bankRecon';
    state.booksData = null;
    await refreshBooks();
    notify('Imported ' + result.imported + ' bank rows; ' + result.autoReconciled + ' exact matches reconciled; ' + result.duplicates + ' duplicate rows skipped.');
  } catch (error) { notify(error.message); }
}

function bindEvents() {
  $('#go-to-search').addEventListener('input', (event) => renderGoToResults(event.target.value));
  $('#company-form').elements.fiscalStartMonth.addEventListener('change', (event) => {
    $('#company-form').elements.booksStartDate.value = defaultBooksStartDate(event.target.value);
  });
  $('#screen-close-btn')?.addEventListener('click', () => {
    state.view = 'overview';
    render();
  });
  const newVoucherTopBtn = $('#new-voucher-top');
  if (newVoucherTopBtn) newVoucherTopBtn.addEventListener('click', () => openVoucherType('Payment'));
  $('#add-sales-order-line').addEventListener('click', () => addSalesOrderLine());
  $('#add-fulfillment-line').addEventListener('click', () => addFulfillmentLine());
  $('#add-tax-invoice-line').addEventListener('click', () => addTaxInvoiceLine());
  $('#print-tax-invoice').addEventListener('click', printTaxInvoice);
  window.addEventListener('afterprint', () => document.body.classList.remove('printing-tax-invoice'));
  const companyPickerEl = $('#company-picker');
  if (companyPickerEl) companyPickerEl.addEventListener('change', async (event) => {
    try {
      state.workspace = await window.ledgerDesk.setActiveCompany(event.target.value);
      state.booksFrom = '';
      state.booksTo = '';
      state.booksLedgerId = '';
      state.cashBankLedgerId = '';
      state.bankReconLedgerId = '';
      state.booksData = null;
      state.gstSummary = null;
      state.cashFlowFrom = '';
      state.cashFlowTo = '';
      state.cashFlowData = null;
      render();
    }
    catch (error) { notify(error.message); }
  });
  $('#company-menu-gst')?.addEventListener('click', () => {
    $('#company-menu-dialog').close();
    state.view = 'features';
    render();
  });
  $('#company-menu-create')?.addEventListener('click', () => {
    $('#company-menu-dialog').close();
    openDialog('company-dialog');
  });
  $('#company-menu-switch')?.addEventListener('click', async () => {
    const id = $('#company-menu-select').value;
    if (!id) return;
    try {
      state.workspace = await window.ledgerDesk.setActiveCompany(id);
      $('#company-menu-dialog').close();
      state.view = 'overview';
      render();
      notify('Active company switched.');
    } catch (error) { notify(error.message); }
  });
  $('#backup-button').addEventListener('click', async () => {
    try {
      const saved = await window.ledgerDesk.saveBackup();
      if (saved) notify('Backup saved successfully.');
    } catch (error) { notify(error.message); }
  });
  $('#add-voucher-line').addEventListener('click', () => addVoucherLine());
  $('#add-recurring-line').addEventListener('click', () => addVoucherLine(null, $('#recurring-lines')));
  $('#add-stock-journal-line').addEventListener('click', () => addStockJournalLine());
  $('#bank-statement-choose').addEventListener('click', chooseBankStatementFile);
  $('#bank-import-form').addEventListener('change', (event) => {
    if (event.target.name === 'amountMode') updateBankImportAmountFields();
  });
  $$('[data-close]').forEach((button) => button.addEventListener('click', () => $('#' + button.dataset.close).close()));
  document.addEventListener('click', async (event) => {
    const goToResult = event.target.closest('[data-go-to-command]');
    if (goToResult) {
      const command = goToResult.dataset.goToCommand;
      $('#go-to-dialog').close();
      navigateGoTo(command);
      return;
    }
    const reportButton = event.target.closest('[data-report]');
    if (reportButton) {
      state.report = reportButton.dataset.report;
      render();
      if (state.report === 'gstSummary') refreshGstSummary();
      if (state.report === 'cashFlow') refreshCashFlow();
      if (state.report === 'budgetReport') refreshBudgetReport();
      if (state.report === 'costCentreReport') refreshCostCentreReport();
      if (state.report === 'groupSummary') refreshGroupSummary();
      if (state.report === 'monthlySummary') refreshMonthlySummary();
      return;
    }
    const outstandingTypeButton = event.target.closest('[data-outstanding-type]');
    if (outstandingTypeButton) {
      state.outstandingType = outstandingTypeButton.dataset.outstandingType;
      render();
      return;
    }
    const masterTabButton = event.target.closest('[data-master-tab]');
    if (masterTabButton) {
      state.masterTab = masterTabButton.dataset.masterTab;
      state.view = 'masters';
      render();
      return;
    }
    const booksTabButton = event.target.closest('[data-books-tab]');
    if (booksTabButton) {
      state.booksTab = booksTabButton.dataset.booksTab;
      state.booksData = null;
      render();
      refreshBooks();
      return;
    }
    const viewButton = event.target.closest('[data-view]');
    if (viewButton && !viewButton.classList.contains('nav-item')) {
      state.view = viewButton.dataset.view;
      render();
      if (state.view === 'books') refreshBooks();
      if (state.view === 'reports' && state.report === 'gstSummary' && !state.gstSummary) refreshGstSummary();
      if (state.view === 'reports' && state.report === 'cashFlow') refreshCashFlow();
      return;
    }
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    const action = actionButton.dataset.action;
    if (action === 'remove-screen-inv-line') {
      const container = $('#screen-inv-lines');
      if ($$('.tally-inv-line', container).length <= 1) return notify('An invoice needs at least one line.');
      actionButton.closest('.tally-inv-line')?.remove();
      updateScreenInvoiceTotals();
      return;
    }
    if (action === 'print-screen-invoice') {
      if (!state.taxInvoiceVoucher) return;
      $('#tax-invoice-print').innerHTML = taxInvoicePrintMarkup(state.taxInvoiceVoucher);
      document.body.classList.add('printing-tax-invoice');
      window.print();
      return;
    }
    if (action === 'remove-screen-vch-line') {
      const container = $('#screen-vch-lines');
      if ($$('.tally-vch-line', container).length <= 2) return notify('A voucher needs at least two lines.');
      actionButton.closest('.tally-vch-line')?.remove();
      updateScreenVoucherTotals();
      return;
    }
    if (actionButton.id === 'add-screen-vch-line') {
      const container = $('#screen-vch-lines');
      const first = $('.tally-vch-line', container);
      if (!first) return;
      const clone = first.cloneNode(true);
      clone.querySelector('[name="ledgerId"]').value = '';
      clone.querySelector('[name="costCentreId"]').value = '';
      clone.querySelector('[name="debit"]').value = '';
      clone.querySelector('[name="credit"]').value = '';
      const bal = clone.querySelector('.tally-cur-bal');
      if (bal) bal.textContent = '';
      container.append(clone);
      return;
    }
    if (action === 'run-shortcut') return runShortcut(actionButton.dataset.shortcut);
    if (action === 'go-to') return openGoTo();
    if (['trial-balance', 'trading-account', 'profit-and-loss', 'balance-sheet', 'final-accounts', 'gst-summary', 'stock-summary', 'cash-flow', 'cash-bank-book', 'bank-reconciliation', 'receivables', 'orders', 'fulfillment-documents', 'new-stock-journal', 'comparative-trial', 'comparative-pl', 'budget-report', 'cost-centre-report', 'day-book', 'account-ledger', 'gst-setup', 'ratio-analysis', 'group-summary', 'monthly-summary', 'sync-center'].includes(action)) return navigateGoTo(action);
    if (action === 'toggle-calc') return toggleCalculator();
    if (action === 'open-settings') {
      const dialog = $('#settings-dialog');
      if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
      return;
    }
    if (action === 'settings-open-sync') {
      const dialog = $('#settings-dialog');
      if (dialog && typeof dialog.close === 'function') dialog.close();
      return navigateGoTo('sync-center');
    }
    if (action === 'settings-open-themes') {
      const dialog = $('#settings-dialog');
      if (dialog && typeof dialog.close === 'function') dialog.close();
      return openThemeDialog();
    }
    if (action === 'open-themes') return openThemeDialog();
    if (action === 'set-theme-filter') {
      state.themeFilter = actionButton.dataset.filter || 'all';
      render();
      return;
    }
    if (action === 'set-fa-tab') {
      state.faTab = actionButton.dataset.tab || 'all';
      render();
      return;
    }
    if (action === 'auth-mode') {
      state.authMode = actionButton.dataset.mode === 'signup' ? 'signup' : 'signin';
      state.authMessage = null;
      renderAuthGate();
      return;
    }
    if (action === 'auth-apple') {
      if (state.authBusy) return;
      state.authBusy = true;
      state.authMessage = null;
      renderAuthGate();
      window.ledgerDesk.signInApple()
        .then((session) => {
          state.authSession = session;
          state.authBusy = false;
          state.authMessage = null;
          render();
          notify('Signed in with Apple.');
        })
        .catch((err) => {
          state.authBusy = false;
          state.authMessage = { type: 'error', text: err.message };
          renderAuthGate();
        });
      return;
    }
    if (action === 'auth-reset-password') {
      const email = $('#auth-email-input')?.value?.trim();
      if (!email) {
        state.authMessage = { type: 'error', text: 'Enter your email address first, then click Forgot password.' };
        renderAuthGate();
        return;
      }
      state.authBusy = true;
      renderAuthGate();
      window.ledgerDesk.resetPassword({ email })
        .then(() => {
          state.authBusy = false;
          state.authMessage = { type: 'info', text: 'Password reset link sent to ' + email + '.' };
          renderAuthGate();
        })
        .catch((err) => {
          state.authBusy = false;
          state.authMessage = { type: 'error', text: err.message };
          renderAuthGate();
        });
      return;
    }
    if (action === 'auth-sign-out') {
      window.ledgerDesk.signOut().then(() => {
        state.authSession = null;
        state.authMessage = null;
        state.cloudMeta = null;
        render();
      });
      return;
    }
    if (action === 'cloud-refresh') {
      state.cloudBusy = true;
      render();
      window.ledgerDesk.getCloudStatus()
        .then((meta) => { state.cloudMeta = meta; state.cloudBusy = false; render(); })
        .catch((err) => { state.cloudBusy = false; render(); notify(err.message); });
      return;
    }
    if (action === 'cloud-upload') {
      state.cloudBusy = true;
      render();
      window.ledgerDesk.uploadToCloud()
        .then((meta) => { state.cloudMeta = meta; state.cloudBusy = false; render(); notify('Workspace uploaded to Firebase Cloud!'); })
        .catch((err) => { state.cloudBusy = false; render(); notify(err.message); });
      return;
    }
    if (action === 'cloud-download') {
      state.cloudBusy = true;
      render();
      window.ledgerDesk.downloadFromCloud()
        .then((res) => {
          state.workspace = res.workspace;
          state.cloudMeta = res.meta;
          state.cloudBusy = false;
          render();
          notify('Workspace restored from Firebase Cloud!');
        })
        .catch((err) => { state.cloudBusy = false; render(); notify(err.message); });
      return;
    }
    if (action === 'check-updates') {
      window.ledgerDesk.checkForUpdates?.()
        .then((info) => {
          if (info?.hasUpdate) {
            notify('Update v' + info.latestVersion + ' available! Opening download...');
            window.ledgerDesk.openUpdateUrl?.(info.downloadUrl || info.releaseUrl);
          } else {
            notify('LedgerDesk is up to date (v' + (info?.currentVersion || '1.3.0') + ').');
          }
        })
        .catch((err) => notify(err.message));
      return;
    }
    if (action === 'select-theme') {
      const themeId = actionButton.dataset.themeId;
      if (window.applyLedgerDeskTheme && themeId) {
        const applied = window.applyLedgerDeskTheme(themeId);
        renderThemeGrid();
        render();
        notify('Theme switched to ' + applied.name);
      }
      return;
    }
    if (action === 'save-custom-theme') {
      if (window.saveCustomLedgerDeskTheme) {
        const cfg = {
          isDark: Boolean($('#ct-dark')?.checked),
          headerBg: $('#ct-header')?.value || '#194d27',
          accentBg: $('#ct-accent')?.value || '#266b38',
          highlightBg: $('#ct-highlight')?.value || '#ffe066',
          canvasBg: $('#ct-canvas')?.value || '#f3faf4',
          surfaceBg: $('#ct-surface')?.value || '#ffffff',
          textColor: $('#ct-text')?.value || '#14261a'
        };
        window.saveCustomLedgerDeskTheme(cfg);
        renderThemeGrid();
        render();
        notify('Custom theme applied!');
      }
      return;
    }
    if (action === 'refresh-sync-info') {
      try {
        state.syncInfo = await window.ledgerDesk.getSyncInfo();
        render();
        notify('Sync device list refreshed.');
      } catch (error) { notify(error.message); }
      return;
    }
    if (action === 'copy-sync-ip') {
      const ip = actionButton.dataset.ip || '';
      navigator.clipboard?.writeText(ip).then(() => notify('Copied ' + ip + ' to clipboard.')).catch(() => notify('IP: ' + ip));
      return;
    }
    if (action === 'drill-ledger') {
      state.booksLedgerId = actionButton.dataset.id;
      state.booksTab = 'ledger';
      state.view = 'books';
      render();
      refreshBooks();
      return;
    }
    if (action === 'select-company') {
      try {
        state.workspace = await window.ledgerDesk.setActiveCompany(actionButton.dataset.id);
        render();
        notify('Active company switched.');
      } catch (error) { notify(error.message); }
      return;
    }
    if (action === 'new-cost-centre') return openCostCentreDialog();
    if (action === 'edit-cost-centre') {
      const c = (state.workspace.costCentres || []).find((x) => x.id === actionButton.dataset.id);
      if (c) openCostCentreDialog(c);
    }
    if (action === 'new-budget') return openBudgetDialog();
    if (action === 'new-currency') return openCurrencyDialog();
    if (action === 'sync-live-currencies') {
      try {
        notify('Fetching live world currency rates...');
        const res = await window.ledgerDesk.syncLiveCurrencies();
        state.workspace = res.workspace;
        state.lastCurrencySync = res;
        render();
        notify('Synced ' + res.count + ' currencies from ' + res.source + '.');
      } catch (error) { notify(error.message); }
      return;
    }
    if (action === 'edit-currency-rate') {
      const c = (state.workspace.currencies || []).find((x) => x.id === actionButton.dataset.id);
      if (!c) return;
      const form = $('#currency-rate-form');
      form.reset();
      form.elements.id.value = c.id;
      form.elements.name.value = c.name || '';
      form.elements.symbol.value = c.symbol || '';
      form.elements.decimalPlaces.value = String(c.decimal_places ?? 2);
      form.elements.rate.value = (Number(c.exchange_rate_bp) / 10000).toFixed(4);
      $('#currency-rate-title').textContent = 'Edit ' + c.code;
      $('#currency-rate-dialog').showModal();
    }
    if (action === 'new-stock-group') return openStockGroupDialog();
    if (action === 'edit-stock-group') {
      const g = (state.workspace.stockGroups || []).find((x) => x.id === actionButton.dataset.id);
      if (g) openStockGroupDialog(g);
    }
    if (action === 'new-recurring') return openRecurringDialog();
    if (action === 'toggle-recurring') {
      try {
        state.workspace = await window.ledgerDesk.toggleRecurringTemplate(actionButton.dataset.id);
        render();
        notify('Recurring template status updated.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'process-recurring') {
      try {
        const result = await window.ledgerDesk.processRecurringVouchers({ asAtDate: state.currentDate || localDateToday() });
        state.workspace = result.workspace;
        render();
        notify(result.postedCount ? ('Posted ' + result.postedCount + ' recurring voucher(s).') : 'No recurring templates are due as at today.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'edit-numbering') return openNumberingDialog(actionButton.dataset.type);
    if (action === 'import-bank-statement') return openBankStatementImportDialog();
    if (action === 'open-reports') { state.view = 'reports'; render(); return; }
    if (action === 'create-company') openDialog('company-dialog');
    if (action === 'new-voucher') openVoucherType('Journal');
    if (action === 'new-sales-invoice') openTaxInvoice('Sales');
    if (action === 'new-purchase-invoice') openTaxInvoice('Purchase');
    if (action === 'new-sales-order') openSalesOrder('Sales');
    if (action === 'new-purchase-order') openSalesOrder('Purchase');
    if (action === 'new-delivery-note') openFulfillmentDocument('Delivery Note');
    if (action === 'new-receipt-note') openFulfillmentDocument('Receipt Note');
    if (action === 'record-fulfillment') {
      const order = state.workspace.orders.find((entry) => entry.id === actionButton.dataset.id);
      if (order) openFulfillmentDocument(order.type === 'Sales' ? 'Delivery Note' : 'Receipt Note', order);
    }
    if (action === 'cancel-fulfillment-document') {
      if (!window.confirm('Cancel this document? Any posted invoice using its tracking number must be cancelled first.')) return;
      try {
        state.workspace = await window.ledgerDesk.cancelFulfillmentDocument(actionButton.dataset.id);
        render();
        notify('Inventory document cancelled. Its stock movement was reversed.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'invoice-order') {
      const order = state.workspace.orders.find((entry) => entry.id === actionButton.dataset.id);
      if (order) openTaxInvoice(order.type, null, order);
    }
    if (action === 'cancel-order') {
      if (!window.confirm('Cancel this order? Cancel its posted invoices and Delivery or Receipt Notes first.')) return;
      try {
        state.workspace = await window.ledgerDesk.cancelSalesOrder(actionButton.dataset.id);
        render();
        notify('Order cancelled.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'gst-summary') {
      state.view = 'reports'; state.report = 'gstSummary'; render(); refreshGstSummary();
    }
    if (action === 'stock-summary') {
      state.view = 'reports'; state.report = 'stockSummary'; render();
    }
    if (action === 'outstandings') {
      state.view = 'reports'; state.report = 'outstandings'; render();
    }
    if (action === 'settle-bill') openSettlementDialog(actionButton.dataset.id);
    if (action === 'reconcile-bank-line') {
      const selector = $('#bank-match-' + CSS.escape(actionButton.dataset.id));
      if (!selector?.value) return notify('Choose a book transaction to reconcile.');
      try {
        await window.ledgerDesk.reconcileBankTransaction({ statementLineId: actionButton.dataset.id, voucherLineId: selector.value });
        await refreshBooks();
        notify('Bank and book transaction reconciled.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'unlink-bank-line') {
      try {
        await window.ledgerDesk.unlinkBankTransaction(actionButton.dataset.id);
        await refreshBooks();
        notify('Bank transaction unlinked and returned to the unreconciled list.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'new-ledger') openLedgerDialog();
    if (action === 'new-party') openPartyDialog();
    if (action === 'new-item') openItemDialog();
    if (action === 'edit-party') {
      const party = state.workspace.parties.find((item) => item.id === actionButton.dataset.id);
      if (party) openPartyDialog(party);
    }
    if (action === 'edit-item') {
      const item = state.workspace.items.find((entry) => entry.id === actionButton.dataset.id);
      if (item) openItemDialog(item);
    }
    if (action === 'edit-ledger') {
      const ledger = state.workspace.ledgers.find((item) => item.id === actionButton.dataset.id);
      if (ledger) openLedgerDialog(ledger);
    }
    if (action === 'edit-voucher' || action === 'view-voucher') openVoucher(actionButton.dataset.id);
    if (action === 'cancel-voucher') {
      if (!window.confirm('Cancel this voucher? It will remain in the register and its lines will stop affecting balances.')) return;
      try {
        state.workspace = await window.ledgerDesk.cancelVoucher(actionButton.dataset.id);
        render();
        notify('Voucher cancelled. The event remains in its history.');
      } catch (error) { notify(error.message); }
    }
    if (action === 'export-vouchers') {
      try { const saved = await window.ledgerDesk.exportVouchers(); if (saved) notify('Voucher CSV exported successfully.'); }
      catch (error) { notify(error.message); }
    }
    if (action === 'backup') $('#backup-button').click();
    if (action === 'print-screen') window.print();
    if (action === 'company-menu') return runShortcut('company');
    if (action === 'help') return runShortcut('help');
    const shortcutButton = actionButton.dataset.shortcut;
    if (shortcutButton) runShortcut(shortcutButton);
  });
  document.addEventListener('click', (event) => {
    if (event.target.id === 'add-screen-inv-line') {
      const container = $('#screen-inv-lines');
      const first = $('.tally-inv-line', container);
      if (!first) return;
      const clone = first.cloneNode(true);
      clone.querySelector('[name="orderLineId"]').value = '';
      clone.querySelector('[name="itemId"]').value = '';
      clone.querySelector('[name="quantity"]').value = '1.000';
      clone.querySelector('[name="unitRate"]').value = '';
      clone.querySelector('[name="unitRate"]').disabled = false;
      clone.querySelector('[name="discount"]').value = '0.00';
      clone.querySelector('[name="trackingNumber"]').value = '';
      clone.querySelector('.tally-inv-line-amount').textContent = '₹0.00';
      container.append(clone);
    }
    if (event.target.id === 'add-screen-vch-line') {
      const container = $('#screen-vch-lines');
      const first = $('.tally-vch-line', container);
      if (!first) return;
      const clone = first.cloneNode(true);
      clone.querySelector('[name="ledgerId"]').value = '';
      clone.querySelector('[name="costCentreId"]').value = '';
      clone.querySelector('[name="debit"]').value = '';
      clone.querySelector('[name="credit"]').value = '';
      const bal = clone.querySelector('.tally-cur-bal');
      if (bal) bal.textContent = '';
      container.append(clone);
    }
  });
  document.addEventListener('input', (event) => {
    const invLine = event.target.closest?.('.tally-inv-line');
    if (invLine) updateScreenInvoiceTotals();
    const line = event.target.closest?.('.tally-vch-line');
    if (line) {
      if (event.target.name === 'debit' && Number(event.target.value) > 0) line.querySelector('[name="credit"]').value = '';
      if (event.target.name === 'credit' && Number(event.target.value) > 0) line.querySelector('[name="debit"]').value = '';
      updateScreenVoucherTotals();
    }
  });
  document.addEventListener('change', (event) => {
    const invLine = event.target.closest?.('.tally-inv-line');
    if (invLine) updateScreenInvoiceTotals();
    const invForm = event.target.closest?.('#screen-invoice-form');
    if (invForm) {
      if (event.target.name === 'partyId') {
        const party = (state.workspace.parties || []).find((p) => p.id === event.target.value);
        if (party) {
          invForm.elements.placeOfSupplyCode.value = party.state_code;
          invForm.elements.dueDate.value = localDateAfterDays(invForm.elements.date.value, Number(party.credit_days ?? 30));
        }
        updateScreenInvoiceTotals();
      } else if (event.target.name === 'placeOfSupplyCode') {
        updateScreenInvoiceTotals();
      } else if (event.target.name === 'itemId') {
        const row = event.target.closest('.tally-inv-line');
        if (row) {
          row.querySelector('[name="orderLineId"]').value = '';
          row.querySelector('[name="unitRate"]').disabled = false;
          const item = (state.workspace.items || []).find((i) => i.id === event.target.value);
          if (item) row.querySelector('[name="unitRate"]').value = minorToInput(item.unit_rate_minor);
          updateScreenInvoiceTotals();
        }
      }
    }
    const line = event.target.closest?.('.tally-vch-line');
    if (line && event.target.name === 'ledgerId') {
      const bal = line.querySelector('.tally-cur-bal');
      if (bal) bal.textContent = ledgerCurrentBalanceText(event.target.value);
    }
    const vchForm = event.target.closest?.('#screen-voucher-form');
    if (vchForm && event.target.name === 'type') {
      const ribbon = $('.tally-vch-ribbon', vchForm);
      if (ribbon) {
        ribbon.dataset.vch = event.target.value;
        ribbon.textContent = event.target.value;
      }
    }
    if (event.target.id !== 'books-ledger-picker') return;
    if (state.booksTab === 'cashBank') state.cashBankLedgerId = event.target.value;
    else if (state.booksTab === 'bankRecon') state.bankReconLedgerId = event.target.value;
    else state.booksLedgerId = event.target.value;
    refreshBooks();
  });
  document.addEventListener('submit', (event) => {
    if (event.target.id === 'books-filter-form') {
      event.preventDefault();
      const form = event.target;
      if (form.elements.from.value > form.elements.to.value) return notify('The start date must be on or before the end date.');
      if (state.booksTab === 'cashBank') state.cashBankLedgerId = $('#books-ledger-picker')?.value || state.cashBankLedgerId;
      else if (state.booksTab === 'bankRecon') state.bankReconLedgerId = $('#books-ledger-picker')?.value || state.bankReconLedgerId;
      else if (state.booksTab === 'ledger') state.booksLedgerId = $('#books-ledger-picker')?.value || state.booksLedgerId;
      refreshBooks(form.elements.from.value, form.elements.to.value);
    }
    if (event.target.id === 'cash-flow-filter-form') {
      event.preventDefault();
      const form = event.target;
      if (form.elements.from.value > form.elements.to.value) return notify('The start date must be on or before the end date.');
      refreshCashFlow(form.elements.from.value, form.elements.to.value);
    }
    if (event.target.id === 'bank-import-form') {
      event.preventDefault();
      saveBankStatementImport(event);
    }
  });
  $('#company-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      state.workspace = await window.ledgerDesk.createCompany({
        name: form.elements.name.value,
        fiscalStartMonth: Number(form.elements.fiscalStartMonth.value),
        booksStartDate: form.elements.booksStartDate.value,
        stateCode: form.elements.stateCode.value,
        address: form.elements.address.value
      });
      form.reset();
      $('#company-dialog').close();
      state.view = 'overview';
      render();
      notify('Company created. Your starter chart of accounts is ready.');
    } catch (error) { notify(error.message); }
  });
  $('#ledger-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const input = {
        id: form.elements.id.value,
        name: form.elements.name.value,
        groupName: form.elements.groupName.value,
        openingAmount: form.elements.openingAmount.value || '0',
        openingSide: form.elements.openingSide.value
      };
      state.workspace = input.id
        ? await window.ledgerDesk.updateLedger(input)
        : await window.ledgerDesk.createLedger(input);
      form.reset();
      $('#ledger-dialog').close();
      state.view = 'ledgers';
      render();
      notify(input.id ? 'Ledger updated.' : 'Ledger added.');
    } catch (error) { notify(error.message); }
  });
  $('#voucher-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const lines = $$('.voucher-line', $('#voucher-lines')).map((line) => ({
      ledgerId: line.querySelector('[name=\"ledgerId\"]').value,
      costCentreId: line.querySelector('[name=\"costCentreId\"]')?.value || null,
      debit: line.querySelector('[name=\"debit\"]').value || '0',
      credit: line.querySelector('[name=\"credit\"]').value || '0'
    }));
    try {
      const input = {
        id: form.elements.id.value,
        type: form.elements.type.value,
        date: form.elements.date.value,
        narration: form.elements.narration.value,
        lines
      };
      state.workspace = input.id
        ? await window.ledgerDesk.updateVoucher(input)
        : await window.ledgerDesk.createVoucher(input);
      $('#voucher-dialog').close();
      state.view = 'vouchers';
      render();
      notify(input.id ? 'Voucher updated and rebalanced.' : 'Voucher saved. Debits and credits balance.');
    } catch (error) { notify(error.message); }
  });
  $('#gst-settings-form')?.addEventListener('submit', saveCompanyGST);
  document.addEventListener('submit', async (event) => {
    if (event.target.id === 'gst-settings-form') {
      event.preventDefault();
      await saveCompanyGST(event);
    }
    if (event.target.id === 'tax-invoice-form') {
      event.preventDefault();
      await saveTaxInvoice(event);
    }
    if (event.target.id === 'sales-order-form') {
      event.preventDefault();
      await saveSalesOrder(event);
    }
    if (event.target.id === 'fulfillment-form') {
      event.preventDefault();
      await saveFulfillmentDocument(event);
    }
    if (event.target.id === 'party-form') {
      event.preventDefault();
      await saveParty(event);
    }
    if (event.target.id === 'item-form') {
      event.preventDefault();
      await saveItem(event);
    }
    if (event.target.id === 'settlement-form') await saveBillSettlement(event);
    if (event.target.id === 'screen-invoice-form') {
      event.preventDefault();
      const form = event.target;
      const input = {
        id: form.elements.id.value,
        type: form.elements.type.value,
        date: form.elements.date.value,
        dueDate: form.elements.dueDate.value,
        partyId: form.elements.partyId.value,
        placeOfSupplyCode: form.elements.placeOfSupplyCode.value,
        narration: form.elements.narration.value,
        lines: $$('.tally-inv-line', $('#screen-inv-lines')).map((row) => ({
          itemId: row.querySelector('[name="itemId"]').value,
          orderLineId: row.querySelector('[name="orderLineId"]').value,
          trackingNumber: row.querySelector('[name="trackingNumber"]').value,
          quantity: row.querySelector('[name="quantity"]').value,
          unitRate: row.querySelector('[name="unitRate"]').value,
          discount: row.querySelector('[name="discount"]').value || '0'
        }))
      };
      try {
        state.workspace = input.id
          ? await window.ledgerDesk.updateTaxInvoice(input)
          : await window.ledgerDesk.createTaxInvoice(input);
        state.taxInvoiceVoucher = null;
        state.invoiceDraft = null;
        state.view = input.id ? 'vouchers' : 'invoiceEntry';
        if (!input.id) {
          state.invoiceDraft = { id: '', type: input.type, date: input.date, dueDate: input.dueDate, partyId: '', placeOfSupplyCode: state.workspace.activeCompany?.state_code || '', narration: '', lines: [{}] };
        }
        render();
        notify(input.id ? 'Tax invoice updated.' : 'Tax invoice accepted and posted.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'screen-voucher-form') {
      event.preventDefault();
      const form = event.target;
      const lines = $$('.tally-vch-line', $('#screen-vch-lines')).map((line) => ({
        ledgerId: line.querySelector('[name="ledgerId"]').value,
        costCentreId: line.querySelector('[name="costCentreId"]')?.value || null,
        debit: line.querySelector('[name="debit"]').value || '0',
        credit: line.querySelector('[name="credit"]').value || '0'
      }));
      try {
        const input = {
          id: form.elements.id.value,
          type: form.elements.type.value,
          date: form.elements.date.value,
          narration: form.elements.narration.value,
          lines
        };
        state.workspace = input.id
          ? await window.ledgerDesk.updateVoucher(input)
          : await window.ledgerDesk.createVoucher(input);
        state.voucherDraft = null;
        state.view = input.id ? 'vouchers' : 'voucherEntry';
        if (!input.id) {
          state.voucherDraft = { id: '', type: input.type, date: input.date, narration: '', lines: [{}, {}] };
        }
        render();
        notify(input.id ? 'Voucher updated.' : 'Voucher accepted and posted.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'calc-form') {
      event.preventDefault();
      const input = $('#calc-input');
      const expr = input.value.trim();
      if (!expr) return;
      try {
        const result = evaluateCalcExpression(expr);
        const formatted = Number.isInteger(result) ? String(result) : result.toFixed(4).replace(/\.?0+$/, '');
        state.calcHistory.push({ expr, formatted });
        if (state.calcHistory.length > 20) state.calcHistory.shift();
        $('#calc-history').innerHTML = state.calcHistory.map((item) => '<div class="calc-entry"><span>' + escapeHtml(item.expr) + '</span><strong>= ' + escapeHtml(item.formatted) + '</strong></div>').join('');
        $('#calc-history').scrollTop = $('#calc-history').scrollHeight;
        input.value = '';
      } catch (error) { notify(error.message); }
      return;
    }
    if (event.target.id === 'monthly-summary-form') {
      event.preventDefault();
      refreshMonthlySummary(event.target.elements.ledgerId.value);
      return;
    }
    if (event.target.id === 'stock-journal-form') {
      event.preventDefault();
      await saveStockJournal(event);
    }
    if (event.target.id === 'comp-trial-form') {
      event.preventDefault();
      const f = event.target;
      await refreshComparativeTrial(f.elements.fromA.value, f.elements.toA.value, f.elements.fromB.value, f.elements.toB.value);
    }
    if (event.target.id === 'comp-pl-form') {
      event.preventDefault();
      const f = event.target;
      await refreshComparativePL(f.elements.fromA.value, f.elements.toA.value, f.elements.fromB.value, f.elements.toB.value);
    }
    if (event.target.id === 'cost-centre-report-form') {
      event.preventDefault();
      await refreshCostCentreReport(event.target.elements.from.value, event.target.elements.to.value);
    }
    if (event.target.id === 'voucher-search-form') {
      event.preventDefault();
      const f = event.target;
      try {
        state.searchResults = await window.ledgerDesk.searchVouchers({
          query: f.elements.query.value, type: f.elements.type.value,
          from: f.elements.from.value, to: f.elements.to.value,
          minAmount: f.elements.minAmount.value, maxAmount: f.elements.maxAmount.value
        });
        render();
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'cost-centre-form') {
      event.preventDefault();
      const f = event.target;
      try {
        const input = { id: f.elements.id.value, name: f.elements.name.value, parentId: f.elements.parentId.value || null };
        state.workspace = input.id ? await window.ledgerDesk.updateCostCentre(input) : await window.ledgerDesk.createCostCentre(input);
        $('#cost-centre-dialog').close();
        state.view = 'costCentres';
        render();
        notify(input.id ? 'Cost centre updated.' : 'Cost centre added.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'budget-form') {
      event.preventDefault();
      const f = event.target;
      try {
        state.workspace = await window.ledgerDesk.createBudget({
          name: f.elements.name.value, ledgerId: f.elements.ledgerId.value,
          costCentreId: f.elements.costCentreId.value || null,
          periodFrom: f.elements.periodFrom.value, periodTo: f.elements.periodTo.value,
          amount: f.elements.amount.value
        });
        $('#budget-dialog').close();
        await refreshBudgetReport();
        state.view = 'budgets';
        render();
        notify('Budget created.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'currency-form') {
      event.preventDefault();
      const f = event.target;
      try {
        state.workspace = await window.ledgerDesk.createCurrency({
          code: f.elements.code.value, name: f.elements.name.value,
          symbol: f.elements.symbol.value, decimalPlaces: Number(f.elements.decimalPlaces.value),
          exchangeRate: f.elements.exchangeRate.value
        });
        $('#currency-dialog').close();
        state.view = 'currencies';
        render();
        notify('Currency added.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'stock-group-form') {
      event.preventDefault();
      const f = event.target;
      try {
        const input = { id: f.elements.id.value, name: f.elements.name.value, parentId: f.elements.parentId.value || null };
        state.workspace = input.id ? await window.ledgerDesk.updateStockGroup(input) : await window.ledgerDesk.createStockGroup(input);
        $('#stock-group-dialog').close();
        state.view = 'stockGroups';
        render();
        notify(input.id ? 'Stock group updated.' : 'Stock group added.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'recurring-form') {
      event.preventDefault();
      const f = event.target;
      const lines = $$('.voucher-line', $('#recurring-lines')).map((line) => ({
        ledgerId: line.querySelector('[name="ledgerId"]').value,
        costCentreId: line.querySelector('[name="costCentreId"]')?.value || null,
        debit: line.querySelector('[name="debit"]').value || '0',
        credit: line.querySelector('[name="credit"]').value || '0'
      }));
      try {
        state.workspace = await window.ledgerDesk.createRecurringTemplate({
          name: f.elements.name.value, voucherType: f.elements.voucherType.value,
          frequency: f.elements.frequency.value, nextDueDate: f.elements.nextDueDate.value,
          narration: f.elements.narration.value, lines
        });
        $('#recurring-dialog').close();
        state.view = 'recurring';
        render();
        notify('Recurring template saved.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'numbering-form') {
      event.preventDefault();
      const f = event.target;
      try {
        state.workspace = await window.ledgerDesk.updateVoucherNumbering({
          voucherType: f.elements.voucherType.value, prefix: f.elements.prefix.value,
          nextNumber: Number(f.elements.nextNumber.value)
        });
        $('#numbering-dialog').close();
        state.view = 'numbering';
        render();
        notify('Voucher numbering updated.');
      } catch (error) { notify(error.message); }
    }
    if (event.target.id === 'date-dialog-form') {
      event.preventDefault();
      const date = event.target.elements.date.value;
      if (state.workspace.activeCompany && date < state.workspace.activeCompany.books_start_date) {
        return notify('The current date cannot be before the company books starting date.');
      }
      state.currentDate = date;
      $('#date-dialog').close();
      render();
      notify('Current date set to ' + formatDate(date) + '.');
    }
    if (event.target.id === 'period-dialog-form') {
      event.preventDefault();
      const from = event.target.elements.from.value;
      const to = event.target.elements.to.value;
      if (from > to) return notify('The start date must be on or before the end date.');
      if (state.workspace.activeCompany && from < state.workspace.activeCompany.books_start_date) {
        return notify('Period cannot start before the company books starting date.');
      }
      state.booksFrom = from;
      state.booksTo = to;
      state.booksTab = 'dayBook';
      state.booksData = null;
      state.view = 'books';
      $('#period-dialog').close();
      render();
      refreshBooks(from, to);
    }
    if (event.target.id === 'currency-rate-form') {
      event.preventDefault();
      const f = event.target;
      try {
        state.workspace = await window.ledgerDesk.updateCurrencyDetails({
          id: f.elements.id.value,
          name: f.elements.name.value,
          symbol: f.elements.symbol.value,
          decimalPlaces: Number(f.elements.decimalPlaces.value),
          exchangeRate: f.elements.rate.value
        });
        $('#currency-rate-dialog').close();
        render();
        notify('Currency updated.');
      } catch (error) { notify(error.message); }
    }
  });
  document.addEventListener('input', (event) => {
    if (event.target.id === 'currency-search') {
      const pos = event.target.selectionStart || 0;
      state.currencyQuery = event.target.value;
      render();
      const input = $('#currency-search');
      if (input) {
        input.focus();
        input.setSelectionRange(pos, pos);
      }
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.altKey && event.key.toLocaleLowerCase() === 'g') {
      event.preventDefault();
      openGoTo();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'a' && !$$('dialog[open]').length) {
      if (state.view === 'voucherEntry') {
        event.preventDefault();
        $('#screen-voucher-form')?.requestSubmit();
        return;
      }
      if (state.view === 'invoiceEntry') {
        event.preventDefault();
        $('#screen-invoice-form')?.requestSubmit();
        return;
      }
    }
    if (event.key === 'Enter' && !event.shiftKey && !$$('dialog[open]').length && (state.view === 'voucherEntry' || state.view === 'invoiceEntry')) {
      const target = event.target;
      if (target && ['INPUT', 'SELECT'].includes(target.tagName) && target.type !== 'submit' && target.type !== 'button') {
        const form = target.closest('.tally-voucher-screen');
        if (form) {
          const focusables = $$('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button[type="submit"]', form);
          const idx = focusables.indexOf(target);
          if (idx >= 0 && idx + 1 < focusables.length) {
            event.preventDefault();
            focusables[idx + 1].focus();
            return;
          }
        }
      }
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'n' && !$$('dialog[open]').length) {
      event.preventDefault();
      toggleCalculator();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'f') {
      event.preventDefault();
      navigateGoTo('voucher-search');
      return;
    }
    if (event.altKey && event.key === 'F4') {
      event.preventDefault();
      navigateGoTo('cost-centres');
      return;
    }
    if (event.altKey && event.key === 'F5') {
      event.preventDefault();
      navigateGoTo('budgets');
      return;
    }
    if (event.altKey && event.key === 'F7') {
      event.preventDefault();
      openStockJournalDialog();
      return;
    }
    if ($('#go-to-dialog').open && ['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) {
      const results = $$('.go-to-result', $('#go-to-results'));
      if (!results.length) return;
      event.preventDefault();
      const current = results.indexOf(document.activeElement.closest?.('.go-to-result'));
      if (event.key === 'Enter') return (current < 0 ? results[0] : results[current]).click();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const next = current < 0 ? (direction > 0 ? 0 : results.length - 1) : (current + direction + results.length) % results.length;
      results[next].focus();
      return;
    }
    if (event.key === 'Escape' && !$$('dialog[open]').length) {
      state.view = 'overview';
      render();
      return;
    }
    if (!$$('dialog[open]').length && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      const menuItems = $$('.tally-menu-item', $('#view'));
      if (menuItems.length) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const idx = menuItems.findIndex((el) => el.classList.contains('selected'));
          const next = idx < 0 ? 0 : (idx + (event.key === 'ArrowDown' ? 1 : -1) + menuItems.length) % menuItems.length;
          menuItems.forEach((el) => el.classList.remove('selected'));
          menuItems[next].classList.add('selected');
          menuItems[next].scrollIntoView({ block: 'nearest' });
          return;
        }
        if (event.key === 'Enter') {
          const selected = $('.tally-menu-item.selected', $('#view'));
          if (selected) {
            event.preventDefault();
            selected.click();
            return;
          }
        }
        if (!event.altKey && !event.ctrlKey && !event.metaKey && event.key.length === 1) {
          const key = event.key.toLowerCase();
          const match = menuItems.find((el) => el.dataset.hotkey === key);
          if (match) {
            event.preventDefault();
            match.click();
            return;
          }
        }
      }
    }
    const keyActions = {
      F1: 'help', F2: 'date', F3: 'company', F4: 'voucher:Contra', F5: 'voucher:Payment',
      F6: 'voucher:Receipt', F7: 'voucher:Journal', F8: 'invoice:Sales', F9: 'invoice:Purchase',
      F10: 'voucher:Journal', F11: 'features', F12: 'configure'
    };
    if (event.key === 'F2' && event.altKey) {
      event.preventDefault();
      runShortcut('period');
      return;
    }
    if (event.key === 'F3' && event.altKey) {
      event.preventDefault();
      openDialog('company-dialog');
      return;
    }
    if (keyActions[event.key] && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      runShortcut(keyActions[event.key]);
    }
  });
}

function openVoucherType(type) {
  if (!state.workspace?.activeCompany) return notify('Create or select a company first.');
  state.voucherDraft = {
    id: '',
    type: type || 'Payment',
    date: state.currentDate || localDateToday(),
    narration: '',
    lines: [{}, {}]
  };
  state.view = 'voucherEntry';
  render();
}

function runShortcut(action) {
  if (action === 'help') return $('#help-dialog').showModal();
  if (action === 'date') {
    const activeDialog = $('dialog[open]');
    const dateField = activeDialog?.querySelector('input[type=\"date\"]');
    if (dateField) return dateField.focus();
    const form = $('#date-dialog-form');
    form.elements.date.value = state.currentDate || localDateToday();
    $('#date-dialog').showModal();
    return;
  }
  if (action === 'period') {
    if (!state.workspace.activeCompany) return notify('Create a company before choosing a period.');
    const form = $('#period-dialog-form');
    form.elements.from.value = state.booksFrom || state.workspace.activeCompany.books_start_date;
    form.elements.to.value = state.booksTo || state.currentDate || localDateToday();
    $('#period-dialog').showModal();
    return;
  }
  if (action === 'company') {
    if (!state.workspace.activeCompany) return openDialog('company-dialog');
    const select = $('#company-menu-select');
    select.innerHTML = (state.workspace.companies || []).map((c) => '<option value="' + escapeHtml(c.id) + '"' + (c.id === state.workspace.activeCompany.id ? ' selected' : '') + '>' + escapeHtml(c.name) + '</option>').join('');
    $('#company-menu-dialog').showModal();
    return;
  }
  if (action === 'features') {
    if (!state.workspace.activeCompany) return notify('Create or select a company first.');
    state.view = 'features'; return render();
  }
  if (action === 'configure') {
    if (!state.workspace.activeCompany) return notify('Create or select a company first.');
    state.view = 'numbering'; render(); return notify('Configure voucher numbering series.');
  }
  if (action === 'stock-journal') return openStockJournalDialog();
  if (action === 'cost-centres') return navigateGoTo('cost-centres');
  if (action === 'budgets') return navigateGoTo('budgets');
  if (action.startsWith('voucher:')) {
    if (!state.workspace.activeCompany) return notify('Create or select a company first.');
    return openVoucherType(action.slice('voucher:'.length));
  }
  if (action.startsWith('invoice:')) {
    if (!state.workspace.activeCompany) return notify('Create or select a company first.');
    return openTaxInvoice(action.slice('invoice:'.length));
  }
}

async function saveCompanyGST(event) {
  event.preventDefault();
  const form = event.target;
  try {
    state.workspace = await window.ledgerDesk.updateCompanyGST({
      stateCode: form.elements.stateCode.value,
      registrationType: form.elements.registrationType.value,
      gstin: form.elements.gstin.value,
      address: form.elements.address.value
    });
    render();
    notify('Company GST details saved.');
  } catch (error) { notify(error.message); }
}

async function saveParty(event) {
  const form = event.target;
  const input = {
    id: form.elements.id.value, name: form.elements.name.value, role: form.elements.role.value,
    registrationType: form.elements.registrationType.value, stateCode: form.elements.stateCode.value,
    gstin: form.elements.gstin.value, address: form.elements.address.value, creditDays: form.elements.creditDays.value
  };
  try {
    state.workspace = input.id ? await window.ledgerDesk.updateParty(input) : await window.ledgerDesk.createParty(input);
    $('#party-dialog').close();
    state.view = 'masters'; state.masterTab = 'parties'; render();
    notify(input.id ? 'Party updated.' : 'Party added with its account ledger.');
  } catch (error) { notify(error.message); }
}

async function saveItem(event) {
  const form = event.target;
  const input = {
    id: form.elements.id.value, name: form.elements.name.value, kind: form.elements.kind.value,
    hsnSac: form.elements.hsnSac.value, unit: form.elements.unit.value,
    gstRate: form.elements.gstRate.value, unitRate: form.elements.unitRate.value,
    openingQuantity: form.elements.openingQuantity.value || '0',
    openingValue: form.elements.openingValue.value || '0',
    reorderQuantity: form.elements.reorderQuantity.value || '0',
    stockGroupId: form.elements.stockGroupId.value || null
  };
  try {
    state.workspace = input.id ? await window.ledgerDesk.updateItem(input) : await window.ledgerDesk.createItem(input);
    $('#item-dialog').close();
    state.view = 'masters'; state.masterTab = 'items'; render();
    notify(input.id ? 'Item or service updated.' : 'Item or service added.');
  } catch (error) { notify(error.message); }
}

async function saveStockJournal(event) {
  const form = event.target;
  const input = {
    id: form.elements.id.value,
    date: form.elements.date.value,
    narration: form.elements.narration.value,
    lines: $$('.stock-journal-line', $('#stock-journal-lines')).map((line) => ({
      itemId: line.querySelector('[name="itemId"]').value,
      direction: line.querySelector('[name="direction"]').value,
      quantity: line.querySelector('[name="quantity"]').value,
      unitRate: line.querySelector('[name="unitRate"]').value
    }))
  };
  try {
    state.workspace = input.id
      ? await window.ledgerDesk.updateStockJournal(input)
      : await window.ledgerDesk.createStockJournal(input);
    $('#stock-journal-dialog').close();
    state.view = 'vouchers';
    render();
    notify(input.id ? 'Stock Journal updated and inventory value recalculated.' : 'Stock Journal saved and inventory updated.');
  } catch (error) { notify(error.message); }
}

async function saveTaxInvoice(event) {
  const form = event.target;
  const input = {
    id: form.elements.id.value, type: form.elements.type.value, date: form.elements.date.value, dueDate: form.elements.dueDate.value,
    partyId: form.elements.partyId.value, placeOfSupplyCode: form.elements.placeOfSupplyCode.value,
    narration: form.elements.narration.value,
    lines: $$('.invoice-line', $('#tax-invoice-lines')).map((row) => ({
      itemId: row.querySelector('[name=\"itemId\"]').value,
      orderLineId: row.querySelector('[name=\"orderLineId\"]').value,
      trackingNumber: row.querySelector('[name=\"trackingNumber\"]').value,
      quantity: row.querySelector('[name=\"quantity\"]').value,
      unitRate: row.querySelector('[name=\"unitRate\"]').value,
      discount: row.querySelector('[name=\"discount\"]').value || '0'
    }))
  };
  try {
    state.workspace = input.id
      ? await window.ledgerDesk.updateTaxInvoice(input)
      : await window.ledgerDesk.createTaxInvoice(input);
    $('#tax-invoice-dialog').close();
    state.taxInvoiceVoucher = null;
    state.view = 'vouchers';
    render();
    notify(input.id ? 'Tax invoice updated and accounting entries rebalanced.' : 'Tax invoice posted with balanced accounting entries.');
  } catch (error) { notify(error.message); }
}

function openSettlementDialog(billId) {
  const bill = (state.workspace.openBills || []).find((entry) => entry.id === billId);
  if (!bill) return notify('That bill is already settled or unavailable.');
  const form = $('#settlement-form');
  form.reset();
  form.elements.billVoucherId.value = bill.id;
  form.elements.date.value = state.currentDate || localDateToday();
  form.elements.amount.value = minorToInput(bill.outstanding_minor);
  const cashLedgers = state.workspace.ledgers.filter((ledger) => ['Cash-in-Hand', 'Bank Accounts'].includes(ledger.group_name));
  form.elements.cashLedgerId.innerHTML = cashLedgers.map((ledger) => '<option value=\"' + escapeHtml(ledger.id) + '\">' + escapeHtml(ledger.name) + '</option>').join('');
  const defaultLedger = cashLedgers.find((ledger) => ledger.name === 'Cash') || cashLedgers[0];
  form.elements.cashLedgerId.value = defaultLedger?.id || '';
  const isReceivable = bill.type === 'Sales';
  $('#settlement-title').textContent = isReceivable ? 'Record receipt' : 'Record payment';
  $('#settlement-bill-info').textContent = bill.party_name + ' · Bill #' + String(bill.number).padStart(4, '0') + ' · Balance ' + inrFromMinor(bill.outstanding_minor);
  $('#settlement-save').textContent = isReceivable ? 'Record receipt' : 'Record payment';
  $('#settlement-dialog').showModal();
}

async function saveBillSettlement(event) {
  event.preventDefault();
  const form = event.target;
  try {
    state.workspace = await window.ledgerDesk.settleBill({
      billVoucherId: form.elements.billVoucherId.value,
      date: form.elements.date.value,
      cashLedgerId: form.elements.cashLedgerId.value,
      amount: form.elements.amount.value
    });
    $('#settlement-dialog').close();
    render();
    notify('Receipt or payment posted and allocated to the bill.');
  } catch (error) { notify(error.message); }
}

function renderAuthGate() {
  let gate = $('#auth-gate');
  if (!gate) {
    gate = document.createElement('div');
    gate.id = 'auth-gate';
    gate.className = 'auth-gate';
    document.body.appendChild(gate);
  }
  gate.hidden = false;
  const isSignUp = state.authMode === 'signup';
  const msgHtml = state.authMessage
    ? '<div class="auth-message' + (state.authMessage.type === 'info' ? ' info' : '') + '">' + escapeHtml(state.authMessage.text) + '</div>'
    : '';
  gate.innerHTML =
    '<div class="auth-card">' +
      '<div class="auth-brand">' +
        '<span class="auth-brand-mark">L</span>' +
        '<div><h1>LedgerDesk</h1><p>Sign in with Email or Apple to continue</p></div>' +
      '</div>' +
      '<div class="auth-tabs">' +
        '<button type="button" class="auth-tab-btn' + (!isSignUp ? ' active' : '') + '" data-action="auth-mode" data-mode="signin">Email Sign In</button>' +
        '<button type="button" class="auth-tab-btn' + (isSignUp ? ' active' : '') + '" data-action="auth-mode" data-mode="signup">Create Account</button>' +
      '</div>' +
      msgHtml +
      '<form id="auth-email-form" class="auth-form">' +
        (isSignUp ? '<label>Full Name<input id="auth-name-input" name="displayName" type="text" placeholder="Your name"></label>' : '') +
        '<label>Email Address<input id="auth-email-input" name="email" type="email" required placeholder="you@example.com"></label>' +
        '<label>Password<input id="auth-password-input" name="password" type="password" required minlength="6" placeholder="••••••••"></label>' +
        (!isSignUp ? '<button type="button" class="auth-reset-btn" data-action="auth-reset-password">Forgot password?</button>' : '') +
        '<button type="submit" class="auth-submit-btn" ' + (state.authBusy ? 'disabled' : '') + '>' + (state.authBusy ? 'Please wait…' : (isSignUp ? 'Create Account with Email' : 'Sign In with Email')) + '</button>' +
      '</form>' +
      '<div class="auth-divider"><span>or</span></div>' +
      '<button type="button" class="auth-apple-btn" data-action="auth-apple" ' + (state.authBusy ? 'disabled' : '') + '>' +
        '<span></span><span>Continue with Apple</span>' +
      '</button>' +
    '</div>';

  const form = $('#auth-email-form', gate);
  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (state.authBusy) return;
      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;
      const displayName = form.elements.displayName?.value?.trim() || '';
      state.authBusy = true;
      state.authMessage = null;
      renderAuthGate();
      try {
        state.authSession = isSignUp
          ? await window.ledgerDesk.signUpEmail({ email, password, displayName })
          : await window.ledgerDesk.signInEmail({ email, password });
        state.authBusy = false;
        state.authMessage = null;
        render();
        notify('Signed in as ' + (state.authSession.email || state.authSession.displayName));
      } catch (err) {
        state.authBusy = false;
        state.authMessage = { type: 'error', text: err.message };
        renderAuthGate();
      }
    });
  }
}

async function start() {
  const splash = $('#app-splash');
  if (splash) {
    setTimeout(() => {
      splash.classList.add('splash-exit');
      setTimeout(() => splash.remove(), 500);
    }, 2400);
  }
  bindEvents();
  window.ledgerDesk.onWorkspaceUpdated?.((workspace) => {
    if (workspace) {
      state.workspace = workspace;
      render();
      notify('Synced new voucher from mobile app.');
    }
  });
  window.ledgerDesk.onSyncDevicesUpdated?.((info) => {
    if (info) {
      state.syncInfo = info;
      if (state.view === 'syncCenter' || state.view === 'overview') render();
    }
  });
  try {
    state.authSession = await window.ledgerDesk.getAuthSession?.();
    state.workspace = await window.ledgerDesk.loadWorkspace();
    const syncInfo = await window.ledgerDesk.getSyncInfo?.();
    state.syncInfo = syncInfo || null;
    if (syncInfo?.listening && syncInfo.addresses?.length) {
      const statusRight = $('.status-bar > span:last-child');
      if (statusRight) statusRight.textContent = 'SYNC: ' + syncInfo.addresses[0] + ':' + syncInfo.port + ' · LEDGERDESK 1.3.0';
    }
    render();
    autoSyncCurrencies();
    setInterval(() => autoSyncCurrencies(), 5 * 60 * 1000);
  } catch (error) {
    $('#view').innerHTML = '<section class=\"empty-state\"><div class=\"empty-mark\">!</div><h1>Could not open your workspace</h1><p>' + escapeHtml(error.message) + '</p></section>';
  }
}

async function autoSyncCurrencies() {
  if (!state.workspace?.activeCompany || !window.ledgerDesk?.syncLiveCurrencies) return;
  try {
    const res = await window.ledgerDesk.syncLiveCurrencies();
    if (res && res.workspace) {
      state.workspace = res.workspace;
      state.lastCurrencySync = res;
      if (state.view === 'overview' || state.view === 'currencies') render();
    }
  } catch (_e) {
    // Silent background fallback if offline
  }
}

start();
