package com.ledgerdesk.mobile.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class DesktopSyncStatus(
    val activeCompany: String?,
    val companyId: String?,
    val vouchers: Int,
    val ledgers: Int
)

object SyncClient {
    suspend fun checkStatus(hostAndPort: String): DesktopSyncStatus = withContext(Dispatchers.IO) {
        val base = normalizeBaseUrl(hostAndPort)
        val conn = (URL("$base/api/sync/status").openConnection() as HttpURLConnection).apply {
            connectTimeout = 5000
            readTimeout = 5000
        }
        try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.readText().orEmpty()
            if (code !in 200..299) error("Desktop returned HTTP $code: $text")
            val json = JSONObject(text)
            DesktopSyncStatus(
                activeCompany = json.optString("activeCompany").takeIf { it.isNotBlank() && it != "null" },
                companyId = json.optString("companyId").takeIf { it.isNotBlank() && it != "null" },
                vouchers = json.optInt("vouchers", 0),
                ledgers = json.optInt("ledgers", 0)
            )
        } finally {
            conn.disconnect()
        }
    }

    suspend fun pullDatabase(hostAndPort: String): ByteArray = withContext(Dispatchers.IO) {
        val base = normalizeBaseUrl(hostAndPort)
        val conn = (URL("$base/api/sync/database").openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 15000
        }
        try {
            if (conn.responseCode !in 200..299) error("Failed to download database (HTTP ${conn.responseCode})")
            conn.inputStream.readBytes()
        } finally {
            conn.disconnect()
        }
    }

    suspend fun pushVoucher(
        hostAndPort: String,
        companyId: String,
        type: String,
        date: String,
        narration: String,
        lines: List<Triple<String, Long, Long>>
    ): String = withContext(Dispatchers.IO) {
        val base = normalizeBaseUrl(hostAndPort)
        val payload = JSONObject().apply {
            put("companyId", companyId)
            put("type", type)
            put("date", date)
            put("narration", narration)
            put("lines", JSONArray().apply {
                for ((ledgerId, deb, cred) in lines) {
                    put(JSONObject().apply {
                        put("ledgerId", ledgerId)
                        put("debit", "%.2f".format(deb / 100.0))
                        put("credit", "%.2f".format(cred / 100.0))
                    })
                }
            })
        }
        val conn = (URL("$base/api/sync/voucher").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 5000
            readTimeout = 8000
            setRequestProperty("Content-Type", "application/json")
        }
        conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
        val responseText = (if (conn.responseCode in 200..299) conn.inputStream else conn.errorStream)
            .bufferedReader().readText()
        if (conn.responseCode !in 200..299) {
            val err = runCatching { JSONObject(responseText).optString("error") }.getOrNull()
            error(err?.takeIf { it.isNotBlank() } ?: "Desktop rejected voucher (HTTP ${conn.responseCode})")
        }
        "Voucher synced to Desktop"
    }

    private fun normalizeBaseUrl(raw: String): String {
        val trimmed = raw.trim().removeSuffix("/")
        val withScheme = if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) trimmed else "http://$trimmed"
        return if (withScheme.substringAfter("://").contains(":")) withScheme else "$withScheme:4789"
    }
}
