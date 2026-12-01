package com.ledgerdesk.mobile.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs

data class LedgerTheme(
    val id: String,
    val name: String,
    val subtitle: String,
    val isDark: Boolean,
    val navyDark: Color,
    val navy: Color,
    val ice: Color,
    val iceSoft: Color,
    val gold: Color,
    val goldBorder: Color,
    val line: Color,
    val ink: Color,
    val muted: Color,
    val green: Color,
    val red: Color,
    val white: Color,
    val surfaceAlt: Color,
    val onPrimary: Color = Color(0xFFFFFFFF)
)

val LEDGER_THEMES = listOf(
    LedgerTheme(
        id = "tally-prime-blue",
        name = "Tally Prime Blue",
        subtitle = "Classic TallyPrime Navy & Gold",
        isDark = false,
        navyDark = Color(0xFF1D365D),
        navy = Color(0xFF2A4B7C),
        ice = Color(0xFFDCE8F5),
        iceSoft = Color(0xFFEEF4FB),
        gold = Color(0xFFFFE066),
        goldBorder = Color(0xFFE0B829),
        line = Color(0xFFC7D4E2),
        ink = Color(0xFF1A2433),
        muted = Color(0xFF5A697D),
        green = Color(0xFF1D6F42),
        red = Color(0xFFA1302A),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFFAFCFF)
    ),
    LedgerTheme(
        id = "authentic-tally-green",
        name = "Authentic Tally Green",
        subtitle = "Classic Tally.ERP 9 Sage & Forest",
        isDark = false,
        navyDark = Color(0xFF194D27),
        navy = Color(0xFF266B38),
        ice = Color(0xFFD4ECD9),
        iceSoft = Color(0xFFE9F6EC),
        gold = Color(0xFFFFE066),
        goldBorder = Color(0xFFD4AE20),
        line = Color(0xFFB8D7C0),
        ink = Color(0xFF14261A),
        muted = Color(0xFF4A6B54),
        green = Color(0xFF157347),
        red = Color(0xFFB02A37),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFF7FCF8)
    ),
    LedgerTheme(
        id = "emerald-green",
        name = "Emerald Green",
        subtitle = "Crisp Modern Forest & Mint",
        isDark = false,
        navyDark = Color(0xFF166534),
        navy = Color(0xFF15803D),
        ice = Color(0xFFBBF7D0),
        iceSoft = Color(0xFFDCFCE7),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFEAB308),
        line = Color(0xFFA7D7B8),
        ink = Color(0xFF052E16),
        muted = Color(0xFF3F624C),
        green = Color(0xFF15803D),
        red = Color(0xFFB91C1C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFF8FEF9)
    ),
    LedgerTheme(
        id = "midnight-black",
        name = "Midnight Black",
        subtitle = "True OLED Dark & Gold Accent",
        isDark = true,
        navyDark = Color(0xFF09090B),
        navy = Color(0xFF27272A),
        ice = Color(0xFF27272A),
        iceSoft = Color(0xFF18181B),
        gold = Color(0xFFFACC15),
        goldBorder = Color(0xFFCA8A04),
        line = Color(0xFF2E2E34),
        ink = Color(0xFFF4F4F5),
        muted = Color(0xFFD4D4D8),
        green = Color(0xFF4ADE80),
        red = Color(0xFFF87171),
        white = Color(0xFF141417),
        surfaceAlt = Color(0xFF18181C)
    ),
    LedgerTheme(
        id = "tally-classic-teal",
        name = "Tally Classic Teal",
        subtitle = "Heritage Tally 7.2 / 9 Teal",
        isDark = false,
        navyDark = Color(0xFF115E59),
        navy = Color(0xFF0F766E),
        ice = Color(0xFFCCFBF1),
        iceSoft = Color(0xFFE6FFFA),
        gold = Color(0xFFFFD166),
        goldBorder = Color(0xFFE0A938),
        line = Color(0xFFB2DAD5),
        ink = Color(0xFF0F2928),
        muted = Color(0xFF4B6B69),
        green = Color(0xFF15803D),
        red = Color(0xFFB91C1C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFF7FEFE)
    ),
    LedgerTheme(
        id = "charcoal-slate",
        name = "Charcoal Slate",
        subtitle = "Cool Graphite Dark Workspace",
        isDark = true,
        navyDark = Color(0xFF0F172A),
        navy = Color(0xFF334155),
        ice = Color(0xFF1E293B),
        iceSoft = Color(0xFF172030),
        gold = Color(0xFFFBBF24),
        goldBorder = Color(0xFFD97706),
        line = Color(0xFF334155),
        ink = Color(0xFFF1F5F9),
        muted = Color(0xFFCBD5E1),
        green = Color(0xFF4ADE80),
        red = Color(0xFFFB7185),
        white = Color(0xFF151E2E),
        surfaceAlt = Color(0xFF1A2436)
    ),
    LedgerTheme(
        id = "obsidian-green",
        name = "Obsidian Green",
        subtitle = "Dark Emerald Terminal Mode",
        isDark = true,
        navyDark = Color(0xFF0A2917),
        navy = Color(0xFF166534),
        ice = Color(0xFF143321),
        iceSoft = Color(0xFF0F2618),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFCA8A04),
        line = Color(0xFF1F4D31),
        ink = Color(0xFFECFDF5),
        muted = Color(0xFFBBF7D0),
        green = Color(0xFF4ADE80),
        red = Color(0xFFF87171),
        white = Color(0xFF0D1F14),
        surfaceAlt = Color(0xFF11271A)
    ),
    LedgerTheme(
        id = "royal-indigo",
        name = "Royal Indigo",
        subtitle = "Deep Indigo & Soft Lavender",
        isDark = false,
        navyDark = Color(0xFF312E81),
        navy = Color(0xFF4338CA),
        ice = Color(0xFFE0E7FF),
        iceSoft = Color(0xFFEEF2FF),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFEAB308),
        line = Color(0xFFC7D2FE),
        ink = Color(0xFF1E1B4B),
        muted = Color(0xFF5B5B8A),
        green = Color(0xFF15803D),
        red = Color(0xFFBE123C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFFAFBFF)
    ),
    LedgerTheme(
        id = "crimson-ledger",
        name = "Crimson Ledger",
        subtitle = "Classic Maroon Accounting Book",
        isDark = false,
        navyDark = Color(0xFF7F1D1D),
        navy = Color(0xFF991B1B),
        ice = Color(0xFFFEE2E2),
        iceSoft = Color(0xFFFEF2F2),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFCA8A04),
        line = Color(0xFFE8C4C4),
        ink = Color(0xFF2D1212),
        muted = Color(0xFF7A4B4B),
        green = Color(0xFF15803D),
        red = Color(0xFFB91C1C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFFFFAFA)
    ),
    LedgerTheme(
        id = "warm-amber",
        name = "Warm Amber Paper",
        subtitle = "Vintage Parchment & Sepia",
        isDark = false,
        navyDark = Color(0xFF78350F),
        navy = Color(0xFF92400E),
        ice = Color(0xFFFEF3C7),
        iceSoft = Color(0xFFFFFBEB),
        gold = Color(0xFFFCD34D),
        goldBorder = Color(0xFFD97706),
        line = Color(0xFFE6D3B3),
        ink = Color(0xFF2E1D0D),
        muted = Color(0xFF7C5D41),
        green = Color(0xFF166534),
        red = Color(0xFFB91C1C),
        white = Color(0xFFFFFDF7),
        surfaceAlt = Color(0xFFFEFAF0)
    ),
    LedgerTheme(
        id = "ocean-cobalt",
        name = "Ocean Cobalt",
        subtitle = "Bright Azure & Sky Surface",
        isDark = false,
        navyDark = Color(0xFF075985),
        navy = Color(0xFF0369A1),
        ice = Color(0xFFE0F2FE),
        iceSoft = Color(0xFFF0F9FF),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFEAB308),
        line = Color(0xFFBAE0F5),
        ink = Color(0xFF0C2738),
        muted = Color(0xFF4B6E82),
        green = Color(0xFF15803D),
        red = Color(0xFFB91C1C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFF8FCFF)
    ),
    LedgerTheme(
        id = "plum-violet",
        name = "Plum Violet",
        subtitle = "Executive Purple & Lilac",
        isDark = false,
        navyDark = Color(0xFF581C87),
        navy = Color(0xFF7E22CE),
        ice = Color(0xFFF3E8FF),
        iceSoft = Color(0xFFFAF5FF),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFCA8A04),
        line = Color(0xFFDEC7F5),
        ink = Color(0xFF28113B),
        muted = Color(0xFF6C4D85),
        green = Color(0xFF15803D),
        red = Color(0xFFBE123C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFFDFAFF)
    ),
    LedgerTheme(
        id = "rosewood",
        name = "Rosewood",
        subtitle = "Deep Berry & Soft Rose",
        isDark = false,
        navyDark = Color(0xFF881337),
        navy = Color(0xFFBE123C),
        ice = Color(0xFFFFE4E6),
        iceSoft = Color(0xFFFFF1F2),
        gold = Color(0xFFFDE047),
        goldBorder = Color(0xFFCA8A04),
        line = Color(0xFFF2C4CE),
        ink = Color(0xFF310D18),
        muted = Color(0xFF7D4959),
        green = Color(0xFF15803D),
        red = Color(0xFFBE123C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFFFFAFB)
    ),
    LedgerTheme(
        id = "bronze-espresso",
        name = "Bronze Espresso",
        subtitle = "Rich Dark Mocha & Amber",
        isDark = true,
        navyDark = Color(0xFF2B1B14),
        navy = Color(0xFF5C3D2E),
        ice = Color(0xFF38251C),
        iceSoft = Color(0xFF2C1D16),
        gold = Color(0xFFF59E0B),
        goldBorder = Color(0xFFB45309),
        line = Color(0xFF4D3529),
        ink = Color(0xFFF5EBE0),
        muted = Color(0xFFE6D5C8),
        green = Color(0xFF4ADE80),
        red = Color(0xFFF87171),
        white = Color(0xFF1F1510),
        surfaceAlt = Color(0xFF261A14)
    ),
    LedgerTheme(
        id = "nordic-frost",
        name = "Nordic Frost",
        subtitle = "Minimalist Steel & Cool Gray",
        isDark = false,
        navyDark = Color(0xFF334155),
        navy = Color(0xFF475569),
        ice = Color(0xFFE2E8F0),
        iceSoft = Color(0xFFF1F5F9),
        gold = Color(0xFFFACC15),
        goldBorder = Color(0xFFCA8A04),
        line = Color(0xFFCBD5E1),
        ink = Color(0xFF0F172A),
        muted = Color(0xFF64748B),
        green = Color(0xFF15803D),
        red = Color(0xFFB91C1C),
        white = Color(0xFFFFFFFF),
        surfaceAlt = Color(0xFFFCFDFE)
    )
)

