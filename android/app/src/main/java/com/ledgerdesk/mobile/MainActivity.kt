package com.ledgerdesk.mobile

import android.content.Context
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import com.ledgerdesk.mobile.data.*
import com.ledgerdesk.mobile.ui.LEDGER_THEMES
import com.ledgerdesk.mobile.ui.TallyColors
import com.ledgerdesk.mobile.ui.formatInr
import com.ledgerdesk.mobile.ui.formatNetBalance
import kotlinx.coroutines.launch
import java.time.LocalDate
import kotlin.math.abs
import kotlin.math.roundToLong

enum class AppTab(val label: String, val icon: String) {
    HOME("Home", "🏠"),
    VOUCHERS("Vouchers", "🧾"),
    BOOKS("Books", "📒"),
    REPORTS("Reports", "📊")
}

enum class SubPage(val title: String) {
    NONE(""),
    FINAL_ACCOUNTS("Final Accounts"),
    TRIAL_BALANCE("Trial Balance"),
    STOCK_SUMMARY("Stock Summary"),
    RATIO_ANALYSIS("Ratio Analysis"),
    CURRENCIES("Live World Currencies"),
    THEMES("Theme Studio"),
    SYNC("Sync & Device Storage")
}

class MainActivity : ComponentActivity() {
    private lateinit var db: LedgerDatabaseHelper

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        db = LedgerDatabaseHelper(this)
        setContent {
            val scheme = if (TallyColors.isDark) {
                darkColorScheme(
                    primary = TallyColors.AccentLink,
                    onPrimary = Color(0xFF152847),
                    secondary = TallyColors.Gold,
                    onSecondary = Color(0xFF152847),
                    background = TallyColors.White,
                    surface = TallyColors.SurfaceAlt,
                    surfaceVariant = TallyColors.IceSoft,
                    surfaceContainer = TallyColors.White,
                    surfaceContainerHigh = TallyColors.SurfaceAlt,
                    onBackground = TallyColors.Ink,
                    onSurface = TallyColors.Ink,
                    onSurfaceVariant = TallyColors.Muted,
                    outline = TallyColors.Line
                )
            } else {
                lightColorScheme(
                    primary = TallyColors.Navy,
                    onPrimary = TallyColors.OnPrimary,
                    secondary = TallyColors.Gold,
                    onSecondary = Color(0xFF152847),
                    background = TallyColors.White,
                    surface = TallyColors.SurfaceAlt,
                    surfaceVariant = TallyColors.IceSoft,
                    surfaceContainer = TallyColors.White,
                    surfaceContainerHigh = TallyColors.SurfaceAlt,
                    onBackground = TallyColors.Ink,
                    onSurface = TallyColors.Ink,
                    onSurfaceVariant = TallyColors.Muted,
                    outline = TallyColors.Line
                )
            }
            MaterialTheme(colorScheme = scheme) {
                var showSplash by remember { mutableStateOf(true) }
                LaunchedEffect(Unit) {
                    kotlinx.coroutines.delay(2600L)
                    showSplash = false
                }
                Box(modifier = Modifier.fillMaxSize()) {
                    LedgerDeskRootApp(db)
                    AnimatedVisibility(
                        visible = showSplash,
                        exit = fadeOut(animationSpec = tween(450)) + scaleOut(targetScale = 1.08f, animationSpec = tween(450))
                    ) {
                        LedgerDeskEntranceSplash()
                    }
                }
            }
        }
    }
}

