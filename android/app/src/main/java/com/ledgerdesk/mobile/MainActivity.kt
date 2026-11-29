package com.ledgerdesk.mobile

import android.content.Context
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ledgerdesk.mobile.data.*
import com.ledgerdesk.mobile.ui.LEDGER_THEMES
import com.ledgerdesk.mobile.ui.TallyColors
import com.ledgerdesk.mobile.ui.formatInr
import com.ledgerdesk.mobile.ui.formatNetBalance
import kotlinx.coroutines.launch
import java.time.LocalDate
import kotlin.math.roundToLong

enum class Screen(val title: String) {
    GATEWAY("Gateway of LedgerDesk"),
    VOUCHER_ENTRY("Accounting Voucher Creation"),
    DAY_BOOK("Day Book"),
    CHART_OF_ACCOUNTS("Chart of Accounts"),
    TRIAL_BALANCE("Trial Balance"),
    PROFIT_AND_LOSS("Profit & Loss A/c"),
    BALANCE_SHEET("Balance Sheet"),
    STOCK_SUMMARY("Stock Summary"),
    RATIO_ANALYSIS("Ratio Analysis"),
    CURRENCIES("Currencies & Live Rates"),
    SYNC("Desktop Sync & Interlink")
}

class MainActivity : ComponentActivity() {
    private lateinit var db: LedgerDatabaseHelper

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        db = LedgerDatabaseHelper(this)
        setContent {
            val scheme = if (TallyColors.isDark) {
                darkColorScheme(
                    primary = TallyColors.Navy,
                    secondary = TallyColors.Gold,
                    background = TallyColors.White,
                    surface = TallyColors.SurfaceAlt,
                    onPrimary = TallyColors.OnPrimary,
                    onBackground = TallyColors.Ink,
                    onSurface = TallyColors.Ink
                )
            } else {
                lightColorScheme(
                    primary = TallyColors.Navy,
                    secondary = TallyColors.Gold,
                    background = TallyColors.White,
                    surface = TallyColors.SurfaceAlt,
                    onPrimary = TallyColors.OnPrimary,
                    onBackground = TallyColors.Ink,
                    onSurface = TallyColors.Ink
                )
            }
            MaterialTheme(colorScheme = scheme) {
                LedgerDeskMobileApp(db)
            }
        }
    }
}