object TallyColors {
    var currentThemeId by mutableStateOf(LEDGER_THEMES.first().id)
    var isDark by mutableStateOf(false)
    var NavyDark by mutableStateOf(LEDGER_THEMES.first().navyDark)
    var Navy by mutableStateOf(LEDGER_THEMES.first().navy)
    var Ice by mutableStateOf(LEDGER_THEMES.first().ice)
    var IceSoft by mutableStateOf(LEDGER_THEMES.first().iceSoft)
    var Gold by mutableStateOf(LEDGER_THEMES.first().gold)
    var GoldBorder by mutableStateOf(LEDGER_THEMES.first().goldBorder)
    var Line by mutableStateOf(LEDGER_THEMES.first().line)
    var Ink by mutableStateOf(LEDGER_THEMES.first().ink)
    var Muted by mutableStateOf(LEDGER_THEMES.first().muted)
    var Green by mutableStateOf(LEDGER_THEMES.first().green)
    var Red by mutableStateOf(LEDGER_THEMES.first().red)
    var White by mutableStateOf(LEDGER_THEMES.first().white)
    var SurfaceAlt by mutableStateOf(LEDGER_THEMES.first().surfaceAlt)
    var OnPrimary by mutableStateOf(LEDGER_THEMES.first().onPrimary)
    var AccentInk by mutableStateOf(LEDGER_THEMES.first().navyDark)
    var AccentLink by mutableStateOf(LEDGER_THEMES.first().navy)