@Composable
fun LedgerDeskRootApp(db: LedgerDatabaseHelper) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { context.getSharedPreferences("ledgerdesk_prefs", Context.MODE_PRIVATE) }

    var snapshot by remember { mutableStateOf(db.loadWorkspace()) }
    var activeTab by remember { mutableStateOf(AppTab.HOME) }
    var subPage by remember { mutableStateOf(SubPage.NONE) }
    var showCreateCompany by remember { mutableStateOf(false) }
    var showCreateLedger by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var currentUser by remember { mutableStateOf(FirebaseAuth.getInstance().currentUser) }

    DisposableEffect(Unit) {
        val auth = FirebaseAuth.getInstance()
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            currentUser = firebaseAuth.currentUser
        }
        auth.addAuthStateListener(listener)
        onDispose { auth.removeAuthStateListener(listener) }
    }
    var showThemePicker by remember { mutableStateOf(false) }
    var showCustomTheme by remember { mutableStateOf(false) }
    var syncHost by remember { mutableStateOf(prefs.getString("sync_host", "192.168.0.5:4789") ?: "192.168.0.5:4789") }
    var currencySyncStatus by remember { mutableStateOf("● Connecting...") }

    fun reload() {
        snapshot = db.loadWorkspace()
    }

    fun toast(msg: String) {
        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
    }

    LaunchedEffect(Unit) {
        if (db.restoreFromStorageIfEmpty()) {
            snapshot = db.loadWorkspace()
            toast("Restored company data from Storage!")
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

    LaunchedEffect(snapshot.activeCompany?.id) {
        val cid = snapshot.activeCompany?.id ?: return@LaunchedEffect
        val base = snapshot.activeCompany?.currency ?: "INR"
        while (true) {
            runCatching {
                val live = CurrencyRepository.fetchLiveRates(base)
                val count = db.syncLiveCurrencies(cid, live.rates)
                snapshot = db.loadWorkspace()
                currencySyncStatus = "● Live ($count)"
            }.onFailure {
                currencySyncStatus = if (snapshot.currencies.size > 1) "● Cached (${snapshot.currencies.size})" else "● Offline"
            }
            kotlinx.coroutines.delay(5 * 60 * 1000L)
        }
    }

    val importSqliteLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            runCatching {
                val bytes = context.contentResolver.openInputStream(uri)?.readBytes() ?: error("Could not read file")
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

    if (currentUser == null) {
        FirebaseAuthGateScreen {
            currentUser = FirebaseAuth.getInstance().currentUser
        }
        return
    }

    Scaffold(
        containerColor = TallyColors.White,
        topBar = {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Brush.horizontalGradient(listOf(TallyColors.NavyDark, TallyColors.Navy)))
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(TallyColors.Gold),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("L", color = Color(0xFF152847), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                        }
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("LedgerDesk", color = TallyColors.OnPrimary, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                                Text(
                                    "PRIME",
                                    color = TallyColors.Gold,
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(Color.White.copy(alpha = 0.16f))
                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                            Text(
                                snapshot.activeCompany?.name ?: "Tap + to create company",
                                color = Color.White.copy(alpha = 0.8f),
                                fontSize = 11.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.15f))
                            .border(1.dp, Color.White.copy(alpha = 0.28f), CircleShape)
                            .clickable { showSettings = true },
                        contentAlignment = Alignment.Center
                    ) {
                        Text("⚙", color = TallyColors.OnPrimary, fontSize = 19.sp)
                    }
                }

                if (subPage != SubPage.NONE) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(TallyColors.IceSoft)
                            .clickable { subPage = SubPage.NONE }
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("←", color = TallyColors.AccentLink, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
                            Text(subPage.title, color = TallyColors.AccentInk, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                        Text(
                            "Back",
                            color = TallyColors.AccentLink,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(TallyColors.Ice)
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }
                    HorizontalDivider(color = TallyColors.Line)
                }
            }
        },
        bottomBar = {
            // Floating Pill Bottom Navigation
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TallyColors.White)
                    .padding(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .shadow(8.dp, RoundedCornerShape(22.dp))
                        .clip(RoundedCornerShape(22.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(22.dp))
                        .padding(horizontal = 6.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    AppTab.entries.forEach { tab ->
                        val selected = subPage == SubPage.NONE && activeTab == tab
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (selected) TallyColors.Navy else Color.Transparent)
                                .clickable {
                                    subPage = SubPage.NONE
                                    activeTab = tab
                                }
                                .padding(vertical = 8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(tab.icon, fontSize = 15.sp)
                            Text(
                                tab.label,
                                fontSize = 10.sp,
                                fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.Medium,
                                color = if (selected) TallyColors.OnPrimary else TallyColors.Muted,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        },
        floatingActionButton = {
            if (subPage == SubPage.NONE && (activeTab == AppTab.HOME || activeTab == AppTab.BOOKS) && snapshot.activeCompany != null) {
                FloatingActionButton(
                    onClick = { activeTab = AppTab.VOUCHERS },
                    containerColor = TallyColors.Gold,
                    contentColor = Color(0xFF152847),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Text("＋", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (subPage != SubPage.NONE) {
                when (subPage) {
                    SubPage.FINAL_ACCOUNTS -> FinalAccountsScreen(snapshot)
                    SubPage.TRIAL_BALANCE -> TrialBalanceDetailScreen(snapshot)
                    SubPage.STOCK_SUMMARY -> StockDetailScreen(snapshot.stockSummary)
                    SubPage.RATIO_ANALYSIS -> RatiosDetailScreen(snapshot)
                    SubPage.CURRENCIES -> CurrenciesDetailScreen(snapshot, currencySyncStatus)
                    SubPage.THEMES -> ThemesStudioScreen(
                        currentThemeId = TallyColors.currentThemeId,
                        onSelectTheme = { theme ->
                            TallyColors.applyTheme(theme.id)
                            prefs.edit().putString("theme_id", theme.id).apply()
                            toast("Theme: ${theme.name}")
                        },
                        initialDark = prefs.getBoolean("custom_is_dark", false),
                        initialHeader = Color(prefs.getInt("custom_header", 0xFF194D27.toInt())),
                        initialAccent = Color(prefs.getInt("custom_accent", 0xFF266B38.toInt())),
                        initialHighlight = Color(prefs.getInt("custom_highlight", 0xFFFFE066.toInt())),
                        initialBg = Color(prefs.getInt("custom_bg", 0xFFFFFFFF.toInt())),
                        initialText = Color(prefs.getInt("custom_text", 0xFF14261A.toInt())),
                        onApplyCustom = { isDark, header, accent, highlight, bg, text ->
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
                            toast("Custom Theme Applied!")
                        }
                    )
                    SubPage.SYNC -> SyncAndStorageScreen(
                        host = syncHost,
                        exportDbBytes = { db.exportDatabaseBytes() },
                        companyName = snapshot.activeCompany?.name ?: "",
                        onRestoreDbBytes = { bytes ->
                            db.replaceDatabaseBytes(bytes)
                            reload()
                            subPage = SubPage.NONE
                            activeTab = AppTab.HOME
                        },
                        onToast = { toast(it) },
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
                                    toast("Synced database from Desktop!")
                                    subPage = SubPage.NONE
                                    activeTab = AppTab.HOME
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
                    SubPage.NONE -> Unit
                }
            } else {
                when (activeTab) {
                    AppTab.HOME -> HomeDashboardScreen(
                        snapshot = snapshot,
                        currencySyncStatus = currencySyncStatus,
                        onSelectCompany = { id ->
                            db.setActiveCompany(id)
                            reload()
                        },
                        onCreateCompany = { showCreateCompany = true },
                        onCreateLedger = { showCreateLedger = true },
                        onOpenTab = { activeTab = it },
                        onOpenSubPage = { subPage = it }
                    )
                    AppTab.VOUCHERS -> VoucherComposerScreen(
                        snapshot = snapshot,
                        onSave = { type, date, narration, lines, pushToDesktop ->
                            val cid = snapshot.activeCompany?.id ?: return@VoucherComposerScreen
                            runCatching {
                                db.createVoucher(cid, type, date, narration, lines)
                                reload()
                                if (pushToDesktop) {
                                    scope.launch {
                                        runCatching {
                                            SyncClient.pushVoucher(syncHost, cid, type, date, narration, lines)
                                            toast("Saved & synced to Desktop!")
                                        }.onFailure {
                                            toast("Saved locally (Desktop sync failed: ${it.message})")
                                        }
                                    }
                                } else {
                                    toast("Voucher posted!")
                                }
                            }.onFailure { toast(it.message ?: "Error") }
                        }
                    )
                    AppTab.BOOKS -> BooksHubScreen(
                        snapshot = snapshot,
                        onCreateLedger = { showCreateLedger = true }
                    )
                    AppTab.REPORTS -> ReportsHubScreen(
                        snapshot = snapshot,
                        onOpenSubPage = { subPage = it }
                    )
                }
            }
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
                subPage = SubPage.SYNC
            },
            onOpenThemes = {
                showSettings = false
                subPage = SubPage.THEMES
            },
            userEmail = currentUser?.email ?: currentUser?.displayName ?: "Signed In",
            onCheckUpdates = {
                scope.launch {
                    runCatching {
                        val info = checkGitHubAppUpdate("1.3.0")
                        if (info.hasUpdate) {
                            toast("Update v${info.latestVersion} available! Opening download...")
                            context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(info.downloadUrl)))
                        } else {
                            toast("LedgerDesk is up to date (v${info.currentVersion}).")
                        }
                    }.onFailure { toast(it.message ?: "Update check failed") }
                }
            },
            onSignOut = {
                showSettings = false
                FirebaseAuth.getInstance().signOut()
                currentUser = null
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
fun HomeDashboardScreen(
    snapshot: WorkspaceSnapshot,
    currencySyncStatus: String,
    onSelectCompany: (String) -> Unit,
    onCreateCompany: () -> Unit,
    onCreateLedger: () -> Unit,
    onOpenTab: (AppTab) -> Unit,
    onOpenSubPage: (SubPage) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        val company = snapshot.activeCompany
        if (company == null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(Brush.linearGradient(listOf(TallyColors.NavyDark, TallyColors.Navy)))
                    .padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("WELCOME TO LEDGERDESK", fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.Gold)
                Text("Modern Business Accounting", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.OnPrimary)
                Text("Create a company workspace on your phone or sync directly from your Desktop.", fontSize = 13.sp, color = Color.White.copy(alpha = 0.84f))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = onCreateCompany,
                        colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Gold),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) { Text("＋ Create Company", color = Color(0xFF152847), fontWeight = FontWeight.Bold, fontSize = 12.sp) }
                    OutlinedButton(
                        onClick = { onOpenSubPage(SubPage.SYNC) },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) { Text("Sync Desktop", color = TallyColors.OnPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
                }
            }
        } else {
            // Hero Financial Card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(Brush.linearGradient(listOf(TallyColors.NavyDark, TallyColors.Navy)))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("NET PROFIT / (LOSS)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.72f))
                        Text(formatInr(snapshot.netProfitMinor), fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.OnPrimary)
                    }
                    Text(
                        LocalDate.now().toString(),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = TallyColors.Gold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color.White.copy(alpha = 0.14f))
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    GlassMetricPill("Total Debits", formatInr(snapshot.totalDebits), Modifier.weight(1f))
                    GlassMetricPill("Total Credits", formatInr(snapshot.totalCredits), Modifier.weight(1f))
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    GlassMetricPill("Ledgers", "${snapshot.ledgers.size}", Modifier.weight(1f))
                    GlassMetricPill("Vouchers", "${snapshot.recentVouchers.size}", Modifier.weight(1f))
                    GlassMetricPill("Stock Items", "${snapshot.stockSummary.size}", Modifier.weight(1f))
                }

                if (snapshot.companies.size > 1) {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(snapshot.companies) { c ->
                            val active = c.id == company.id
                            Text(
                                c.name,
                                fontSize = 11.sp,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                color = if (active) Color(0xFF152847) else TallyColors.OnPrimary,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (active) TallyColors.Gold else Color.White.copy(alpha = 0.16f))
                                    .clickable { onSelectCompany(c.id) }
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }

            // Live Currency Ticker Slide
            CurrencySlideStrip(snapshot = snapshot, statusLabel = currencySyncStatus, onClick = { onOpenSubPage(SubPage.CURRENCIES) })

            // Quick Action Pills
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                QuickActionPill("🧾", "Voucher", Modifier.weight(1f)) { onOpenTab(AppTab.VOUCHERS) }
                QuickActionPill("✍️", "Ledger", Modifier.weight(1f), onCreateLedger)
                QuickActionPill("🏢", "Company", Modifier.weight(1f), onCreateCompany)
                QuickActionPill("💱", "Rates", Modifier.weight(1f)) { onOpenSubPage(SubPage.CURRENCIES) }
            }

            // Recent Activity Feed
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("RECENT ACTIVITY", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.Muted)
                Text(
                    "See all →",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = TallyColors.AccentLink,
                    modifier = Modifier.clickable { onOpenTab(AppTab.BOOKS) }
                )
            }

            if (snapshot.recentVouchers.isEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
                        .padding(18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text("No transactions yet", fontWeight = FontWeight.Bold, color = TallyColors.Ink, fontSize = 14.sp)
                    Text("Tap ＋ below to record your first voucher.", fontSize = 12.sp, color = TallyColors.Muted)
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    snapshot.recentVouchers.take(4).forEach { v ->
                        VoucherTimelineCard(v)
                    }
                }
            }
        }
    }
}

@Composable
fun GlassMetricPill(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White.copy(alpha = 0.13f))
            .padding(horizontal = 10.dp, vertical = 8.dp)
    ) {
        Text(label, fontSize = 9.sp, color = Color.White.copy(alpha = 0.76f), fontWeight = FontWeight.SemiBold)
        Text(value, fontSize = 12.sp, color = TallyColors.OnPrimary, fontWeight = FontWeight.ExtraBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun QuickActionPill(icon: String, label: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(TallyColors.SurfaceAlt)
            .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(icon, fontSize = 18.sp)
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TallyColors.Ink, maxLines = 1)
    }
}

@Composable
fun VoucherTimelineCard(v: VoucherSummary) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(TallyColors.SurfaceAlt)
            .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(TallyColors.voucherColor(v.type).copy(alpha = 0.16f)),
            contentAlignment = Alignment.Center
        ) {
            Text(
                v.type.take(2).uppercase(),
                color = TallyColors.voucherColor(v.type),
                fontWeight = FontWeight.ExtraBold,
                fontSize = 12.sp
            )
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                v.narration.ifBlank { "${v.type} ${v.voucherCode}" },
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                color = TallyColors.Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text("${v.type} · ${v.voucherCode} · ${v.date}", fontSize = 11.sp, color = TallyColors.Muted)
        }
        Text(formatInr(v.totalMinor), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.AccentInk)
    }
}