@Composable
fun LedgerDeskMobileApp(db: LedgerDatabaseHelper) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { context.getSharedPreferences("ledgerdesk_prefs", Context.MODE_PRIVATE) }
    var snapshot by remember { mutableStateOf(db.loadWorkspace()) }
    var screen by remember { mutableStateOf(Screen.GATEWAY) }
    var showCreateCompany by remember { mutableStateOf(false) }
    var showCreateLedger by remember { mutableStateOf(false) }
    var showThemePicker by remember { mutableStateOf(false) }
    var showCustomTheme by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var syncHost by remember { mutableStateOf(prefs.getString("sync_host", "192.168.0.5:4789") ?: "192.168.0.5:4789") }
    var currencySyncStatus by remember { mutableStateOf("● Connecting...") }

    LaunchedEffect(snapshot.activeCompany?.id) {
        val cid = snapshot.activeCompany?.id ?: return@LaunchedEffect
        val base = snapshot.activeCompany?.currency ?: "INR"
        while (true) {
            runCatching {
                val live = CurrencyRepository.fetchLiveRates(base)
                val count = db.syncLiveCurrencies(cid, live.rates)
                snapshot = db.loadWorkspace()
                currencySyncStatus = "● Live ($count currencies)"
            }.onFailure {
                if (snapshot.currencies.size > 1) {
                    currencySyncStatus = "● Cached (${snapshot.currencies.size})"
                } else {
                    currencySyncStatus = "● Offline"
                }
            }
            kotlinx.coroutines.delay(5 * 60 * 1000L)
        }
    }

    LaunchedEffect(Unit) {
        if (db.restoreFromStorageIfEmpty()) {
            snapshot = db.loadWorkspace()
            Toast.makeText(context, "Restored company data from Storage!", Toast.LENGTH_SHORT).show()
        }
        val savedTheme = prefs.getString("theme_id", "tally-prime-blue") ?: "tally-prime-blue"
        if (savedTheme == "custom") {
            val isDark = prefs.getBoolean("custom_is_dark", false)
            val header = Color(prefs.getInt("custom_header", 0xFF194D27.toInt()))
            val accent = Color(prefs.getInt("custom_accent", 0xFF266B38.toInt()))
            val highlight = Color(prefs.getInt("custom_highlight", 0xFFFFE066.toInt()))
            val bg = Color(prefs.getInt("custom_bg", 0xFFFFFFFF.toInt()))
            val text = Color(prefs.getInt("custom_text", 0xFF14261A.toInt()))
            TallyColors.applyCustomTheme(isDark, header, accent, highlight, bg, text)
        } else {
            TallyColors.applyTheme(savedTheme)
        }
    }

    fun reload() {
        snapshot = db.loadWorkspace()
    }

    fun toast(msg: String) {
        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
    }

    val importSqliteLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            runCatching {
                val bytes = context.contentResolver.openInputStream(uri)?.readBytes()
                    ?: error("Could not read file")
                db.replaceDatabaseBytes(bytes)
                reload()
                toast("Imported LedgerDesk database!")
            }.onFailure { toast(it.message ?: "Import failed") }
        }
    }

    val exportSqliteLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri ->
        if (uri != null) {
            runCatching {
                val bytes = db.exportDatabaseBytes()
                context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                toast("Exported .sqlite backup!")
            }.onFailure { toast(it.message ?: "Export failed") }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TallyColors.White)
    ) {
        // Top TallyPrime Navy Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(TallyColors.NavyDark)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(22.dp)
                        .background(TallyColors.Gold, RoundedCornerShape(2.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Text("L", color = Color(0xFF152847), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
                }
                Text("LedgerDesk", color = TallyColors.OnPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text(
                    "EDU",
                    color = TallyColors.Gold,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .background(Color.White.copy(alpha = 0.14f), RoundedCornerShape(2.dp))
                        .padding(horizontal = 5.dp, vertical = 1.dp)
                )
            }
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .background(Color.White.copy(alpha = 0.14f), RoundedCornerShape(4.dp))
                    .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(4.dp))
                    .clickable { showSettings = true },
                contentAlignment = Alignment.Center
            ) {
                Text("⚙", color = TallyColors.OnPrimary, fontSize = 17.sp)
            }
        }

        // Ice-Blue Sub-Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(TallyColors.Ice)
                .border(1.dp, TallyColors.Line)
                .padding(horizontal = 12.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(screen.title, color = TallyColors.Ink, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    snapshot.activeCompany?.name ?: "No Company",
                    color = TallyColors.Muted,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold
                )
                if (screen != Screen.GATEWAY) {
                    Text(
                        "✕",
                        color = TallyColors.Ink,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable { screen = Screen.GATEWAY }
                    )
                }
            }
        }

        // Main Screen Content
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when (screen) {
                Screen.GATEWAY -> GatewayScreen(
                    snapshot = snapshot,
                    onSelectCompany = { id -> db.setActiveCompany(id); reload() },
                    onCreateCompany = { showCreateCompany = true },
                    onCreateLedger = { showCreateLedger = true },
                    onOpenThemes = { showThemePicker = true },
                    currencySyncStatus = currencySyncStatus,
                    onNavigate = { screen = it }
                )
                Screen.VOUCHER_ENTRY -> VoucherEntryScreen(
                    snapshot = snapshot,
                    onSave = { type, date, narration, lines, pushToDesktop ->
                        val cid = snapshot.activeCompany?.id ?: return@VoucherEntryScreen
                        runCatching {
                            db.createVoucher(cid, type, date, narration, lines)
                            reload()
                            if (pushToDesktop) {
                                scope.launch {
                                    runCatching {
                                        SyncClient.pushVoucher(syncHost, cid, type, date, narration, lines)
                                        toast("Saved locally & synced to Desktop!")
                                    }.onFailure {
                                        toast("Saved locally (Desktop sync failed: ${it.message})")
                                    }
                                }
                            } else {
                                toast("Voucher posted!")
                            }
                        }.onFailure { toast(it.message ?: "Error") }
                    },
                    onBack = { screen = Screen.GATEWAY }
                )
                Screen.DAY_BOOK -> DayBookScreen(snapshot.recentVouchers)
                Screen.CHART_OF_ACCOUNTS -> ChartOfAccountsScreen(snapshot.ledgers, snapshot.trialBalance) {
                    showCreateLedger = true
                }
                Screen.TRIAL_BALANCE -> TrialBalanceScreen(snapshot)
                Screen.PROFIT_AND_LOSS -> TAccountScreen(
                    leftTitle = "Expenses (Dr)",
                    rightTitle = "Income (Cr)",
                    leftRows = snapshot.expenseRows,
                    rightRows = snapshot.incomeRows,
                    leftTotal = snapshot.expenseTotalMinor,
                    rightTotal = snapshot.incomeTotalMinor,
                    summaryLabel = "Net Profit / (Loss)",
                    summaryValue = snapshot.netProfitMinor
                )
                Screen.BALANCE_SHEET -> TAccountScreen(
                    leftTitle = "Liabilities",
                    rightTitle = "Assets",
                    leftRows = snapshot.liabilityRows,
                    rightRows = snapshot.assetRows,
                    leftTotal = snapshot.liabilityTotalMinor,
                    rightTotal = snapshot.assetTotalMinor,
                    summaryLabel = "Difference",
                    summaryValue = snapshot.assetTotalMinor - snapshot.liabilityTotalMinor
                )
                Screen.STOCK_SUMMARY -> StockSummaryScreen(snapshot.stockSummary)
                Screen.RATIO_ANALYSIS -> RatioAnalysisScreen(snapshot)
                Screen.CURRENCIES -> CurrenciesScreen(
                    snapshot = snapshot,
                    statusLabel = currencySyncStatus
                )
                Screen.SYNC -> SyncScreen(
                    host = syncHost,
                    onHostChange = {
                        syncHost = it
                        prefs.edit().putString("sync_host", it).apply()
                    },
                    onPullFromDesktop = {
                        scope.launch {
                            runCatching {
                                val bytes = SyncClient.pullDatabase(syncHost)
                                db.replaceDatabaseBytes(bytes)
                                reload()
                                toast("Synced full database from Desktop!")
                                screen = Screen.GATEWAY
                            }.onFailure { toast(it.message ?: "Sync failed") }
                        }
                    },
                    onImportSqlite = { importSqliteLauncher.launch(arrayOf("*/*")) },
                    onExportSqlite = { exportSqliteLauncher.launch("LedgerDesk-Backup.sqlite") },
                    onSaveToStorage = {
                        val ok = db.autoBackupToStorage()
                        toast(if (ok) "Saved to Documents/LedgerDesk/ledgerdesk.sqlite!" else "Storage backup failed")
                    },
                    onRestoreFromStorage = {
                        val bytes = StorageBackupManager.restoreFromSharedStorage(context)
                        if (bytes != null && bytes.size >= 100) {
                            db.replaceDatabaseBytes(bytes)
                            reload()
                            toast("Restored company data from Storage!")
                        } else {
                            toast("No backup found in Documents/LedgerDesk/")
                        }
                    }
                )
            }
        }

        // Bottom TallyPrime Function Key Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(TallyColors.IceSoft)
                .border(1.dp, TallyColors.Line)
                .padding(horizontal = 6.dp, vertical = 5.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            QuickKeyButton("Esc", "Gateway", Modifier.weight(1f)) { screen = Screen.GATEWAY }
            QuickKeyButton("V", "Vouchers", Modifier.weight(1f)) { screen = Screen.VOUCHER_ENTRY }
            QuickKeyButton("K", "Day Book", Modifier.weight(1f)) { screen = Screen.DAY_BOOK }
            QuickKeyButton("B", "Bal Sheet", Modifier.weight(1f)) { screen = Screen.BALANCE_SHEET }
            QuickKeyButton("S", "Sync", Modifier.weight(1f)) { screen = Screen.SYNC }
        }
    }

    if (showCreateCompany) {
        CreateCompanyDialog(
            onDismiss = { showCreateCompany = false },
            onCreate = { name ->
                runCatching {
                    db.createCompany(name)
                    reload()
                    showCreateCompany = false
                    toast("Company created!")
                }.onFailure { toast(it.message ?: "Error") }
            }
        )
    }

    if (showCreateLedger) {
        val cid = snapshot.activeCompany?.id
        if (cid != null) {
            CreateLedgerDialog(
                onDismiss = { showCreateLedger = false },
                onCreate = { name, group, opening, isDebit ->
                    runCatching {
                        db.createLedger(cid, name, group, opening, isDebit)
                        reload()
                        showCreateLedger = false
                        toast("Ledger created!")
                    }.onFailure { toast(it.message ?: "Error") }
                }
            )
        }
    }

    if (showSettings) {
        SettingsDialog(
            onOpenSync = {
                showSettings = false
                screen = Screen.SYNC
            },
            onOpenThemes = {
                showSettings = false
                showThemePicker = true
            },
            onDismiss = { showSettings = false }
        )
    }

    if (showThemePicker) {
        ThemePickerDialog(
            currentThemeId = TallyColors.currentThemeId,
            onSelect = { theme ->
                TallyColors.applyTheme(theme.id)
                prefs.edit().putString("theme_id", theme.id).apply()
                toast("Theme: ${theme.name}")
            },
            onOpenCustom = {
                showThemePicker = false
                showCustomTheme = true
            },
            onDismiss = { showThemePicker = false }
        )
    }

    if (showCustomTheme) {
        CustomThemeDialog(
            initialDark = prefs.getBoolean("custom_is_dark", false),
            initialHeader = Color(prefs.getInt("custom_header", 0xFF194D27.toInt())),
            initialAccent = Color(prefs.getInt("custom_accent", 0xFF266B38.toInt())),
            initialHighlight = Color(prefs.getInt("custom_highlight", 0xFFFFE066.toInt())),
            initialBg = Color(prefs.getInt("custom_bg", 0xFFFFFFFF.toInt())),
            initialText = Color(prefs.getInt("custom_text", 0xFF14261A.toInt())),
            onApply = { isDark, header, accent, highlight, bg, text ->
                TallyColors.applyCustomTheme(isDark, header, accent, highlight, bg, text)
                prefs.edit()
                    .putString("theme_id", "custom")
                    .putBoolean("custom_is_dark", isDark)
                    .putInt("custom_header", android.graphics.Color.argb((header.alpha * 255).toInt(), (header.red * 255).toInt(), (header.green * 255).toInt(), (header.blue * 255).toInt()))
                    .putInt("custom_accent", android.graphics.Color.argb((accent.alpha * 255).toInt(), (accent.red * 255).toInt(), (accent.green * 255).toInt(), (accent.blue * 255).toInt()))
                    .putInt("custom_highlight", android.graphics.Color.argb((highlight.alpha * 255).toInt(), (highlight.red * 255).toInt(), (highlight.green * 255).toInt(), (highlight.blue * 255).toInt()))
                    .putInt("custom_bg", android.graphics.Color.argb((bg.alpha * 255).toInt(), (bg.red * 255).toInt(), (bg.green * 255).toInt(), (bg.blue * 255).toInt()))
                    .putInt("custom_text", android.graphics.Color.argb((text.alpha * 255).toInt(), (text.red * 255).toInt(), (text.green * 255).toInt(), (text.blue * 255).toInt()))
                    .apply()
                showCustomTheme = false
                toast("Custom Theme Applied!")
            },
            onDismiss = { showCustomTheme = false }
        )
    }
}