    fun applyTheme(themeId: String): LedgerTheme {
        val theme = LEDGER_THEMES.find { it.id == themeId } ?: LEDGER_THEMES.first()
        currentThemeId = theme.id
        isDark = theme.isDark
        NavyDark = theme.navyDark
        Navy = theme.navy
        Ice = theme.ice
        IceSoft = theme.iceSoft
        Gold = theme.gold
        GoldBorder = theme.goldBorder
        Line = theme.line
        Ink = theme.ink
        Muted = theme.muted
        Green = theme.green
        Red = theme.red
        White = theme.white
        SurfaceAlt = theme.surfaceAlt
        OnPrimary = theme.onPrimary
        AccentInk = if (theme.isDark) theme.ink else theme.navyDark
        AccentLink = if (theme.isDark) theme.gold else theme.navy
        return theme
    }

    fun applyCustomTheme(
        darkMode: Boolean,
        headerColor: Color,
        accentColor: Color,
        highlightColor: Color,
        bgColor: Color,
        textColor: Color
    ) {
        currentThemeId = "custom"
        isDark = darkMode
        NavyDark = headerColor
        Navy = accentColor
        Ice = if (darkMode) Color(0xFF242429) else Color(0xFFE2ECF7)
        IceSoft = if (darkMode) Color(0xFF1B1B20) else Color(0xFFEEF4FB)
        Gold = highlightColor
        GoldBorder = highlightColor
        Line = if (darkMode) Color(0xFF34343D) else Color(0xFFC7D4E2)
        Ink = textColor
        Muted = if (darkMode) Color(0xFFD4D4D8) else Color(0xFF5A697D)
        Green = if (darkMode) Color(0xFF4ADE80) else Color(0xFF1D6F42)
        Red = if (darkMode) Color(0xFFF87171) else Color(0xFFA1302A)
        White = bgColor
        SurfaceAlt = if (darkMode) Color(0xFF18181D) else Color(0xFFFAFCFF)
        OnPrimary = Color(0xFFFFFFFF)
        AccentInk = if (darkMode) textColor else headerColor
        AccentLink = if (darkMode) highlightColor else accentColor
    }

    fun voucherColor(type: String): Color = when (type) {
        "Payment" -> Color(0xFF1B7A78)
        "Receipt" -> Color(0xFF1D6F42)
        "Contra" -> Color(0xFF475569)
        "Journal" -> Color(0xFF8A5A19)
        "Sales" -> Color(0xFF1E4E8C)
        "Purchase" -> Color(0xFF5B3285)
        else -> Navy
    }
}

fun formatInr(minor: Long): String {
    val fmt = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
    return fmt.format(minor / 100.0)
}

fun formatNetBalance(minor: Long): String {
    if (minor == 0L) return "₹0.00"
    val side = if (minor < 0) "Cr" else "Dr"
    return "${formatInr(abs(minor))} $side"
}