@Composable
fun VoucherComposerScreen(
    snapshot: WorkspaceSnapshot,
    onSave: (type: String, date: String, narration: String, lines: List<Triple<String, Long, Long>>, pushToDesktop: Boolean) -> Unit
) {
    val ledgers = snapshot.ledgers
    if (snapshot.activeCompany == null || ledgers.size < 2) {
        Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
            Text("Create a company with at least 2 ledgers first.", color = TallyColors.Muted)
        }
        return
    }

    val types = listOf("Payment", "Receipt", "Sales", "Purchase", "Contra", "Journal")
    var type by remember { mutableStateOf("Payment") }
    var date by remember { mutableStateOf(LocalDate.now().toString()) }
    var narration by remember { mutableStateOf("") }
    var debitLedger by remember { mutableStateOf(ledgers.first()) }
    var creditLedger by remember { mutableStateOf(ledgers.getOrElse(1) { ledgers.first() }) }
    var amountText by remember { mutableStateOf("") }
    var pushToDesktop by remember { mutableStateOf(true) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Type Chip Carousel
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(types) { t ->
                val selected = t == type
                Text(
                    t,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (selected) Color.White else TallyColors.Ink,
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (selected) TallyColors.voucherColor(t) else TallyColors.SurfaceAlt)
                        .border(1.dp, if (selected) TallyColors.voucherColor(t) else TallyColors.Line, RoundedCornerShape(12.dp))
                        .clickable { type = t }
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                )
            }
        }

        // Details Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(TallyColors.SurfaceAlt)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(18.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedTextField(
                value = date,
                onValueChange = { date = it },
                label = { Text("Voucher Date (YYYY-MM-DD)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            LedgerSelectorCard("DEBIT (DR)", TallyColors.Green, ledgers, debitLedger) { debitLedger = it }
            LedgerSelectorCard("CREDIT (CR)", TallyColors.Red, ledgers, creditLedger) { creditLedger = it }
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
                label = { Text("Narration / Notes") },
                modifier = Modifier.fillMaxWidth()
            )
        }

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Checkbox(checked = pushToDesktop, onCheckedChange = { pushToDesktop = it })
            Text("Also sync to Desktop over Wi-Fi / USB", fontSize = 12.sp, color = TallyColors.Ink)
        }

        Button(
            onClick = {
                val minor = ((amountText.toDoubleOrNull() ?: 0.0) * 100.0).roundToLong()
                onSave(
                    type,
                    date,
                    narration,
                    listOf(Triple(debitLedger.id, minor, 0L), Triple(creditLedger.id, 0L, minor)),
                    pushToDesktop
                )
                amountText = ""
                narration = ""
            },
            colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(50.dp)
        ) {
            Text("Post $type Voucher", color = TallyColors.OnPrimary, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp)
        }
    }
}