@Composable
fun QuickKeyButton(key: String, label: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier = modifier
            .background(TallyColors.White, RoundedCornerShape(2.dp))
            .border(1.dp, TallyColors.Line, RoundedCornerShape(2.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(key, color = TallyColors.AccentLink, fontWeight = FontWeight.ExtraBold, fontSize = 10.sp)
        Text(label, color = TallyColors.Ink, fontSize = 10.sp, maxLines = 1)
    }
}

@Composable
fun GatewayScreen(
    snapshot: WorkspaceSnapshot,
    onSelectCompany: (String) -> Unit,
    onCreateCompany: () -> Unit,
    onCreateLedger: () -> Unit,
    onOpenThemes: () -> Unit,
    currencySyncStatus: String,
    onNavigate: (Screen) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Active Company Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, TallyColors.Line)
                .background(TallyColors.SurfaceAlt)
                .padding(12.dp)
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text("ACTIVE COMPANY", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = TallyColors.Muted)
                    Text(snapshot.activeCompany?.name ?: "No Company Selected", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TallyColors.AccentInk)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text("CURRENT DATE", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = TallyColors.Muted)
                    Text(LocalDate.now().toString(), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TallyColors.AccentInk)
                }
            }
            if (snapshot.companies.size > 1) {
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    snapshot.companies.forEach { c ->
                        val active = c.id == snapshot.activeCompany?.id
                        Text(
                            c.name,
                            fontSize = 11.sp,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Normal,
                            modifier = Modifier
                                .background(if (active) TallyColors.Gold else TallyColors.IceSoft)
                                .border(1.dp, TallyColors.Line)
                                .clickable { onSelectCompany(c.id) }
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }
            }
        }

        // TallyPrime Centered Menu Box
        if (snapshot.activeCompany != null) {
            CurrencySlideStrip(snapshot = snapshot, statusLabel = currencySyncStatus)
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, TallyColors.Line)
                .background(TallyColors.IceSoft)
        ) {
            Box(
                modifier = Modifier.fillMaxWidth().background(TallyColors.Navy).padding(8.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("Gateway of LedgerDesk", color = TallyColors.OnPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
            if (snapshot.activeCompany == null) {
                MenuSectionHeader("COMPANY")
                GatewayMenuItem("Create Company", "C", onCreateCompany)
                GatewayMenuItem("Sync / Pull from Desktop", "S") { onNavigate(Screen.SYNC) }
            } else {
                MenuSectionHeader("MASTERS")
                GatewayMenuItem("Create Company", "N", onCreateCompany)
                GatewayMenuItem("Create Ledger", "C", onCreateLedger)
                GatewayMenuItem("Chart of Accounts", "H") { onNavigate(Screen.CHART_OF_ACCOUNTS) }
                GatewayMenuItem("Currencies & Live Rates", "U") { onNavigate(Screen.CURRENCIES) }
                MenuSectionHeader("TRANSACTIONS")
                GatewayMenuItem("Vouchers (F4–F9)", "V") { onNavigate(Screen.VOUCHER_ENTRY) }
                GatewayMenuItem("Day Book", "K") { onNavigate(Screen.DAY_BOOK) }
                MenuSectionHeader("REPORTS")
                GatewayMenuItem("Balance Sheet", "B") { onNavigate(Screen.BALANCE_SHEET) }
                GatewayMenuItem("Profit & Loss A/c", "P") { onNavigate(Screen.PROFIT_AND_LOSS) }
                GatewayMenuItem("Trial Balance", "T") { onNavigate(Screen.TRIAL_BALANCE) }
                GatewayMenuItem("Stock Summary", "S") { onNavigate(Screen.STOCK_SUMMARY) }
                GatewayMenuItem("Ratio Analysis", "R") { onNavigate(Screen.RATIO_ANALYSIS) }
                MenuSectionHeader("INTERLINK")
                GatewayMenuItem("Desktop Wi-Fi Sync & .sqlite Backup", "Y") { onNavigate(Screen.SYNC) }
            }
        }
    }
}

@Composable
fun MenuSectionHeader(title: String) {
    Text(
        title,
        fontSize = 9.sp,
        fontWeight = FontWeight.ExtraBold,
        color = TallyColors.Muted,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 2.dp)
    )
}

