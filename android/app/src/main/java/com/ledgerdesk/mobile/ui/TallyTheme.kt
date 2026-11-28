package com.ledgerdesk.mobile.ui

import androidx.compose.ui.graphics.Color
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs

object TallyColors {
    val NavyDark = Color(0xFF1D365D)
    val Navy = Color(0xFF2A4B7C)
    val Ice = Color(0xFFDCE8F5)
    val IceSoft = Color(0xFFEEF4FB)
    val Gold = Color(0xFFFFE066)
    val GoldBorder = Color(0xFFE0B829)
    val Line = Color(0xFFC7D4E2)
    val Ink = Color(0xFF1A2433)
    val Muted = Color(0xFF5A697D)
    val Green = Color(0xFF1D6F42)
    val Red = Color(0xFFA1302A)
    val White = Color(0xFFFFFFFF)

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