@Composable
fun LedgerSelectorCard(
    badge: String,
    badgeColor: Color,
    ledgers: List<Ledger>,
    selected: Ledger,
    onSelect: (Ledger) -> Unit
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(TallyColors.White)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(12.dp))
                .clickable { expanded = true }
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    badge,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(badgeColor)
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                )
                Column {
                    Text(selected.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                    Text(selected.groupName, fontSize = 11.sp, color = TallyColors.Muted)
                }
            }
            Text("▼", fontSize = 11.sp, color = TallyColors.Muted)
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            ledgers.forEach { ledger ->
                DropdownMenuItem(
                    text = { Text("${ledger.name} (${ledger.groupName})") },
                    onClick = { onSelect(ledger); expanded = false }
                )
            }
        }
    }
}

@Composable
fun BooksHubScreen(snapshot: WorkspaceSnapshot, onCreateLedger: () -> Unit) {
    var tabIndex by remember { mutableStateOf(0) }
    var search by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Segmented Switcher
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(TallyColors.IceSoft)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                .padding(4.dp)
        ) {
            listOf("Day Book (${snapshot.recentVouchers.size})", "Accounts (${snapshot.ledgers.size})").forEachIndexed { idx, label ->
                val active = tabIndex == idx
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (active) TallyColors.Navy else Color.Transparent)
                        .clickable { tabIndex = idx }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        label,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (active) TallyColors.OnPrimary else TallyColors.Muted
                    )
                }
            }
        }

        if (tabIndex == 0) {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(snapshot.recentVouchers) { v -> VoucherTimelineCard(v) }
            }
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = search,
                    onValueChange = { search = it },
                    label = { Text("Search ledgers...") },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                Button(
                    onClick = onCreateLedger,
                    colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy),
                    shape = RoundedCornerShape(12.dp)
                ) { Text("＋ Add", color = TallyColors.OnPrimary) }
            }
            val balanceById = snapshot.trialBalance.associateBy { it.id }
            val filtered = snapshot.ledgers.filter {
                search.isBlank() || it.name.contains(search, ignoreCase = true) || it.groupName.contains(search, ignoreCase = true)
            }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(filtered) { ledger ->
                    val net = balanceById[ledger.id]?.netMinor ?: 0L
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(TallyColors.SurfaceAlt)
                            .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(ledger.name, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.Ink)
                            Text(ledger.groupName, fontSize = 12.sp, color = TallyColors.Muted)
                        }
                        Text(formatNetBalance(net), fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = TallyColors.AccentInk)
                    }
                }
            }
        }
    }
}

@Composable
fun ReportsHubScreen(snapshot: WorkspaceSnapshot, onOpenSubPage: (SubPage) -> Unit) {
    val reports = listOf(
        Triple("📊", "Final Accounts", "Trading A/c, Profit & Loss & Balance Sheet") to SubPage.FINAL_ACCOUNTS,
        Triple("🧮", "Trial Balance", "Debit & Credit Ledger Totals") to SubPage.TRIAL_BALANCE,
        Triple("📦", "Stock Summary", "${snapshot.stockSummary.size} Inventory Items") to SubPage.STOCK_SUMMARY,
        Triple("🎯", "Ratio Analysis", "Working Capital & Profitability") to SubPage.RATIO_ANALYSIS,
        Triple("💱", "Live World Currencies", "${snapshot.currencies.size} Auto-Synced Currencies") to SubPage.CURRENCIES,
        Triple("🔄", "Sync & Device Storage", "Desktop Wi-Fi Sync & Auto-Backup") to SubPage.SYNC
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        items(reports) { (meta, page) ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(TallyColors.SurfaceAlt)
                    .border(1.dp, TallyColors.Line, RoundedCornerShape(18.dp))
                    .clickable { onOpenSubPage(page) }
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(46.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(TallyColors.IceSoft),
                    contentAlignment = Alignment.Center
                ) {
                    Text(meta.first, fontSize = 21.sp)
                }
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(meta.second, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.Ink)
                    Text(meta.third, fontSize = 12.sp, color = TallyColors.Muted)
                }
                Text("→", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TallyColors.AccentLink)
            }
        }
    }
}

@Composable
fun FinalAccountsScreen(snapshot: WorkspaceSnapshot) {
    var sectionTab by remember { mutableStateOf(0) } // 0 = Trading A/c, 1 = Profit & Loss, 2 = Balance Sheet
    val gp = snapshot.grossProfitMinor
    val tradingDr = if (gp >= 0L) snapshot.tradingExpenseRows + StatementRow("gp-cd", "Gross Profit c/d", "Trading Result", gp) else snapshot.tradingExpenseRows
    val tradingCr = if (gp < 0L) snapshot.tradingIncomeRows + StatementRow("gl-cd", "Gross Loss c/d", "Trading Result", -gp) else snapshot.tradingIncomeRows
    val plDr = if (gp < 0L) listOf(StatementRow("gl-bd", "Gross Loss b/d", "From Trading A/c", -gp)) + snapshot.indirectExpenseRows else snapshot.indirectExpenseRows
    val plCr = if (gp >= 0L) listOf(StatementRow("gp-bd", "Gross Profit b/d", "From Trading A/c", gp)) + snapshot.indirectIncomeRows else snapshot.indirectIncomeRows

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(Brush.horizontalGradient(listOf(TallyColors.NavyDark, TallyColors.Navy)))
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(if (gp >= 0L) "GROSS PROFIT" else "GROSS LOSS", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.78f))
                Text(formatInr(kotlin.math.abs(gp)), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.Gold)
            }
            Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(if (snapshot.netProfitMinor >= 0L) "NET PROFIT" else "NET LOSS", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.78f))
                Text(formatInr(kotlin.math.abs(snapshot.netProfitMinor)), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.OnPrimary)
            }
            Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                Text("ASSETS TOTAL", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.78f))
                Text(formatInr(snapshot.assetTotalMinor), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.Gold)
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(TallyColors.IceSoft)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                .padding(4.dp)
        ) {
            listOf("Trading A/c", "Profit & Loss", "Balance Sheet").forEachIndexed { idx, label ->
                val active = sectionTab == idx
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (active) TallyColors.Navy else Color.Transparent)
                        .clickable { sectionTab = idx }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (active) TallyColors.OnPrimary else TallyColors.Muted)
                }
            }
        }

        val leftHeader = when (sectionTab) {
            0 -> "DEBIT (EXPENSES / PURCHASES)"
            1 -> "DEBIT (INDIRECT EXPENSES)"
            else -> "ASSETS (${formatInr(snapshot.assetTotalMinor)})"
        }
        val rightHeader = when (sectionTab) {
            0 -> "CREDIT (INCOME / SALES)"
            1 -> "CREDIT (INDIRECT INCOME)"
            else -> "LIABILITIES & CAPITAL (${formatInr(snapshot.liabilityTotalMinor)})"
        }
        val leftRows = when (sectionTab) {
            0 -> tradingDr
            1 -> plDr
            else -> snapshot.assetRows
        }
        val rightRows = when (sectionTab) {
            0 -> tradingCr
            1 -> plCr
            else -> snapshot.liabilityRows
        }

        LazyColumn(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item { Text(leftHeader, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = if (sectionTab == 2) TallyColors.Navy else TallyColors.Red) }
            items(leftRows) { row ->
                Row(
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(TallyColors.SurfaceAlt).border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp)).padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(row.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Text(row.groupName, fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text(formatInr(row.amountMinor), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.AccentInk)
                }
            }
            item {
                Spacer(Modifier.height(4.dp))
                Text(rightHeader, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.Green)
            }
            items(rightRows) { row ->
                Row(
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(TallyColors.SurfaceAlt).border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp)).padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(row.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Text(row.groupName, fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text(formatInr(row.amountMinor), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.AccentInk)
                }
            }
            if (sectionTab == 2) {
                item {
                    val diff = snapshot.assetTotalMinor - snapshot.liabilityTotalMinor
                    Row(
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(TallyColors.IceSoft).border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp)).padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Balance Difference", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Text(formatInr(diff), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.Navy)
                    }
                }
            }
        }
    }
}