@Composable
fun GatewayMenuItem(label: String, hotkey: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 9.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.Medium, color = TallyColors.Ink)
        Text(hotkey, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.AccentLink)
    }
    HorizontalDivider(color = TallyColors.Line)
}

@Composable
fun VoucherEntryScreen(
    snapshot: WorkspaceSnapshot,
    onSave: (String, String, String, List<Triple<String, Long, Long>>, Boolean) -> Unit,
    onBack: () -> Unit
) {
    val types = listOf("Payment", "Receipt", "Contra", "Journal", "Sales", "Purchase")
    var type by remember { mutableStateOf("Payment") }
    var date by remember { mutableStateOf(LocalDate.now().toString()) }
    var narration by remember { mutableStateOf("") }
    var pushToDesktop by remember { mutableStateOf(false) }

    val ledgers = snapshot.ledgers
    var debitLedgerId by remember { mutableStateOf(ledgers.firstOrNull()?.id ?: "") }
    var creditLedgerId by remember { mutableStateOf(ledgers.getOrNull(1)?.id ?: ledgers.firstOrNull()?.id ?: "") }
    var amountText by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                type,
                color = TallyColors.White,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 13.sp,
                modifier = Modifier
                    .background(TallyColors.voucherColor(type), RoundedCornerShape(2.dp))
                    .padding(horizontal = 12.dp, vertical = 5.dp)
            )
            OutlinedTextField(
                value = date,
                onValueChange = { date = it },
                label = { Text("Date (YYYY-MM-DD)") },
                singleLine = true,
                modifier = Modifier.width(170.dp)
            )
        }

        // Quick Voucher Type Switcher (F4–F9)
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.fillMaxWidth()) {
            types.forEach { t ->
                val selected = t == type
                Text(
                    t.take(3),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (selected) TallyColors.AccentInk else TallyColors.Muted,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .weight(1f)
                        .background(if (selected) TallyColors.Gold else TallyColors.IceSoft)
                        .border(1.dp, TallyColors.Line)
                        .clickable { type = t }
                        .padding(vertical = 6.dp)
                )
            }
        }

        LedgerDropdown("Debit Ledger (Dr)", ledgers, debitLedgerId) { debitLedgerId = it }
        LedgerDropdown("Credit Ledger (Cr)", ledgers, creditLedgerId) { creditLedgerId = it }

        OutlinedTextField(
            value = amountText,
            onValueChange = { amountText = it },
            label = { Text("Amount (₹)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            value = narration,
            onValueChange = { narration = it },
            label = { Text("Narration") },
            modifier = Modifier.fillMaxWidth()
        )

        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = pushToDesktop, onCheckedChange = { pushToDesktop = it })
            Text("Also push to LedgerDesk Desktop over Wi-Fi", fontSize = 12.sp)
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            Button(
                onClick = {
                    val minor = ((amountText.toDoubleOrNull() ?: 0.0) * 100.0).roundToLong()
                    onSave(
                        type,
                        date,
                        narration,
                        listOf(Triple(debitLedgerId, minor, 0L), Triple(creditLedgerId, 0L, minor)),
                        pushToDesktop
                    )
                    amountText = ""
                    narration = ""
                },
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy),
                modifier = Modifier.weight(1f)
            ) {
                Text("Accept (Post)", fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = onBack, modifier = Modifier.weight(1f)) {
                Text("Back")
            }
        }
    }
}

@Composable
fun LedgerDropdown(label: String, ledgers: List<Ledger>, selectedId: String, onSelect: (String) -> Unit) {
    var expanded by remember { mutableStateOf(false) }
    val selectedName = ledgers.find { it.id == selectedId }?.name ?: "Choose Ledger"
    Box(modifier = Modifier.fillMaxWidth()) {
        OutlinedTextField(
            value = selectedName,
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            modifier = Modifier.fillMaxWidth().clickable { expanded = true },
            enabled = false,
            colors = OutlinedTextFieldDefaults.colors(
                disabledTextColor = TallyColors.Ink,
                disabledBorderColor = TallyColors.Line,
                disabledLabelColor = TallyColors.AccentInk
            )
        )
        Box(modifier = Modifier.matchParentSize().clickable { expanded = true })
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            ledgers.forEach { ledger ->
                DropdownMenuItem(
                    text = { Text("${ledger.name} (${ledger.groupName})") },
                    onClick = { onSelect(ledger.id); expanded = false }
                )
            }
        }
    }
}

