package com.ledgerdesk.mobile.data

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.io.File
import java.time.LocalDate
import java.time.Instant
import java.util.UUID

data class Company(
    val id: String,
    val name: String,
    val currency: String,
    val fiscalStartMonth: Int,
    val booksStartDate: String,
    val stateCode: String
)

data class Ledger(
    val id: String,
    val name: String,
    val groupName: String,
    val openingDebitMinor: Long,
    val openingCreditMinor: Long
)

data class VoucherSummary(
    val id: String,
    val number: Int,
    val voucherCode: String,
    val date: String,
    val type: String,
    val narration: String,
    val status: String,
    val totalMinor: Long
)

data class TrialBalanceRow(
    val id: String,
    val name: String,
    val groupName: String,
    val netMinor: Long,
    val debitMinor: Long,
    val creditMinor: Long
)

data class StatementRow(
    val id: String,
    val name: String,
    val groupName: String,
    val amountMinor: Long
)

data class StockSummaryRow(
    val id: String,
    val name: String,
    val unit: String,
    val onHandMilli: Long,
    val valueMinor: Long
)

data class CurrencyRow(
    val id: String,
    val code: String,
    val name: String,
    val symbol: String,
    val decimalPlaces: Int,
    val isBase: Boolean,
    val exchangeRateBp: Long
)

data class WorkspaceSnapshot(
    val companies: List<Company>,
    val activeCompany: Company?,
    val ledgers: List<Ledger>,
    val recentVouchers: List<VoucherSummary>,
    val trialBalance: List<TrialBalanceRow>,
    val totalDebits: Long,
    val totalCredits: Long,
    val incomeRows: List<StatementRow>,
    val expenseRows: List<StatementRow>,
    val incomeTotalMinor: Long,
    val expenseTotalMinor: Long,
    val netProfitMinor: Long,
    val assetRows: List<StatementRow>,
    val liabilityRows: List<StatementRow>,
    val assetTotalMinor: Long,
    val liabilityTotalMinor: Long,
    val stockSummary: List<StockSummaryRow>,
    val currencies: List<CurrencyRow> = emptyList(),
    val tradingDebitRows: List<StatementRow> = emptyList(),
    val tradingCreditRows: List<StatementRow> = emptyList(),
    val tradingDebitTotalMinor: Long = 0L,
    val tradingCreditTotalMinor: Long = 0L,
    val grossProfitMinor: Long = 0L
)