@Composable
fun StatementDetailScreen(
    tabA: String,
    tabB: String,
    rowsA: List<StatementRow>,
    rowsB: List<StatementRow>,
    totalA: Long,
    totalB: Long,
    summaryLabel: String,
    summaryValue: Long
) {
    var tab by remember { mutableStateOf(0) }
    val activeRows = if (tab == 0) rowsA else rowsB
    val activeTotal = if (tab == 0) totalA else totalB

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(Brush.horizontalGradient(listOf(TallyColors.NavyDark, TallyColors.Navy)))
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(summaryLabel, color = Color.White.copy(alpha = 0.85f), fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text(formatInr(summaryValue), color = TallyColors.Gold, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(TallyColors.IceSoft)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                .padding(4.dp)
        ) {
            listOf("$tabA (${formatInr(totalA)})", "$tabB (${formatInr(totalB)})").forEachIndexed { idx, label ->
                val active = tab == idx
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (active) TallyColors.Navy else Color.Transparent)
                        .clickable { tab = idx }
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) TallyColors.OnPrimary else TallyColors.Muted, maxLines = 1)
                }
            }
        }

        LazyColumn(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(activeRows) { row ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(row.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Text(row.groupName, fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text(formatInr(row.amountMinor), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.AccentInk)
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(TallyColors.IceSoft)
                .padding(12.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text("Total ${if (tab == 0) tabA else tabB}", fontWeight = FontWeight.Bold, color = TallyColors.AccentInk)
            Text(formatInr(activeTotal), fontWeight = FontWeight.ExtraBold, color = TallyColors.AccentInk)
        }
    }
}

@Composable
fun TrialBalanceDetailScreen(snapshot: WorkspaceSnapshot) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(TallyColors.IceSoft)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text("TOTAL DEBITS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TallyColors.Muted)
                Text(formatInr(snapshot.totalDebits), fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = TallyColors.Green)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("TOTAL CREDITS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TallyColors.Muted)
                Text(formatInr(snapshot.totalCredits), fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = TallyColors.Red)
            }
        }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(snapshot.trialBalance) { row ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(row.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Text(row.groupName, fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text(formatNetBalance(row.netMinor), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.AccentInk)
                }
            }
        }
    }
}

@Composable
fun StockDetailScreen(itemsList: List<StockSummaryRow>) {
    if (itemsList.isEmpty()) {
        Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
            Text("No stock items in this company.", color = TallyColors.Muted)
        }
        return
    }
    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(itemsList) { item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(TallyColors.SurfaceAlt)
                    .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                    .padding(14.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(Modifier.weight(1f)) {
                    Text(item.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                    Text("${item.onHandMilli / 1000.0} ${item.unit}", fontSize = 11.sp, color = TallyColors.Muted)
                }
                Text(formatInr(item.valueMinor), fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TallyColors.AccentInk)
            }
        }
    }
}

@Composable
fun RatiosDetailScreen(snapshot: WorkspaceSnapshot) {
    val ratios = listOf(
        "Working Capital" to formatInr(snapshot.assetTotalMinor - snapshot.liabilityTotalMinor),
        "Total Assets" to formatInr(snapshot.assetTotalMinor),
        "Total Liabilities" to formatInr(snapshot.liabilityTotalMinor),
        "Total Income" to formatInr(snapshot.incomeTotalMinor),
        "Total Expenses" to formatInr(snapshot.expenseTotalMinor),
        "Net Profit / (Loss)" to formatInr(snapshot.netProfitMinor)
    )
    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        items(ratios) { (label, value) ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(TallyColors.SurfaceAlt)
                    .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                    .padding(16.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(label, fontWeight = FontWeight.Bold, color = TallyColors.Ink, fontSize = 13.sp)
                Text(value, fontWeight = FontWeight.ExtraBold, color = TallyColors.AccentInk, fontSize = 14.sp)
            }
        }
    }
}