@Composable
fun DayBookScreen(vouchers: List<VoucherSummary>) {
    LazyColumn(modifier = Modifier.fillMaxSize().padding(10.dp)) {
        item {
            Row(Modifier.fillMaxWidth().background(TallyColors.IceSoft).padding(8.dp)) {
                Text("DATE", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp)
                Text("NO.", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp)
                Text("TYPE", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp)
                Text("AMOUNT", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp, textAlign = TextAlign.End)
            }
        }
        items(vouchers) { v ->
            Row(
                Modifier.fillMaxWidth().border(0.5.dp, TallyColors.Line).padding(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(v.date, Modifier.weight(1f), fontSize = 11.sp)
                Text(v.voucherCode, Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 11.sp, color = TallyColors.AccentInk)
                Text(v.type, Modifier.weight(1f), fontSize = 11.sp)
                Text(formatInr(v.totalMinor), Modifier.weight(1f), fontSize = 11.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.End)
            }
        }
    }
}

@Composable
fun ChartOfAccountsScreen(ledgers: List<Ledger>, tb: List<TrialBalanceRow>, onCreateLedger: () -> Unit) {
    val balMap = tb.associateBy { it.id }
    val grouped = ledgers.groupBy { it.groupName }.toSortedMap()
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(10.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("${ledgers.size} ledgers across ${grouped.size} groups", fontSize = 11.sp, color = TallyColors.Muted)
            Button(onClick = onCreateLedger, colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)) {
                Text("+ Create Ledger", fontSize = 11.sp)
            }
        }
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 10.dp)) {
            grouped.forEach { (group, items) ->
                item {
                    Text(
                        "$group (${items.size})",
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 11.sp,
                        color = TallyColors.AccentInk,
                        modifier = Modifier.fillMaxWidth().background(TallyColors.IceSoft).padding(6.dp)
                    )
                }
                items(items) { ledger ->
                    val net = balMap[ledger.id]?.netMinor ?: 0L
                    Row(Modifier.fillMaxWidth().border(0.5.dp, TallyColors.Line).padding(8.dp)) {
                        Text("↳ ${ledger.name}", Modifier.weight(1f), fontSize = 12.sp)
                        Text(formatNetBalance(net), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
fun TrialBalanceScreen(snapshot: WorkspaceSnapshot) {
    LazyColumn(Modifier.fillMaxSize().padding(10.dp)) {
        item {
            Row(Modifier.fillMaxWidth().background(TallyColors.IceSoft).padding(8.dp)) {
                Text("LEDGER", Modifier.weight(1.5f), fontWeight = FontWeight.Bold, fontSize = 10.sp)
                Text("DEBIT", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp, textAlign = TextAlign.End)
                Text("CREDIT", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp, textAlign = TextAlign.End)
            }
        }
        items(snapshot.trialBalance) { row ->
            Row(Modifier.fillMaxWidth().border(0.5.dp, TallyColors.Line).padding(8.dp)) {
                Text(row.name, Modifier.weight(1.5f), fontSize = 11.sp)
                Text(if (row.debitMinor > 0) formatInr(row.debitMinor) else "", Modifier.weight(1f), fontSize = 11.sp, textAlign = TextAlign.End)
                Text(if (row.creditMinor > 0) formatInr(row.creditMinor) else "", Modifier.weight(1f), fontSize = 11.sp, textAlign = TextAlign.End)
            }
        }
        item {
            Row(Modifier.fillMaxWidth().background(TallyColors.Ice).padding(8.dp)) {
                Text("Total", Modifier.weight(1.5f), fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
                Text(formatInr(snapshot.totalDebits), Modifier.weight(1f), fontWeight = FontWeight.ExtraBold, fontSize = 12.sp, textAlign = TextAlign.End)
                Text(formatInr(snapshot.totalCredits), Modifier.weight(1f), fontWeight = FontWeight.ExtraBold, fontSize = 12.sp, textAlign = TextAlign.End)
            }
        }
    }
}

@Composable
fun TAccountScreen(
    leftTitle: String,
    rightTitle: String,
    leftRows: List<StatementRow>,
    rightRows: List<StatementRow>,
    leftTotal: Long,
    rightTotal: Long,
    summaryLabel: String,
    summaryValue: Long
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        TAccountPanel(leftTitle, leftRows, leftTotal)
        TAccountPanel(rightTitle, rightRows, rightTotal)
        Row(
            Modifier.fillMaxWidth().background(TallyColors.IceSoft).border(1.dp, TallyColors.Line).padding(10.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(summaryLabel, fontWeight = FontWeight.Bold, color = TallyColors.AccentInk)
            Text(formatInr(summaryValue), fontWeight = FontWeight.ExtraBold, color = TallyColors.AccentInk)
        }
    }
}

@Composable
fun TAccountPanel(title: String, rows: List<StatementRow>, total: Long) {
    Column(Modifier.fillMaxWidth().border(1.dp, TallyColors.Line)) {
        Row(Modifier.fillMaxWidth().background(TallyColors.Ice).padding(8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(title, fontWeight = FontWeight.ExtraBold, color = TallyColors.AccentInk, fontSize = 12.sp)
            Text("Amount (₹)", fontWeight = FontWeight.Bold, color = TallyColors.AccentInk, fontSize = 11.sp)
        }
        rows.forEach { r ->
            Row(Modifier.fillMaxWidth().border(0.5.dp, TallyColors.Line).padding(8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("${r.name} (${r.groupName})", fontSize = 11.sp, modifier = Modifier.weight(1f))
                Text(formatInr(r.amountMinor), fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
        Row(Modifier.fillMaxWidth().background(TallyColors.IceSoft).padding(8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Total", fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Text(formatInr(total), fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
        }
    }
}

@Composable
fun StockSummaryScreen(items: List<StockSummaryRow>) {
    LazyColumn(Modifier.fillMaxSize().padding(10.dp)) {
        item {
            Row(Modifier.fillMaxWidth().background(TallyColors.IceSoft).padding(8.dp)) {
                Text("ITEM", Modifier.weight(1.5f), fontWeight = FontWeight.Bold, fontSize = 10.sp)
                Text("QTY", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp, textAlign = TextAlign.End)
                Text("VALUE", Modifier.weight(1f), fontWeight = FontWeight.Bold, fontSize = 10.sp, textAlign = TextAlign.End)
            }
        }
        items(items) { item ->
            Row(Modifier.fillMaxWidth().border(0.5.dp, TallyColors.Line).padding(8.dp)) {
                Text(item.name, Modifier.weight(1.5f), fontSize = 11.sp)
                Text("%.3f %s".format(item.onHandMilli / 1000.0, item.unit), Modifier.weight(1f), fontSize = 11.sp, textAlign = TextAlign.End)
                Text(formatInr(item.valueMinor), Modifier.weight(1f), fontSize = 11.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.End)
            }
        }
    }
}

@Composable
fun RatioAnalysisScreen(snapshot: WorkspaceSnapshot) {
    val currentAssetGroups = setOf("Current Assets", "Cash-in-Hand", "Bank Accounts", "Sundry Debtors", "Stock-in-Hand", "Loans & Advances")
    val currentLiabGroups = setOf("Current Liabilities", "Sundry Creditors", "Duties & Taxes")
    val stockVal = snapshot.stockSummary.sumOf { it.valueMinor }
    val ca = snapshot.assetRows.filter { it.groupName in currentAssetGroups }.sumOf { it.amountMinor } + stockVal
    val cl = snapshot.liabilityRows.filter { it.groupName in currentLiabGroups }.sumOf { it.amountMinor }
    val wc = ca - cl
    val cr = if (cl > 0) "%.2f : 1".format(ca.toDouble() / cl) else "—"
    val npPct = if (snapshot.incomeTotalMinor > 0) "%.2f%%".format(snapshot.netProfitMinor * 100.0 / snapshot.incomeTotalMinor) else "—"

    Column(Modifier.fillMaxSize().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        RatioRow("Working Capital", formatInr(wc))
        RatioRow("Current Ratio", cr)
        RatioRow("Net Profit Margin", npPct)
        RatioRow("Closing Stock Value", formatInr(stockVal))
    }
}

@Composable
fun RatioRow(label: String, value: String) {
    Row(
        Modifier.fillMaxWidth().border(1.dp, TallyColors.Line).background(TallyColors.IceSoft).padding(12.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, fontWeight = FontWeight.Bold, color = TallyColors.AccentInk)
        Text(value, fontWeight = FontWeight.ExtraBold, color = TallyColors.Ink)
    }
}

@Composable
fun SyncScreen(
    host: String,
    onHostChange: (String) -> Unit,
    onPullFromDesktop: () -> Unit,
    onImportSqlite: () -> Unit,
    onExportSqlite: () -> Unit,
    onSaveToStorage: () -> Unit,
    onRestoreFromStorage: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val phoneIps = remember { SyncClient.getDeviceLanIps() }
    val usbActive = remember { SyncClient.isUsbTetheringActive() }
    var statusText by remember { mutableStateOf("Scanning USB / Wi-Fi for LedgerDesk Desktop…") }
    var desktopStatus by remember { mutableStateOf<DesktopSyncStatus?>(null) }
    var scanning by remember { mutableStateOf(false) }

    fun autoDetect() {
        if (scanning) return
        scanning = true
        statusText = if (usbActive) "USB Tethering detected · Scanning USB & Wi-Fi for Desktop…" else "Scanning local network for LedgerDesk Desktop…"
        scope.launch {
            val found = SyncClient.discoverDesktop()
            scanning = false
            if (found != null) {
                onHostChange(found.hostAndPort)
                desktopStatus = found.status
                val via = if (found.hostAndPort.startsWith("127.0.0.1")) "USB Cable" else if (usbActive) "USB Tethering / LAN" else "Wi-Fi"
                statusText = "Connected via $via to ${found.status.hostname} (${found.hostAndPort}) · ${found.status.activeCompany ?: "No company"}"
            } else {
                statusText = "No Desktop found automatically. Enter IP:4789 shown in Desktop status bar."
            }
        }
    }

    LaunchedEffect(Unit) {
        autoDetect()
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("Live USB Tethering & Wi-Fi Sync (Port 4789)", fontWeight = FontWeight.Bold, color = TallyColors.AccentInk, fontSize = 14.sp)
        Text(
            (if (usbActive) "USB Tethering: ON · " else "") + "Device IP(s): ${phoneIps.joinToString(", ").ifBlank { "None" }}",
            fontSize = 11.sp,
            color = if (usbActive) TallyColors.Green else TallyColors.Muted,
            fontWeight = if (usbActive) FontWeight.Bold else FontWeight.Normal
        )
        OutlinedTextField(
            value = host,
            onValueChange = onHostChange,
            label = { Text("Desktop IP:Port (Auto-detected or manual)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { autoDetect() },
                enabled = !scanning,
                modifier = Modifier.weight(1f)
            ) { Text(if (scanning) "Scanning…" else "Auto-Detect IP") }
            OutlinedButton(
                onClick = {
                    scope.launch {
                        runCatching {
                            val st = SyncClient.checkStatus(host)
                            desktopStatus = st
                            statusText = "Connected to ${st.hostname}! Company: ${st.activeCompany ?: "None"} (${st.vouchers} vouchers)"
                        }.onFailure { statusText = "Error: ${it.message}" }
                    }
                },
                modifier = Modifier.weight(1f)
            ) { Text("Test Connection") }
        }
        Button(
            onClick = onPullFromDesktop,
            colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy),
            modifier = Modifier.fillMaxWidth()
        ) { Text("Pull Full Database from Desktop") }
        Text(statusText, fontSize = 12.sp, color = TallyColors.AccentInk)

        val st = desktopStatus
        if (st != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, TallyColors.Line)
                    .background(TallyColors.IceSoft)
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    "Connected Devices (${st.connectedCount}) · Desktop: ${st.hostname}",
                    fontWeight = FontWeight.Bold,
                    color = TallyColors.AccentInk,
                    fontSize = 12.sp
                )
                st.connectedDevices.forEach { dev ->
                    Text(
                        "• ${dev.name} (${dev.ip}) via ${dev.via}",
                        fontSize = 11.sp,
                        color = TallyColors.Ink
                    )
                }
            }
        }

        HorizontalDivider(color = TallyColors.Line)
        Text("Device Storage Auto-Backup", fontWeight = FontWeight.Bold, color = TallyColors.AccentInk, fontSize = 14.sp)
        val storageContext = LocalContext.current
        val storageInfo = remember(statusText) { StorageBackupManager.getBackupInfo(storageContext) }
        Text(
            "Company data is automatically saved to ${storageInfo.locationLabel}" +
                if (storageInfo.exists) " (${storageInfo.sizeBytes / 1024} KB)." else " (not yet saved).",
            fontSize = 11.sp,
            color = TallyColors.Muted
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(onClick = onSaveToStorage, modifier = Modifier.weight(1f)) { Text("Save to Storage") }
            OutlinedButton(onClick = onRestoreFromStorage, modifier = Modifier.weight(1f)) { Text("Restore Storage") }
        }

        HorizontalDivider(color = TallyColors.Line)
        Text("Portable .sqlite File Interlink", fontWeight = FontWeight.Bold, color = TallyColors.AccentInk, fontSize = 14.sp)
        Text("Open a .sqlite backup created by LedgerDesk Desktop, or export your Android database back to Desktop.", fontSize = 11.sp, color = TallyColors.Muted)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(onClick = onImportSqlite, modifier = Modifier.weight(1f)) { Text("Import .sqlite") }
            OutlinedButton(onClick = onExportSqlite, modifier = Modifier.weight(1f)) { Text("Export .sqlite") }
        }

        HorizontalDivider(color = TallyColors.Line)
        Text("Step-by-Step Sync Guide (Wi-Fi)", fontWeight = FontWeight.Bold, color = TallyColors.AccentInk, fontSize = 14.sp)
        SyncStepCard(1, "Start LedgerDesk Desktop", "Open LedgerDesk on your Mac or Windows PC. Look at the bottom-right status bar for SYNC: <ip>:4789.")
        SyncStepCard(2, "Same Wi-Fi Network", "Ensure this Android phone and your Desktop computer are on the exact same Wi-Fi router.")
        SyncStepCard(3, "Allow Firewall Access", "If macOS or Windows Firewall asks to allow incoming connections for LedgerDesk, click Allow.")
        SyncStepCard(4, "Auto-Detect & Test Connection", "Tap Auto-Detect IP above (or enter IP:4789) and tap Test Connection.")
        SyncStepCard(5, "Pull Desktop Data to Android", "Tap Pull Full Database from Desktop to copy your companies, ledgers, and vouchers.")
        SyncStepCard(6, "Push Mobile Vouchers to Desktop", "In Vouchers (V), check 'Also push to LedgerDesk Desktop over Wi-Fi' before tapping Accept.")
    }
}

@Composable
fun SyncStepCard(step: Int, title: String, description: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, TallyColors.Line)
            .background(TallyColors.SurfaceAlt)
            .padding(10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            modifier = Modifier
                .size(22.dp)
                .background(TallyColors.Navy, RoundedCornerShape(2.dp)),
            contentAlignment = Alignment.Center
        ) {
            Text("$step", color = TallyColors.White, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp)
        }
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Bold, color = TallyColors.AccentInk, fontSize = 12.sp)
            Text(description, color = TallyColors.Muted, fontSize = 11.sp)
        }
    }
}

@Composable
fun CreateCompanyDialog(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Create Company") },
        text = {
            OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Company Name") }, singleLine = true)
        },
        confirmButton = {
            Button(onClick = { onCreate(name) }, colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)) {
                Text("Create")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
fun CreateLedgerDialog(onDismiss: () -> Unit, onCreate: (String, String, Long, Boolean) -> Unit) {
    var name by remember { mutableStateOf("") }
    var group by remember { mutableStateOf("Indirect Expenses") }
    var openingText by remember { mutableStateOf("") }
    var isDebit by remember { mutableStateOf(true) }
    val groups = listOf("Cash-in-Hand", "Bank Accounts", "Capital Account", "Current Assets", "Current Liabilities", "Direct Expenses", "Indirect Expenses", "Direct Incomes", "Indirect Incomes", "Sales Accounts", "Purchase Accounts", "Sundry Debtors", "Sundry Creditors")

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Create Ledger") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Ledger Name") }, singleLine = true)
                var exp by remember { mutableStateOf(false) }
                Box {
                    OutlinedTextField(value = group, onValueChange = {}, readOnly = true, label = { Text("Under Group") }, enabled = false)
                    Box(Modifier.matchParentSize().clickable { exp = true })
                    DropdownMenu(expanded = exp, onDismissRequest = { exp = false }) {
                        groups.forEach { g -> DropdownMenuItem(text = { Text(g) }, onClick = { group = g; exp = false }) }
                    }
                }
                OutlinedTextField(
                    value = openingText,
                    onValueChange = { openingText = it },
                    label = { Text("Opening Balance (₹)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = isDebit, onClick = { isDebit = true }, label = { Text("Debit") })
                    FilterChip(selected = !isDebit, onClick = { isDebit = false }, label = { Text("Credit") })
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val minor = ((openingText.toDoubleOrNull() ?: 0.0) * 100.0).roundToLong()
                    onCreate(name, group, minor, isDebit)
                },
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
fun SettingsDialog(
    onOpenSync: () -> Unit,
    onOpenThemes: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Settings", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(6.dp))
                        .background(TallyColors.SurfaceAlt, RoundedCornerShape(6.dp))
                        .clickable { onOpenSync() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Sync", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = TallyColors.Ink)
                        Text("Connect Desktop & Mobile over Wi-Fi or USB Tethering", fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text("→", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.AccentLink)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(6.dp))
                        .background(TallyColors.SurfaceAlt, RoundedCornerShape(6.dp))
                        .clickable { onOpenThemes() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Themes", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = TallyColors.Ink)
                        Text("15 palettes (Authentic Tally Green, Black, Blue & more)", fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text("→", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.AccentLink)
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close") }
        }
    )
}

@Composable
fun ThemePickerDialog(
    currentThemeId: String,
    onSelect: (com.ledgerdesk.mobile.ui.LedgerTheme) -> Unit,
    onOpenCustom: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Choose Theme (${LEDGER_THEMES.size} Themes)", fontWeight = FontWeight.Bold) },
        text = {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 420.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(LEDGER_THEMES) { theme ->
                    val isActive = theme.id == currentThemeId
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(
                                width = if (isActive) 2.dp else 1.dp,
                                color = if (isActive) TallyColors.Navy else TallyColors.Line,
                                shape = RoundedCornerShape(6.dp)
                            )
                            .background(
                                if (isActive) TallyColors.IceSoft else TallyColors.SurfaceAlt,
                                RoundedCornerShape(6.dp)
                            )
                            .clickable { onSelect(theme) }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(theme.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                            Text(theme.subtitle, fontSize = 11.sp, color = TallyColors.Muted)
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            listOf(theme.navyDark, theme.navy, theme.gold, theme.white).forEach { swatch ->
                                Box(
                                    modifier = Modifier
                                        .size(14.dp)
                                        .background(swatch, RoundedCornerShape(3.dp))
                                        .border(1.dp, Color.Gray.copy(alpha = 0.4f), RoundedCornerShape(3.dp))
                                )
                            }
                            if (isActive) {
                                Text("✓", color = TallyColors.AccentLink, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp)
                            }
                        }
                    }
                }
                item {
                    val isCustom = currentThemeId == "custom"
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(
                                width = if (isCustom) 2.dp else 1.dp,
                                color = if (isCustom) TallyColors.AccentLink else TallyColors.Line,
                                shape = RoundedCornerShape(6.dp)
                            )
                            .background(TallyColors.IceSoft, RoundedCornerShape(6.dp))
                            .clickable { onOpenCustom() }
                            .padding(horizontal = 10.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Custom Theme (Color Palette)", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                            Text("Build your own theme with custom colors", fontSize = 11.sp, color = TallyColors.Muted)
                        }
                        Text("Customize →", color = TallyColors.AccentLink, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)
            ) { Text("Done", color = TallyColors.OnPrimary) }
        }
    )
}

@Composable
fun CustomThemeDialog(
    initialDark: Boolean,
    initialHeader: Color,
    initialAccent: Color,
    initialHighlight: Color,
    initialBg: Color,
    initialText: Color,
    onApply: (Boolean, Color, Color, Color, Color, Color) -> Unit,
    onDismiss: () -> Unit
) {
    var isDark by remember { mutableStateOf(initialDark) }
    var header by remember { mutableStateOf(initialHeader) }
    var accent by remember { mutableStateOf(initialAccent) }
    var highlight by remember { mutableStateOf(initialHighlight) }
    var bg by remember { mutableStateOf(initialBg) }
    var text by remember { mutableStateOf(initialText) }

    val headerChoices = listOf(Color(0xFF194D27), Color(0xFF1D365D), Color(0xFF09090B), Color(0xFF7F1D1D), Color(0xFF312E81), Color(0xFF581C87), Color(0xFF78350F), Color(0xFF115E59))
    val accentChoices = listOf(Color(0xFF266B38), Color(0xFF2A4B7C), Color(0xFF27272A), Color(0xFF991B1B), Color(0xFF4338CA), Color(0xFF7E22CE), Color(0xFF92400E), Color(0xFF0F766E))
    val highlightChoices = listOf(Color(0xFFFFE066), Color(0xFFFACC15), Color(0xFFFDE047), Color(0xFFFFD166), Color(0xFF4ADE80), Color(0xFF38BDF8), Color(0xFFFB7185), Color(0xFFF59E0B))
    val bgChoices = listOf(Color(0xFFFFFFFF), Color(0xFFF3FAF4), Color(0xFFF8FAFC), Color(0xFFFDF9EF), Color(0xFF09090B), Color(0xFF0B1120), Color(0xFF06110A), Color(0xFF140C09))
    val textChoices = listOf(Color(0xFF14261A), Color(0xFF1A2433), Color(0xFF0F172A), Color(0xFF2E1D0D), Color(0xFFF4F4F5), Color(0xFFECFDF5), Color(0xFFF5EBE0), Color(0xFFE2E8F0))

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Custom Theme Palette", fontWeight = FontWeight.Bold) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Dark Mode", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                    Switch(
                        checked = isDark,
                        onCheckedChange = { checked ->
                            isDark = checked
                            if (checked) {
                                bg = Color(0xFF09090B)
                                text = Color(0xFFF4F4F5)
                            } else {
                                bg = Color(0xFFFFFFFF)
                                text = Color(0xFF1A2433)
                            }
                        }
                    )
                }
                PaletteRow("Top Header", headerChoices, header) { header = it }
                PaletteRow("Accent / Menu", accentChoices, accent) { accent = it }
                PaletteRow("Highlight / Gold", highlightChoices, highlight) { highlight = it }
                PaletteRow("Background", bgChoices, bg) { bg = it }
                PaletteRow("Text Color", textChoices, text) { text = it }
            }
        },
        confirmButton = {
            Button(
                onClick = { onApply(isDark, header, accent, highlight, bg, text) },
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)
            ) { Text("Apply Theme", color = TallyColors.OnPrimary) }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}

@Composable
fun PaletteRow(label: String, choices: List<Color>, selected: Color, onPick: (Color) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TallyColors.Muted)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            choices.forEach { color ->
                val isSel = color == selected
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .background(color, RoundedCornerShape(4.dp))
                        .border(
                            width = if (isSel) 2.dp else 1.dp,
                            color = if (isSel) TallyColors.Gold else Color.Gray.copy(alpha = 0.5f),
                            shape = RoundedCornerShape(4.dp)
                        )
                        .clickable { onPick(color) }
                )
            }
        }
    }
}

