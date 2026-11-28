# LedgerDesk

LedgerDesk is an independent, local-first educational accounting application for **macOS (Apple Silicon & Intel)**, **Windows**, and **Android**. Its Gateway screen and shortcut navigation follow the structure of publicly documented TallyPrime screens so learners can recognize the workflow. It uses original code, styling, and assets; it does not copy TallyPrime branding or product assets.

## Download (All 4 Devices)

Prebuilt installers and packages are published on the [**GitHub Releases**](https://github.com/Sriram2010-Coder/ledgerdesk/releases) page:

| Device / Platform | Architecture | Package File | How to Run |
|---|---|---|---|
| **macOS (M-Series / Apple Silicon)** | `arm64` | `LedgerDesk-darwin-arm64-*.zip` | Unzip and open `LedgerDesk.app` |
| **macOS (Intel)** | `x64` | `LedgerDesk-darwin-x64-*.zip` | Unzip and open `LedgerDesk.app` |
| **Windows (64-bit)** | `x64` | `LedgerDesk-win32-x64-*.zip` | Unzip and run `LedgerDesk.exe` |
| **Android (Mobile)** | Universal | `app-debug.apk` | Install the APK on Android 8.0+ |

> **Android ↔ Desktop Interlink:** LedgerDesk Mobile (`android/`) shares the same SQLite schema and syncs directly with LedgerDesk Desktop over local Wi-Fi (port `4789`) or via `.sqlite` backup import/export.

## Current build

Version 1.3.0 builds on 1.2.0 and adds:

- **Voucher numbering series** with configurable type-specific prefixes (`JRN`, `PMT`, `RCT`, `SAL`, `PUR`, `CNT`, `CRN`, `DRN`, `SJ`) and independent sequence counters.
- **Cost centres** with hierarchical parent/child support, per-line voucher allocation, and a dated Cost Centre Report.
- **Budgets & variance reporting** per ledger (and optional cost centre) over custom periods, comparing budgeted targets against posted actuals.
- **Comparative Trial Balance & Comparative Profit & Loss** for side-by-side period comparisons with variance highlighting.
- **Currency master** (jurisdiction-neutral multi-currency foundation) with ISO codes, symbols, decimal places, and exchange rates.
- **Stock groups** for hierarchical categorization of inventory items.
- **Recurring voucher templates** (`Daily`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`) with one-click due-voucher posting.
- **Voucher search** (`Ctrl+F` / `Cmd+F`) across narration, voucher code/number, type, date range, and amount range.

Version 1.2.0 includes:

- A date-range day book with posted totals and cancelled-entry visibility.
- Account-ledger statements with brought-forward balances, transaction rows, and running balances.
- Cash/Bank Book with ledger selection, chronological receipts/payments, opening and closing balances, and cancelled-entry visibility.
- A monthly cash-flow summary with date filters, external receipts/payments, net movement, and closing cash/bank balance.
- Multiple local company workspaces with an India (INR) default and an April financial-year start.
- A books-start date and balanced opening balances through an opening adjustment ledger.
- A starter chart of accounts, plus custom ledgers.
- A Gateway-style learning screen with company, date, period, menu, and function-key navigation.
- An Alt+G Go To palette for searching and opening reports, masters, books, and voucher tasks.
- Journal, payment, receipt, sales, purchase, contra, credit note, and debit note vouchers.
- Debit and credit validation in paise before a voucher is posted.
- Voucher editing and cancellation with a retained event history; cancelled entries remain visible and do not affect posted balances.
- Recent voucher register, trial balance, current-financial-year profit and loss, and a basic balance sheet.
- SQLite-format local storage, a user-selected database backup, and voucher-line CSV export.
- India company GST setup, state-aware party masters, item/service masters with HSN/SAC and GST rates, and tax invoice printing.
- Sales and purchase tax invoices with saved party/company snapshots, intra-state CGST/SGST or inter-state IGST calculations, balanced ledger posting, invoice history, and a basic posted-invoice GST summary.
- Goods opening quantities and values, reorder levels, and Average Cost stock valuation from posted tax invoices.
- Stock Journal increases and decreases with item valuation, edit/cancel history, and voucher CSV export.
- Bank statement CSV import with column mapping, duplicate suppression, exact date-and-amount auto-matching, manual exact-amount reconciliation, unlinking, and voucher history.
- Party credit periods, invoice due dates, bill-wise partial receipts/payments, and receivable/payable aging by due date.
- Sales and purchase order vouchers with separate numbering, saved party and item terms, due dates, pending-value tracking, and cancellation.
- Partial invoice fulfillment linked to order lines, with checks against duplicate or over-billed quantities.
- Delivery Notes and Receipt Notes for goods movement, linked to sales or purchase orders with tracking numbers. These update stock without ledger postings; matching invoice tracking numbers prevent the same movement from being counted twice.

Imported statements are stored as bank data and do not create accounting vouchers. This educational preview supports one-to-one matches with equal amounts; it does not yet support bank-specific file templates, XLS/PDF statements, partial or multi-entry matching, voucher creation from statement rows, live bank feeds, or payment files. GST returns, e-invoicing, e-way bills, TDS/TCS, payroll, additional costing methods, physical stock counts, godowns and transfer vouchers, bank-specific automation, advanced reports, voucher numbering controls, and multi-user sync remain on the roadmap. The cash-flow summary is a basic educational report, and the GST summary is not a statutory return or filing workflow.
Order amendments, partial cancellations or pre-close, returns, and order print layouts are not included yet. Use the same party, item, and tracking number on an invoice and its note to connect their stock movement. Untracked invoices record stock directly; this educational build does not yet provide a guided shipment-matching register for standalone documents.

See ROADMAP.md for the planned feature sequence and current status.

## Run locally

Requires Node.js and npm. From this directory, run:

    npm install
    npm start

The database is stored in the operating system's app-data folder. Use **Data → Back up company data** to save a portable SQLite copy.

## Package for desktop

    npm run make:mac
    npm run make:mac:arm64
    npm run make:mac:x64
    npm run make:win

The macOS builds create app-bundle ZIPs: make:mac targets the host architecture, and make:mac:x64 targets Intel Macs. The Windows x64 archive can be built on macOS or Windows. Electron 45 requires macOS 13 or later and Windows 10 or later ([platform notes](https://www.electronjs.org/docs/latest/breaking-changes)). Installers, macOS notarization, and Windows code signing are not configured yet. Electron's download cache uses the operating system's temporary directory.

## Product research

The latest public TallyPrime release checked on 28 November 2026 is Release 7.2:

- [TallyPrime downloads](https://tallysolutions.com/download/)
- [Release 7.2 notes](https://help.tallysolutions.com/release-notes-tallyprime-7-2/)
- [TallyPrime feature guide](https://help.tallysolutions.com/tallyprime-get-started/)
- [Record Sales Orders in TallyPrime](https://help.tallysolutions.com/sales-order-tally/)
- [Record Purchase Orders in TallyPrime](https://help.tallysolutions.com/purchase-orders/)
- [Purchase process and pending orders](https://help.tallysolutions.com/purchase-process-in-tallyprime/)
- [Delivery Notes](https://help.tallysolutions.com/delivery-note/)
- [Receipt Notes](https://help.tallysolutions.com/receipt-notes/)
- [Import bank statements in TallyPrime](https://help.tallysolutions.com/bank-statement/)
- [Auto-reconcile transactions in TallyPrime](https://help.tallysolutions.com/auto-bank-reconciliation/)

Packages are produced as macOS arm64, macOS x64, and Windows x64 ZIP archives.

No TallyPrime installer or running instance was supplied, so REA was not used to inspect or extract the proprietary application. This implementation is based on public product documentation and general accounting workflows. Indian statutory features should be added against current official government specifications and validated before use.