@Composable
fun CurrencySlideStrip(snapshot: WorkspaceSnapshot, statusLabel: String, onClick: () -> Unit = {}) {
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
            .clip(RoundedCornerShape(18.dp))
            .background(TallyColors.SurfaceAlt)
            .border(1.dp, TallyColors.Line, RoundedCornerShape(18.dp))
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(TallyColors.IceSoft)
                .padding(horizontal = 12.dp, vertical = 7.dp),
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
                modifier = Modifier.padding(12.dp)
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
                modifier = Modifier.fillMaxWidth().padding(10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(nonBase, key = { it.id }) { c ->
                    val rate = c.exchangeRateBp / 10000.0
                    val inv = if (rate > 0.0) 1.0 / rate else 0.0
                    Column(
                        modifier = Modifier
                            .width(156.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(TallyColors.White)
                            .border(1.dp, TallyColors.Line, RoundedCornerShape(12.dp))
                            .padding(10.dp)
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
fun CurrenciesDetailScreen(snapshot: WorkspaceSnapshot, statusLabel: String) {
    val baseCode = snapshot.activeCompany?.currency ?: "INR"
    var query by remember { mutableStateOf("") }
    val filtered = remember(snapshot.currencies, query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) snapshot.currencies
        else snapshot.currencies.filter {
            it.code.lowercase().contains(q) || it.name.lowercase().contains(q) || it.symbol.lowercase().contains(q)
        }
    }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        CurrencySlideStrip(snapshot = snapshot, statusLabel = statusLabel)
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Search ${snapshot.currencies.size} currencies (USD, $, Euro...)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        LazyColumn(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(filtered, key = { it.id }) { c ->
                val rate = c.exchangeRateBp / 10000.0
                val inverse = if (rate > 0.0) 1.0 / rate else 0.0
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(14.dp))
                        .padding(14.dp),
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
                    Text(if (c.isBase) "Base" else "● Auto", color = TallyColors.Green, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                }
            }
        }
    }
}

@Composable
fun SyncAndStorageScreen(
    host: String,
    exportDbBytes: () -> ByteArray,
    companyName: String,
    onRestoreDbBytes: (ByteArray) -> Unit,
    onToast: (String) -> Unit,
    onHostChange: (String) -> Unit,
    onPullFromDesktop: () -> Unit,
    onImportSqlite: () -> Unit,
    onExportSqlite: () -> Unit,
    onSaveToStorage: () -> Unit,
    onRestoreFromStorage: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val storageContext = LocalContext.current
    var statusText by remember { mutableStateOf("Ready to sync") }
    var desktopStatus by remember { mutableStateOf<DesktopSyncStatus?>(null) }
    var scanning by remember { mutableStateOf(false) }
    val storageInfo = remember(statusText) { StorageBackupManager.getBackupInfo(storageContext) }

    LaunchedEffect(Unit) {
        scanning = true
        val found = SyncClient.discoverDesktop()
        scanning = false
        if (found != null) {
            onHostChange(found.hostAndPort)
            desktopStatus = found.status
            statusText = "Found ${found.status.hostname} at ${found.hostAndPort}"
        }
    }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        CloudSyncCard(
            exportDbBytes = exportDbBytes,
            companyName = companyName,
            onRestoreDbBytes = onRestoreDbBytes,
            onToast = onToast
        )

        // Desktop Sync Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(TallyColors.SurfaceAlt)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text("Desktop Wi-Fi & USB Sync", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = TallyColors.AccentInk)
            OutlinedTextField(
                value = host,
                onValueChange = onHostChange,
                label = { Text("Desktop IP:Port") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = {
                        scope.launch {
                            scanning = true
                            val found = SyncClient.discoverDesktop()
                            scanning = false
                            if (found != null) {
                                onHostChange(found.hostAndPort)
                                desktopStatus = found.status
                                statusText = "Found ${found.status.hostname}"
                            } else {
                                statusText = "Could not auto-detect Desktop."
                            }
                        }
                    },
                    enabled = !scanning,
                    modifier = Modifier.weight(1f)
                ) { Text(if (scanning) "Scanning..." else "Auto-Detect") }
                OutlinedButton(
                    onClick = {
                        scope.launch {
                            runCatching {
                                val st = SyncClient.checkStatus(host)
                                desktopStatus = st
                                statusText = "Connected to ${st.hostname} (${st.vouchers} vouchers)"
                            }.onFailure { statusText = "Error: ${it.message}" }
                        }
                    },
                    modifier = Modifier.weight(1f)
                ) { Text("Test") }
            }
            Button(
                onClick = onPullFromDesktop,
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) { Text("Pull Full Database from Desktop", color = TallyColors.OnPrimary) }
            Text(statusText, fontSize = 12.sp, color = TallyColors.AccentInk)
            desktopStatus?.let { st ->
                Text("Connected Devices (${st.connectedCount}) · ${st.hostname}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TallyColors.Muted)
                st.connectedDevices.forEach { d ->
                    Text("• ${d.name} (${d.ip}) via ${d.via}", fontSize = 11.sp, color = TallyColors.Ink)
                }
            }
        }

        // Device Storage Auto-Backup Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(TallyColors.SurfaceAlt)
                .border(1.dp, TallyColors.Line, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Device Storage Auto-Backup", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = TallyColors.AccentInk)
            Text(
                "Auto-saved to ${storageInfo.locationLabel}" + if (storageInfo.exists) " (${storageInfo.sizeBytes / 1024} KB)" else "",
                fontSize = 12.sp,
                color = TallyColors.Muted
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = onSaveToStorage, modifier = Modifier.weight(1f)) { Text("Save Now") }
                OutlinedButton(onClick = onRestoreFromStorage, modifier = Modifier.weight(1f)) { Text("Restore") }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = onImportSqlite, modifier = Modifier.weight(1f)) { Text("Import .sqlite") }
                OutlinedButton(onClick = onExportSqlite, modifier = Modifier.weight(1f)) { Text("Export .sqlite") }
            }
        }
    }
}