@Composable
fun CurrencySlideStrip(snapshot: WorkspaceSnapshot, statusLabel: String) {
    val baseCode = snapshot.activeCompany?.currency ?: "INR"
    val nonBase = remember(snapshot.currencies) {
        val featured = listOf("USD", "EUR", "GBP", "AED", "JPY", "SGD", "AUD", "CAD", "SAR", "CHF", "CNY", "KRW", "THB", "MYR", "QAR", "KWD")
        snapshot.currencies
            .filter { !it.isBase && it.exchangeRateBp > 0L }
            .sortedWith(compareBy({
                val idx = featured.indexOf(it.code)
                if (idx == -1) 999 else idx
            }, { it.code }))
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, TallyColors.Line, RoundedCornerShape(4.dp))
            .background(TallyColors.SurfaceAlt, RoundedCornerShape(4.dp))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(TallyColors.Ice)
                .padding(horizontal = 10.dp, vertical = 5.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("LIVE WORLD CURRENCY SLIDE", fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.AccentInk)
            Text(statusLabel, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TallyColors.Green)
        }
        if (nonBase.isEmpty()) {
            Text(
                "Fetching live world currency rates automatically...",
                fontSize = 11.sp,
                color = TallyColors.Muted,
                modifier = Modifier.padding(10.dp)
            )
        } else {
            val listState = rememberLazyListState()
            LaunchedEffect(nonBase.size) {
                while (true) {
                    kotlinx.coroutines.delay(50L)
                    if (!listState.isScrollInProgress) {
                        val moved = listState.scrollBy(1.2f)
                        if (moved < 0.5f && nonBase.isNotEmpty()) {
                            listState.scrollToItem(0)
                        }
                    }
                }
            }
            LazyRow(
                state = listState,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(nonBase, key = { it.id }) { c ->
                    val rate = c.exchangeRateBp / 10000.0
                    val inv = if (rate > 0.0) 1.0 / rate else 0.0
                    Column(
                        modifier = Modifier
                            .width(150.dp)
                            .border(1.dp, TallyColors.Line, RoundedCornerShape(4.dp))
                            .background(TallyColors.White, RoundedCornerShape(4.dp))
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Text("${c.code} (${c.symbol})", fontWeight = FontWeight.ExtraBold, fontSize = 12.sp, color = TallyColors.AccentInk)
                        Text("1 ${c.code} = ${"%.2f".format(inv)} $baseCode", fontSize = 10.sp, color = TallyColors.Ink)
                        Text("1 $baseCode = ${"%.4f".format(rate)} ${c.code}", fontSize = 10.sp, color = TallyColors.Muted)
                    }
                }
            }
        }
    }
}

