# LedgerDesk roadmap

LedgerDesk is an independent project. This roadmap uses TallyPrime's public Release 7.2 material as a feature reference; it is not based on TallyPrime source code or a REA inspection of a TallyPrime binary.

## Phase 1 — Accounting foundation

Status: implemented in 0.2.0

- Local company workspaces, INR defaults, and an April financial-year start.
- Books-start dates, starter ledgers, user-created ledgers, and balanced opening balances.
- Balanced double-entry journal, payment, receipt, sales, purchase, contra, credit note, and debit note vouchers.
- Voucher editing/cancellation with a retained event history.
- Recent voucher register, trial balance, current-financial-year profit and loss, basic balance sheet, SQLite storage, backup, and voucher CSV export.
- macOS arm64/x64 and Windows x64 ZIP packaging.

## Phase 2 — Core bookkeeping

Status: in progress

Implemented in 0.3.0–0.8.0:

- Date-range day book with posted totals and cancelled entries visible for review.
- Account-ledger statement with brought-forward balance, dated activity, running balance, and posted-period totals.
- Party masters that create receivable/payable ledgers.
- Party credit periods, invoice due dates, bill-specific partial settlements, and receivable/payable ageing by due date.
- Cash/Bank Book with cash and bank ledger drill-down, opening/closing balance, receipts, payments, and cancelled-entry visibility.
- Monthly cash-flow summary with period filters and reconciled cash/bank net movement.
- Searchable Alt+G navigation across the implemented reports, masters, books, and voucher workflows.

Version 1.0.0 adds mapped bank statement CSV import, duplicate suppression, exact date-and-amount auto-matching, manual equal-amount matching, unlinking, and voucher history. XLS/PDF import, partial or multi-entry reconciliation, and voucher creation from bank rows remain planned.

Version 1.3.0 adds voucher numbering series, cost centres with line allocation and reporting, budgets and variance reporting, comparative Trial Balance and Profit & Loss, currency master, stock groups, recurring voucher templates, and voucher search.

- On-account references, credit limits, and interest calculation.
- Cash-flow projection and overdraft limits.
- Expanded audit history.
- Costing methods beyond Average Cost (FIFO, LIFO), physical stock counts, and godowns/locations.

## Phase 3 — Sales, purchasing, and inventory

In progress: item/service masters and basic printed sales/purchase tax invoices are included in 0.4.0. Version 0.5.0 added opening quantities and invoice movements. Version 0.9.0 adds opening stock values, Average Cost valuation, and inventory-only Stock Journal increases/decreases. Version 1.1.0 adds sales and purchase orders with due dates, separate numbering, open quantities/value, cancellation, and partial invoice fulfillment. Version 1.2.0 adds Delivery Notes and Receipt Notes linked to orders or entered independently, with tracking numbers to connect inventory movements to invoices. These notes update stock but do not post to ledgers. FIFO, physical stock counts, and locations remain planned.

- Stock groups, locations, batches, serial numbers, price lists, and costing methods beyond Average Cost.
- Returns, order amendments, partial cancellations, pre-close, and invoice/order document print layouts.
- Order amendments, partial cancellations, and pre-close of quantities no longer required.
- Quotations, order print layouts, and document exports.
- Physical stock count vouchers, stock transfers, stock movement and profitability reports.

## Phase 4 — India tax workflows

In progress: 0.4.0 adds company and party GST details, HSN/SAC item rates, place of supply, CGST/SGST and IGST calculation, ledger posting, a basic GST summary, invoice snapshots, and a print layout. No filing output is included.

- GST summaries and return-oriented exports, including GSTR-1, GSTR-3B, and GSTR-9 preparation.
- E-invoice and e-way bill workflows with a separately configured government service connection.
- TDS/TCS sections, party classifications, deductions, challans, and current FVU-compatible return exports.

Implement each compliance area against current official specifications before presenting it as filing-ready.

## Phase 5 — Payroll and banking

- Employee, attendance, pay structure, payroll vouchers, payslips, and payroll registers.
- India payroll deductions and statutory outputs based on current rules.
- Connected bank feeds, payment files, and cheque management.

## Phase 6 — Data exchange and collaboration

- CSV import templates and validation, including migration from other accounting systems.
- Restore and recovery flows, user roles, company access controls, and multi-user operation.
- Optional remote sync and branch consolidation with conflict handling.
- Signed and notarized macOS distribution, signed Windows distribution, and upgrade migration.

## Reference material

- [TallyPrime downloads and current release](https://tallysolutions.com/download/)
- [TallyPrime Release 7.2 notes](https://help.tallysolutions.com/release-notes-tallyprime-7-2/)
- [TallyPrime feature guide](https://help.tallysolutions.com/tallyprime-get-started/)
- [TallyPrime costing methods](https://help.tallysolutions.com/costing-methods/)
- [TallyPrime inventory vouchers](https://help.tallysolutions.com/inventory-vouchers-tallyprime/)
- [TallyPrime bank statement import](https://help.tallysolutions.com/bank-statement/)
- [TallyPrime auto-reconciliation](https://help.tallysolutions.com/auto-bank-reconciliation/)