@Composable
fun CreateCompanyDialog(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Create Company", fontWeight = FontWeight.Bold) },
        text = { OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Company Name") }, singleLine = true) },
        confirmButton = {
            Button(onClick = { onCreate(name) }, colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)) {
                Text("Create", color = TallyColors.OnPrimary)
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
        title = { Text("Create Ledger", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Ledger Name") }, singleLine = true)
                var exp by remember { mutableStateOf(false) }
                Box {
                    OutlinedTextField(value = group, onValueChange = {}, readOnly = true, label = { Text("Group") }, modifier = Modifier.fillMaxWidth())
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
            ) { Text("Save", color = TallyColors.OnPrimary) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
fun SettingsDialog(onOpenSync: () -> Unit, onOpenThemes: () -> Unit, userEmail: String, onCheckUpdates: () -> Unit, onSignOut: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Settings", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(12.dp))
                        .clickable { onOpenSync() }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Sync", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = TallyColors.Ink)
                        Text("Wi-Fi, USB Tethering & Device Storage", fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text("→", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.AccentLink)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(12.dp))
                        .clickable { onOpenThemes() }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Themes", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = TallyColors.Ink)
                        Text("15 palettes + Custom Color Palette", fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text("→", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.AccentLink)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(12.dp))
                        .clickable { onCheckUpdates() }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Check for Updates", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = TallyColors.Ink)
                        Text("Download latest APK from GitHub Releases", fontSize = 11.sp, color = TallyColors.Muted)
                    }
                    Text("→", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = TallyColors.AccentLink)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFFFEF2F2))
                        .border(1.dp, Color(0xFFFECACA), RoundedCornerShape(12.dp))
                        .clickable { onSignOut() }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Sign Out", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color(0xFF991B1B))
                        Text(userEmail, fontSize = 11.sp, color = Color(0xFF7F1D1D))
                    }
                    Text("→", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = Color(0xFF991B1B))
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Close") } }
    )
}

@Composable
fun ThemesStudioScreen(
    currentThemeId: String,
    onSelectTheme: (com.ledgerdesk.mobile.ui.LedgerTheme) -> Unit,
    initialDark: Boolean,
    initialHeader: Color,
    initialAccent: Color,
    initialHighlight: Color,
    initialBg: Color,
    initialText: Color,
    onApplyCustom: (Boolean, Color, Color, Color, Color, Color) -> Unit
) {
    var filter by remember { mutableStateOf("all") }
    var isDark by remember { mutableStateOf(initialDark) }
    var header by remember { mutableStateOf(initialHeader) }
    var accent by remember { mutableStateOf(initialAccent) }
    var highlight by remember { mutableStateOf(initialHighlight) }
    var bg by remember { mutableStateOf(initialBg) }
    var text by remember { mutableStateOf(initialText) }

    val filters = listOf(
        "all" to "All (${LEDGER_THEMES.size})",
        "light" to "Light (${LEDGER_THEMES.count { !it.isDark }})",
        "dark" to "Dark (${LEDGER_THEMES.count { it.isDark }})",
        "custom" to "Custom Palette"
    )

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(filters) { (id, label) ->
                val active = filter == id
                Text(
                    label,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (active) TallyColors.OnPrimary else TallyColors.Ink,
                    modifier = Modifier
                        .clip(RoundedCornerShape(99.dp))
                        .background(if (active) TallyColors.Navy else TallyColors.SurfaceAlt)
                        .border(1.dp, if (active) TallyColors.Navy else TallyColors.Line, RoundedCornerShape(99.dp))
                        .clickable { filter = id }
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                )
            }
        }

        if (filter == "custom") {
            val headerChoices = listOf(Color(0xFF194D27), Color(0xFF1D365D), Color(0xFF09090B), Color(0xFF7F1D1D), Color(0xFF312E81), Color(0xFF581C87), Color(0xFF78350F), Color(0xFF115E59))
            val accentChoices = listOf(Color(0xFF266B38), Color(0xFF2A4B7C), Color(0xFF27272A), Color(0xFF991B1B), Color(0xFF4338CA), Color(0xFF7E22CE), Color(0xFF92400E), Color(0xFF0F766E))
            val highlightChoices = listOf(Color(0xFFFFE066), Color(0xFFFACC15), Color(0xFFFDE047), Color(0xFFFFD166), Color(0xFF4ADE80), Color(0xFF38BDF8), Color(0xFFFB7185), Color(0xFFF59E0B))
            val bgChoices = listOf(Color(0xFFFFFFFF), Color(0xFFF3FAF4), Color(0xFFF8FAFC), Color(0xFFFDF9EF), Color(0xFF09090B), Color(0xFF0B1120), Color(0xFF06110A), Color(0xFF140C09))
            val textChoices = listOf(Color(0xFF14261A), Color(0xFF1A2433), Color(0xFF0F172A), Color(0xFF2E1D0D), Color(0xFFF4F4F5), Color(0xFFECFDF5), Color(0xFFF5EBE0), Color(0xFFE2E8F0))

            Column(
                modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Live Custom Theme Preview
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(bg)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(Brush.horizontalGradient(listOf(header, accent)))
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Custom Palette Preview", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
                        Box(Modifier.size(10.dp).clip(CircleShape).background(highlight))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.width(90.dp).height(8.dp).clip(RoundedCornerShape(4.dp)).background(text.copy(alpha = 0.75f)))
                        Box(Modifier.width(34.dp).height(14.dp).clip(RoundedCornerShape(4.dp)).background(highlight))
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(TallyColors.SurfaceAlt)
                        .border(1.dp, TallyColors.Line, RoundedCornerShape(16.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Dark Mode", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                        Switch(
                            checked = isDark,
                            onCheckedChange = { checked ->
                                isDark = checked
                                if (checked) { bg = Color(0xFF09090B); text = Color(0xFFF4F4F5) }
                                else { bg = Color(0xFFFFFFFF); text = Color(0xFF1A2433) }
                            }
                        )
                    }
                    PaletteRow("Top Header", headerChoices, header) { header = it }
                    PaletteRow("Accent / Menu", accentChoices, accent) { accent = it }
                    PaletteRow("Highlight / Gold", highlightChoices, highlight) { highlight = it }
                    PaletteRow("Background", bgChoices, bg) { bg = it }
                    PaletteRow("Text Color", textChoices, text) { text = it }
                }

                Button(
                    onClick = { onApplyCustom(isDark, header, accent, highlight, bg, text) },
                    colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) { Text("Apply Custom Theme", color = TallyColors.OnPrimary, fontWeight = FontWeight.Bold) }
            }
        } else {
            val visible = LEDGER_THEMES.filter { filter == "all" || (filter == "dark" && it.isDark) || (filter == "light" && !it.isDark) }
            val pairs = visible.chunked(2)
            LazyColumn(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(pairs) { pair ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        pair.forEach { theme ->
                            val isActive = theme.id == currentThemeId
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(if (isActive) TallyColors.IceSoft else TallyColors.SurfaceAlt)
                                    .border(if (isActive) 2.dp else 1.dp, if (isActive) TallyColors.AccentLink else TallyColors.Line, RoundedCornerShape(16.dp))
                                    .clickable { onSelectTheme(theme) }
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                // Mini App UI Mockup
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(theme.white)
                                        .border(1.dp, theme.line, RoundedCornerShape(10.dp))
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(Brush.horizontalGradient(listOf(theme.navyDark, theme.navy)))
                                            .padding(horizontal = 8.dp, vertical = 6.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Box(Modifier.size(8.dp).clip(CircleShape).background(theme.gold))
                                        Box(Modifier.width(26.dp).height(4.dp).clip(RoundedCornerShape(2.dp)).background(Color.White.copy(alpha = 0.55f)))
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth().padding(8.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Box(Modifier.width(46.dp).height(7.dp).clip(RoundedCornerShape(3.dp)).background(theme.ink.copy(alpha = 0.72f)))
                                        Text(
                                            if (theme.isDark) "DARK" else "LIGHT",
                                            fontSize = 7.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = Color(0xFF152847),
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(4.dp))
                                                .background(theme.gold)
                                                .padding(horizontal = 5.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(theme.name, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = TallyColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                                    if (isActive) Text("✓", color = TallyColors.AccentLink, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
                                }
                                Text(theme.subtitle, fontSize = 10.sp, color = TallyColors.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                        if (pair.size == 1) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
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
        title = { Text("Choose Theme (${LEDGER_THEMES.size} + Custom)", fontWeight = FontWeight.Bold) },
        text = {
            LazyColumn(
                modifier = Modifier.fillMaxWidth().heightIn(max = 420.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(LEDGER_THEMES) { theme ->
                    val isActive = theme.id == currentThemeId
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isActive) TallyColors.IceSoft else TallyColors.SurfaceAlt)
                            .border(if (isActive) 2.dp else 1.dp, if (isActive) TallyColors.AccentLink else TallyColors.Line, RoundedCornerShape(10.dp))
                            .clickable { onSelect(theme) }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(theme.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                            Text(theme.subtitle, fontSize = 11.sp, color = TallyColors.Muted)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            listOf(theme.navyDark, theme.navy, theme.gold, theme.white).forEach { swatch ->
                                Box(
                                    modifier = Modifier
                                        .size(14.dp)
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(swatch)
                                        .border(1.dp, Color.Gray.copy(alpha = 0.4f), RoundedCornerShape(4.dp))
                                )
                            }
                            if (isActive) Text("✓", color = TallyColors.AccentLink, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp)
                        }
                    }
                }
                item {
                    val isCustom = currentThemeId == "custom"
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(TallyColors.IceSoft)
                            .border(if (isCustom) 2.dp else 1.dp, if (isCustom) TallyColors.AccentLink else TallyColors.Line, RoundedCornerShape(10.dp))
                            .clickable { onOpenCustom() }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text("Custom Theme (Color Palette)", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                            Text("Build your own theme with custom colors", fontSize = 11.sp, color = TallyColors.Muted)
                        }
                        Text("Customize →", color = TallyColors.AccentLink, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        },
        confirmButton = {
            Button(onClick = onDismiss, colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)) {
                Text("Done", color = TallyColors.OnPrimary)
            }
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
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Dark Mode", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TallyColors.Ink)
                    Switch(
                        checked = isDark,
                        onCheckedChange = { checked ->
                            isDark = checked
                            if (checked) { bg = Color(0xFF09090B); text = Color(0xFFF4F4F5) }
                            else { bg = Color(0xFFFFFFFF); text = Color(0xFF1A2433) }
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
            Button(onClick = { onApply(isDark, header, accent, highlight, bg, text) }, colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)) {
                Text("Apply Theme", color = TallyColors.OnPrimary)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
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
                        .clip(RoundedCornerShape(5.dp))
                        .background(color)
                        .border(if (isSel) 2.dp else 1.dp, if (isSel) TallyColors.Gold else Color.Gray.copy(alpha = 0.5f), RoundedCornerShape(5.dp))
                        .clickable { onPick(color) }
                )
            }
        }
    }
}

@Composable
fun LedgerDeskEntranceSplash() {
    val atomScale = remember { Animatable(0.25f) }
    val textAlpha = remember { Animatable(0f) }
    val textOffsetY = remember { Animatable(24f) }
    val barProgress = remember { Animatable(0f) }

    val infiniteTransition = rememberInfiniteTransition(label = "electronAtom")
    val orbitAngle by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(1900, easing = LinearEasing)),
        label = "orbitAngle"
    )
    val atomSpin by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(12000, easing = LinearEasing)),
        label = "atomSpin"
    )
    val pulse by infiniteTransition.animateFloat(
        initialValue = 0.85f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(tween(850, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "pulse"
    )

    LaunchedEffect(Unit) {
        launch { atomScale.animateTo(1f, spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow)) }
        launch {
            kotlinx.coroutines.delay(280L)
            launch { textAlpha.animateTo(1f, tween(600)) }
            launch { textOffsetY.animateTo(0f, tween(600, easing = FastOutSlowInEasing)) }
        }
        launch {
            kotlinx.coroutines.delay(200L)
            barProgress.animateTo(1f, tween(2200, easing = FastOutSlowInEasing))
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.radialGradient(listOf(TallyColors.Navy, TallyColors.NavyDark, Color(0xFF070B12)))),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Box(modifier = Modifier.size(168.dp).scale(atomScale.value), contentAlignment = Alignment.Center) {
                val goldColor = TallyColors.Gold
                val electronCyan = Color(0xFF9FEAF9)
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val stroke = Stroke(width = 3.2.dp.toPx(), cap = StrokeCap.Round)
                    val rx = size.width * 0.43f
                    val ry = size.height * 0.16f
                    val cx = size.width / 2f
                    val cy = size.height / 2f
                    val angles = listOf(0f, 60f, 120f)
                    val orbitColors = listOf(electronCyan, Color.White.copy(alpha = 0.9f), goldColor)
                    val phaseOffsets = listOf(0f, 120f, 240f)

                    rotate(atomSpin) {
                        angles.forEachIndexed { idx, tilt ->
                            rotate(tilt) {
                                drawOval(
                                    color = orbitColors[idx].copy(alpha = 0.78f),
                                    style = stroke,
                                    topLeft = Offset(cx - rx, cy - ry),
                                    size = Size(rx * 2f, ry * 2f)
                                )
                                val rad = Math.toRadians((orbitAngle + phaseOffsets[idx]).toDouble())
                                val ex = cx + (kotlin.math.cos(rad) * rx).toFloat()
                                val ey = cy + (kotlin.math.sin(rad) * ry).toFloat()
                                drawCircle(
                                    color = orbitColors[idx].copy(alpha = 0.35f),
                                    radius = 9.dp.toPx(),
                                    center = Offset(ex, ey)
                                )
                                drawCircle(
                                    color = orbitColors[idx],
                                    radius = 5.5.dp.toPx(),
                                    center = Offset(ex, ey)
                                )
                            }
                        }
                        // Glowing Electron Nucleus
                        drawCircle(
                            color = electronCyan.copy(alpha = 0.25f),
                            radius = 22.dp.toPx() * pulse,
                            center = Offset(cx, cy)
                        )
                        drawCircle(
                            color = electronCyan,
                            radius = 11.dp.toPx() * pulse,
                            center = Offset(cx, cy)
                        )
                        drawCircle(
                            color = Color.White,
                            radius = 5.dp.toPx(),
                            center = Offset(cx, cy)
                        )
                    }
                }
            }
            Row(
                modifier = Modifier.offset(y = textOffsetY.value.dp).alpha(textAlpha.value),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("LedgerDesk", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 26.sp)
                Text(
                    "PRIME", color = TallyColors.Gold, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier
                        .background(Color.White.copy(alpha = 0.16f), RoundedCornerShape(5.dp))
                        .border(1.dp, TallyColors.Gold, RoundedCornerShape(5.dp))
                        .padding(horizontal = 7.dp, vertical = 2.dp)
                )
            }
            Text(
                "Accounting · Live Currencies · Sync",
                color = Color.White.copy(alpha = 0.78f), fontSize = 12.sp,
                modifier = Modifier.offset(y = textOffsetY.value.dp).alpha(textAlpha.value)
            )
            Box(
                modifier = Modifier.padding(top = 6.dp).width(210.dp).height(4.dp).clip(RoundedCornerShape(99.dp)).background(Color.White.copy(alpha = 0.18f))
            ) {
                Box(
                    modifier = Modifier.fillMaxHeight().fillMaxWidth(barProgress.value).clip(RoundedCornerShape(99.dp))
                        .background(Brush.horizontalGradient(listOf(Color(0xFF9FEAF9), Color.White, TallyColors.Gold)))
                )
            }
        }
    }
}