@Composable
fun CurrenciesScreen(
    snapshot: WorkspaceSnapshot,
    statusLabel: String
) {
    val baseCode = snapshot.activeCompany?.currency ?: "INR"
    var query by remember { mutableStateOf("") }

    val filtered = remember(snapshot.currencies, query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) snapshot.currencies
        else snapshot.currencies.filter {
            it.code.lowercase().contains(q) ||
                it.name.lowercase().contains(q) ||
                it.symbol.lowercase().contains(q)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        CurrencySlideStrip(snapshot = snapshot, statusLabel = statusLabel)
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Search ${snapshot.currencies.size} currencies (USD, $, Euro...)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            items(filtered, key = { it.id }) { c ->
                val rate = c.exchangeRateBp / 10000.0
                val inverse = if (rate > 0.0) 1.0 / rate else 0.0
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(4.dp))
                        .background(TallyColors.SurfaceAlt, RoundedCornerShape(4.dp))
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("${c.code} (${c.symbol}) · ${c.name}", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Text(
                            if (c.isBase) "Base currency (1.0000)"
                            else "1 $baseCode = ${"%.4f".format(rate)} ${c.code}   |   1 ${c.code} = ${"%.4f".format(inverse)} $baseCode",
                            fontSize = 11.sp,
                            color = TallyColors.Muted
                        )
                    }
                    Text(
                        if (c.isBase) "Base" else "● Auto",
                        color = TallyColors.Green,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.sp
                    )
                }
            }
        }
    }
}