class LedgerDatabaseHelper(private val context: Context) :
    SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

    companion object {
        const val DB_NAME = "ledgerdesk.sqlite"
        const val DB_VERSION = 1

        private val DEFAULT_LEDGERS = listOf(
            "Cash" to "Cash-in-Hand",
            "Current Account" to "Bank Accounts",
            "Owner Capital" to "Capital Account",
            "Opening Balance Adjustments" to "Capital Account",
            "Sales" to "Sales Accounts",
            "Purchases" to "Purchase Accounts",
            "Sundry Debtors" to "Current Assets",
            "Sundry Creditors" to "Current Liabilities",
            "GST Input Credit" to "Duties & Taxes",
            "GST Output Payable" to "Duties & Taxes",
            "Salary Expense" to "Indirect Expenses",
            "Rent Expense" to "Indirect Expenses"
        )

        private val VOUCHER_PREFIXES = mapOf(
            "Journal" to "JRN",
            "Payment" to "PMT",
            "Receipt" to "RCT",
            "Sales" to "SAL",
            "Purchase" to "PUR",
            "Contra" to "CNT",
            "Credit Note" to "CRN",
            "Debit Note" to "DRN",
            "Stock Journal" to "SJ"
        )

        private val INCOME_GROUPS = setOf("Sales Accounts", "Direct Incomes", "Indirect Incomes")
        private val EXPENSE_GROUPS = setOf("Purchase Accounts", "Direct Expenses", "Indirect Expenses")
    }

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.setForeignKeyConstraintsEnabled(true)
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
        ensureCurrenciesTable(db)
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS companies (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, country TEXT NOT NULL DEFAULT 'IN',
                currency TEXT NOT NULL DEFAULT 'INR', fiscal_start_month INTEGER NOT NULL DEFAULT 4,
                books_start_date TEXT NOT NULL DEFAULT '', state_code TEXT NOT NULL DEFAULT '',
                address TEXT NOT NULL DEFAULT '', gstin TEXT NOT NULL DEFAULT '',
                gst_registration_type TEXT NOT NULL DEFAULT 'Unregistered', created_at TEXT NOT NULL
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS ledgers (
                id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
                name TEXT NOT NULL, group_name TEXT NOT NULL,
                opening_debit_minor INTEGER NOT NULL DEFAULT 0,
                opening_credit_minor INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL, UNIQUE(company_id, name)
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS voucher_numbering (
                id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
                voucher_type TEXT NOT NULL, prefix TEXT NOT NULL,
                next_number INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL,
                UNIQUE(company_id, voucher_type)
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS vouchers (
                id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
                number INTEGER NOT NULL, voucher_code TEXT NOT NULL DEFAULT '',
                date TEXT NOT NULL, due_date TEXT, type TEXT NOT NULL,
                narration TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Posted',
                cancelled_at TEXT, party_id TEXT, place_of_supply_code TEXT,
                seller_snapshot_json TEXT NOT NULL DEFAULT '{}',
                party_snapshot_json TEXT NOT NULL DEFAULT '{}',
                taxable_minor INTEGER NOT NULL DEFAULT 0, tax_minor INTEGER NOT NULL DEFAULT 0,
                total_minor INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
                UNIQUE(company_id, number)
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS voucher_lines (
                id TEXT PRIMARY KEY, voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
                ledger_id TEXT NOT NULL REFERENCES ledgers(id),
                debit_minor INTEGER NOT NULL DEFAULT 0, credit_minor INTEGER NOT NULL DEFAULT 0
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS voucher_events (
                id TEXT PRIMARY KEY, company_id TEXT NOT NULL, voucher_id TEXT NOT NULL,
                event_type TEXT NOT NULL, details_json TEXT NOT NULL DEFAULT '{}', occurred_at TEXT NOT NULL
            )
        """.trimIndent())
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS inventory_items (
                id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
                name TEXT NOT NULL, kind TEXT NOT NULL, hsn_sac TEXT NOT NULL, unit TEXT NOT NULL,
                gst_rate_bp INTEGER NOT NULL DEFAULT 0, unit_rate_minor INTEGER NOT NULL DEFAULT 0,
                opening_quantity_milli INTEGER NOT NULL DEFAULT 0, opening_value_minor INTEGER NOT NULL DEFAULT 0,
                reorder_quantity_milli INTEGER NOT NULL DEFAULT 0, stock_group_id TEXT, created_at TEXT NOT NULL,
                UNIQUE(company_id, name)
            )
        """.trimIndent())
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {}

    fun databaseFile(): File = context.getDatabasePath(DB_NAME)

    fun replaceDatabaseBytes(bytes: ByteArray) {
        close()
        val target = databaseFile()
        target.parentFile?.mkdirs()
        File(target.path + "-wal").delete()
        File(target.path + "-shm").delete()
        File(target.path + "-journal").delete()
        target.writeBytes(bytes)
        StorageBackupManager.backupToSharedStorage(context, bytes)
    }

    fun autoBackupToStorage(): Boolean {
        return runCatching {
            val bytes = exportDatabaseBytes()
            StorageBackupManager.backupToSharedStorage(context, bytes)
        }.getOrDefault(false)
    }

    fun restoreFromStorageIfEmpty(): Boolean {
        val snap = loadWorkspace()
        if (snap.companies.isNotEmpty()) return false
        val bytes = StorageBackupManager.restoreFromSharedStorage(context) ?: return false
        if (bytes.size < 100) return false
        replaceDatabaseBytes(bytes)
        return true
    }

    fun exportDatabaseBytes(): ByteArray {
        close()
        return databaseFile().readBytes()
    }

    fun createCompany(name: String, stateCode: String = "29", fiscalMonth: Int = 4): String {
        val cleanName = name.trim()
        require(cleanName.length >= 2) { "Company name must be at least 2 characters." }
        val db = writableDatabase
        val id = UUID.randomUUID().toString()
        val now = Instant.now().toString()
        val today = LocalDate.now()
        val fy = if (today.monthValue >= fiscalMonth) today.year else today.year - 1
        val booksStart = "%04d-%02d-01".format(fy, fiscalMonth)

        db.beginTransaction()
        try {
            db.execSQL(
                "INSERT INTO companies (id, name, country, currency, fiscal_start_month, books_start_date, state_code, created_at) VALUES (?, ?, 'IN', 'INR', ?, ?, ?, ?)",
                arrayOf(id, cleanName, fiscalMonth, booksStart, stateCode, now)
            )
            for ((ledgerName, groupName) in DEFAULT_LEDGERS) {
                db.execSQL(
                    "INSERT INTO ledgers (id, company_id, name, group_name, created_at) VALUES (?, ?, ?, ?, ?)",
                    arrayOf(UUID.randomUUID().toString(), id, ledgerName, groupName, now)
                )
            }
            for ((vType, prefix) in VOUCHER_PREFIXES) {
                db.execSQL(
                    "INSERT INTO voucher_numbering (id, company_id, voucher_type, prefix, next_number, created_at) VALUES (?, ?, ?, ?, 1, ?)",
                    arrayOf(UUID.randomUUID().toString(), id, vType, prefix, now)
                )
            }
            db.execSQL(
                "INSERT INTO settings (key, value) VALUES ('active_company_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                arrayOf(id)
            )
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        autoBackupToStorage()
        return id
    }

    fun setActiveCompany(companyId: String) {
        writableDatabase.execSQL(
            "INSERT INTO settings (key, value) VALUES ('active_company_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            arrayOf(companyId)
        )
    }

    fun createLedger(companyId: String, name: String, groupName: String, openingMinor: Long, isDebit: Boolean) {
        val cleanName = name.trim()
        require(cleanName.length >= 2) { "Ledger name must be at least 2 characters." }
        val db = writableDatabase
        val debit = if (isDebit) openingMinor else 0L
        val credit = if (!isDebit) openingMinor else 0L
        db.execSQL(
            "INSERT INTO ledgers (id, company_id, name, group_name, opening_debit_minor, opening_credit_minor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            arrayOf(UUID.randomUUID().toString(), companyId, cleanName, groupName, debit, credit, Instant.now().toString())
        )
        autoBackupToStorage()
    }

    fun createVoucher(
        companyId: String,
        type: String,
        date: String,
        narration: String,
        lines: List<Triple<String, Long, Long>>
    ) {
        require(lines.size >= 2) { "A voucher needs at least 2 lines." }
        val totalDebit = lines.sumOf { it.second }
        val totalCredit = lines.sumOf { it.third }
        require(totalDebit > 0 && totalDebit == totalCredit) { "Voucher is out of balance: debits must equal credits." }

        val db = writableDatabase
        val voucherId = UUID.randomUUID().toString()
        val now = Instant.now().toString()
        db.beginTransaction()
        try {
            var nextNum = 1
            db.rawQuery("SELECT COALESCE(MAX(number), 0) + 1 FROM vouchers WHERE company_id = ?", arrayOf(companyId)).use { c ->
                if (c.moveToFirst()) nextNum = c.getInt(0)
            }
            var vCode = ""
            db.rawQuery(
                "SELECT id, prefix, next_number FROM voucher_numbering WHERE company_id = ? AND voucher_type = ?",
                arrayOf(companyId, type)
            ).use { c ->
                if (c.moveToFirst()) {
                    val seriesId = c.getString(0)
                    val prefix = c.getString(1)
                    val seq = c.getInt(2)
                    vCode = "$prefix-${seq.toString().padStart(4, '0')}"
                    db.execSQL("UPDATE voucher_numbering SET next_number = next_number + 1 WHERE id = ?", arrayOf(seriesId))
                }
            }
            if (vCode.isEmpty()) {
                val p = VOUCHER_PREFIXES[type] ?: "VCH"
                vCode = "$p-${nextNum.toString().padStart(4, '0')}"
            }
            db.execSQL(
                "INSERT INTO vouchers (id, company_id, number, voucher_code, date, type, narration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'Posted', ?)",
                arrayOf(voucherId, companyId, nextNum, vCode, date, type, narration.trim(), now)
            )
            for ((ledgerId, deb, cred) in lines) {
                db.execSQL(
                    "INSERT INTO voucher_lines (id, voucher_id, ledger_id, debit_minor, credit_minor) VALUES (?, ?, ?, ?, ?)",
                    arrayOf(UUID.randomUUID().toString(), voucherId, ledgerId, deb, cred)
                )
            }
            db.execSQL(
                "INSERT INTO voucher_events (id, company_id, voucher_id, event_type, details_json, occurred_at) VALUES (?, ?, ?, 'Created', '{}', ?)",
                arrayOf(UUID.randomUUID().toString(), companyId, voucherId, now)
            )
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        autoBackupToStorage()
    }

    fun loadWorkspace(): WorkspaceSnapshot {
        val db = readableDatabase
        ensureCurrenciesTable(writableDatabase)
        val companies = mutableListOf<Company>()
        db.rawQuery("SELECT id, name, currency, fiscal_start_month, books_start_date, state_code FROM companies ORDER BY name", null).use { c ->
            while (c.moveToNext()) {
                companies.add(Company(c.getString(0), c.getString(1), c.getString(2), c.getInt(3), c.getString(4), c.getString(5)))
            }
        }
        var activeId: String? = null
        db.rawQuery("SELECT value FROM settings WHERE key = 'active_company_id'", null).use { c ->
            if (c.moveToFirst()) activeId = c.getString(0)
        }
        val activeCompany = companies.find { it.id == activeId } ?: companies.firstOrNull()
        if (activeCompany == null) {
            return WorkspaceSnapshot(
                companies, null, emptyList(), emptyList(), emptyList(), 0, 0,
                emptyList(), emptyList(), 0, 0, 0, emptyList(), emptyList(), 0, 0, emptyList()
            )
        }

        val ledgers = mutableListOf<Ledger>()
        db.rawQuery(
            "SELECT id, name, group_name, opening_debit_minor, opening_credit_minor FROM ledgers WHERE company_id = ? ORDER BY name",
            arrayOf(activeCompany.id)
        ).use { c ->
            while (c.moveToNext()) {
                ledgers.add(Ledger(c.getString(0), c.getString(1), c.getString(2), c.getLong(3), c.getLong(4)))
            }
        }

        val recentVouchers = mutableListOf<VoucherSummary>()
        db.rawQuery("""
            SELECT v.id, v.number, v.voucher_code, v.date, v.type, v.narration, v.status,
                   COALESCE(SUM(l.debit_minor), 0) AS total_minor
            FROM vouchers v LEFT JOIN voucher_lines l ON l.voucher_id = v.id
            WHERE v.company_id = ?
            GROUP BY v.id ORDER BY v.date DESC, v.number DESC LIMIT 100
        """.trimIndent(), arrayOf(activeCompany.id)).use { c ->
            while (c.moveToNext()) {
                val code = c.getString(2).ifBlank { "#${c.getInt(1).toString().padStart(4, '0')}" }
                recentVouchers.add(VoucherSummary(c.getString(0), c.getInt(1), code, c.getString(3), c.getString(4), c.getString(5), c.getString(6), c.getLong(7)))
            }
        }

        val trialBalance = mutableListOf<TrialBalanceRow>()
        db.rawQuery("""
            SELECT a.id, a.name, a.group_name,
                   (a.opening_debit_minor - a.opening_credit_minor)
                   + COALESCE(SUM(CASE WHEN v.status = 'Posted' THEN l.debit_minor - l.credit_minor ELSE 0 END), 0) AS net_minor
            FROM ledgers a
            LEFT JOIN voucher_lines l ON l.ledger_id = a.id
            LEFT JOIN vouchers v ON v.id = l.voucher_id AND v.company_id = a.company_id
            WHERE a.company_id = ?
            GROUP BY a.id ORDER BY a.name
        """.trimIndent(), arrayOf(activeCompany.id)).use { c ->
            while (c.moveToNext()) {
                val net = c.getLong(3)
                if (net != 0L) {
                    trialBalance.add(
                        TrialBalanceRow(
                            c.getString(0), c.getString(1), c.getString(2),
                            net, maxOf(net, 0L), maxOf(-net, 0L)
                        )
                    )
                }
            }
        }

        val totalDebits = trialBalance.sumOf { it.debitMinor }
        val totalCredits = trialBalance.sumOf { it.creditMinor }
        val incomeRows = trialBalance.filter { it.groupName in INCOME_GROUPS }.map { StatementRow(it.id, it.name, it.groupName, -it.netMinor) }
        val expenseRows = trialBalance.filter { it.groupName in EXPENSE_GROUPS }.map { StatementRow(it.id, it.name, it.groupName, it.netMinor) }
        val incomeTotal = incomeRows.sumOf { it.amountMinor }
        val expenseTotal = expenseRows.sumOf { it.amountMinor }
        val netProfit = incomeTotal - expenseTotal

        val assetRows = mutableListOf<StatementRow>()
        val liabilityRows = mutableListOf<StatementRow>()
        for (row in trialBalance) {
            if (row.groupName in INCOME_GROUPS || row.groupName in EXPENSE_GROUPS) continue
            if (row.netMinor > 0) assetRows.add(StatementRow(row.id, row.name, row.groupName, row.netMinor))
            else if (row.netMinor < 0) liabilityRows.add(StatementRow(row.id, row.name, row.groupName, -row.netMinor))
        }
        if (netProfit != 0L) {
            liabilityRows.add(StatementRow("net-profit", "Profit & Loss A/c", "Retained Earnings", netProfit))
        }

        val stockSummary = mutableListOf<StockSummaryRow>()
        db.rawQuery(
            "SELECT id, name, unit, opening_quantity_milli, opening_value_minor FROM inventory_items WHERE company_id = ? AND kind = 'Goods' ORDER BY name",
            arrayOf(activeCompany.id)
        ).use { c ->
            while (c.moveToNext()) {
                stockSummary.add(StockSummaryRow(c.getString(0), c.getString(1), c.getString(2), c.getLong(3), c.getLong(4)))
            }
        }

        val currencies = mutableListOf<CurrencyRow>()
        db.rawQuery(
            "SELECT id, code, name, symbol, decimal_places, is_base, exchange_rate_bp FROM currencies WHERE company_id = ? ORDER BY is_base DESC, code ASC",
            arrayOf(activeCompany.id)
        ).use { c ->
            while (c.moveToNext()) {
                currencies.add(
                    CurrencyRow(
                        id = c.getString(0),
                        code = c.getString(1),
                        name = c.getString(2),
                        symbol = c.getString(3),
                        decimalPlaces = c.getInt(4),
                        isBase = c.getInt(5) == 1,
                        exchangeRateBp = c.getLong(6)
                    )
                )
            }
        }
        if (currencies.none { it.isBase }) {
            val baseMeta = CurrencyRepository.metaFor(activeCompany.currency)
            val baseId = UUID.randomUUID().toString()
            writableDatabase.execSQL(
                "INSERT OR IGNORE INTO currencies (id, company_id, code, name, symbol, decimal_places, is_base, exchange_rate_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 10000, ?)",
                arrayOf(baseId, activeCompany.id, activeCompany.currency, baseMeta.name, baseMeta.symbol, baseMeta.decimals, Instant.now().toString())
            )
            currencies.add(0, CurrencyRow(baseId, activeCompany.currency, baseMeta.name, baseMeta.symbol, baseMeta.decimals, true, 10000L))
        }

        val stockTotalMinor = stockSummary.sumOf { it.valueMinor }
        val tradingDebitRows = buildList {
            if (stockTotalMinor != 0L) add(StatementRow("opening-stock", "Opening Stock", "Stock-in-Hand", stockTotalMinor))
            addAll(expenseRows.filter { it.groupName == "Purchase Accounts" || it.groupName == "Direct Expenses" })
        }
        val tradingCreditRows = buildList {
            addAll(incomeRows.filter { it.groupName == "Sales Accounts" || it.groupName == "Direct Incomes" })
            if (stockTotalMinor != 0L) add(StatementRow("closing-stock", "Closing Stock", "Stock-in-Hand", stockTotalMinor))
        }
        val tradingDebitTotal = tradingDebitRows.sumOf { it.amountMinor }
        val tradingCreditTotal = tradingCreditRows.sumOf { it.amountMinor }
        val grossProfit = tradingCreditTotal - tradingDebitTotal

        return WorkspaceSnapshot(
            companies, activeCompany, ledgers, recentVouchers, trialBalance,
            totalDebits, totalCredits, incomeRows, expenseRows, incomeTotal, expenseTotal, netProfit,
            assetRows, liabilityRows, assetRows.sumOf { it.amountMinor }, liabilityRows.sumOf { it.amountMinor },
            stockSummary, currencies, tradingDebitRows, tradingCreditRows, tradingDebitTotal, tradingCreditTotal, grossProfit
        )
    }

    private fun ensureCurrenciesTable(db: SQLiteDatabase) {
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS currencies (
                id TEXT PRIMARY KEY,
                company_id TEXT NOT NULL,
                code TEXT NOT NULL,
                name TEXT NOT NULL,
                symbol TEXT NOT NULL,
                decimal_places INTEGER NOT NULL DEFAULT 2,
                is_base INTEGER NOT NULL DEFAULT 0,
                exchange_rate_bp INTEGER NOT NULL DEFAULT 10000,
                created_at TEXT NOT NULL,
                UNIQUE(company_id, code)
            )
        """.trimIndent())
    }

    fun saveManualCurrency(
        companyId: String,
        existingId: String?,
        rawCode: String,
        rawName: String,
        rawSymbol: String,
        decimalPlaces: Int,
        rateValue: Double
    ) {
        val code = rawCode.trim().uppercase()
        require(code.length == 3 && code.all { it in 'A'..'Z' }) { "Currency code must be 3 letters (e.g. USD)" }
        val name = rawName.trim()
        require(name.length in 2..60) { "Currency name must be 2–60 characters" }
        val symbol = rawSymbol.trim().take(8)
        require(symbol.isNotEmpty()) { "Enter a currency symbol" }
        require(decimalPlaces in 0..4) { "Decimals must be 0–4" }
        require(rateValue > 0.0) { "Value must be greater than zero" }
        val rateBp = Math.max(1L, Math.round(rateValue * 10000.0))

        val db = writableDatabase
        ensureCurrenciesTable(db)
        if (!existingId.isNullOrBlank()) {
            db.execSQL(
                "UPDATE currencies SET name = ?, symbol = ?, decimal_places = ?, exchange_rate_bp = ? WHERE id = ? AND company_id = ?",
                arrayOf(name, symbol, decimalPlaces, rateBp, existingId, companyId)
            )
        } else {
            db.execSQL(
                "INSERT INTO currencies (id, company_id, code, name, symbol, decimal_places, is_base, exchange_rate_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?) ON CONFLICT(company_id, code) DO UPDATE SET name=excluded.name, symbol=excluded.symbol, decimal_places=excluded.decimal_places, exchange_rate_bp=excluded.exchange_rate_bp",
                arrayOf(UUID.randomUUID().toString(), companyId, code, name, symbol, decimalPlaces, rateBp, Instant.now().toString())
            )
        }
    }

    fun syncLiveCurrencies(companyId: String, rates: Map<String, Double>): Int {
        val db = writableDatabase
        ensureCurrenciesTable(db)
        val now = Instant.now().toString()
        var count = 0
        db.beginTransaction()
        try {
            val existing = mutableMapOf<String, Pair<String, Boolean>>()
            db.rawQuery("SELECT id, code, is_base FROM currencies WHERE company_id = ?", arrayOf(companyId)).use { c ->
                while (c.moveToNext()) {
                    existing[c.getString(1).uppercase()] = c.getString(0) to (c.getInt(2) == 1)
                }
            }
            for ((rawCode, rateVal) in rates) {
                val code = rawCode.trim().uppercase()
                if (code.length != 3 || rateVal <= 0.0) continue
                val rateBp = Math.max(1L, Math.round(rateVal * 10000.0))
                val match = existing[code]
                if (match != null) {
                    if (!match.second) {
                        db.execSQL("UPDATE currencies SET exchange_rate_bp = ? WHERE id = ? AND company_id = ?", arrayOf(rateBp, match.first, companyId))
                        count++
                    }
                } else {
                    val meta = CurrencyRepository.metaFor(code)
                    db.execSQL(
                        "INSERT INTO currencies (id, company_id, code, name, symbol, decimal_places, is_base, exchange_rate_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)",
                        arrayOf(UUID.randomUUID().toString(), companyId, code, meta.name, meta.symbol, meta.decimals, rateBp, now)
                    )
                    count++
                }
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return count
    }
}
