package com.ledgerdesk.mobile.data

import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.URL

data class ConnectedDeviceInfo(
    val id: String,
    val name: String,
    val ip: String,
    val via: String
)

data class DesktopSyncStatus(
    val hostname: String,
    val activeCompany: String?,
    val companyId: String?,
    val vouchers: Int,
    val ledgers: Int,
    val connectedCount: Int,
    val connectedDevices: List<ConnectedDeviceInfo>
)

data class DiscoveredDesktop(
    val hostAndPort: String,
    val status: DesktopSyncStatus
)

object SyncClient {
    private fun deviceId(): String = "${Build.MODEL}-${Build.DEVICE}"
    private fun deviceName(): String = "${Build.MANUFACTURER} ${Build.MODEL}".trim()

    private fun attachDeviceHeaders(conn: HttpURLConnection, hostAndPort: String) {
        val via = when {
            hostAndPort.startsWith("127.0.0.1") -> "USB Cable"
            isUsbTetheringActive() -> "USB Tethering"
            else -> "Wi-Fi"
        }
        conn.setRequestProperty("X-Device-Id", deviceId())
        conn.setRequestProperty("X-Device-Name", deviceName())
        conn.setRequestProperty("X-Connection-Type", via)
    }

    private fun parseStatus(json: JSONObject): DesktopSyncStatus {
        val arr = json.optJSONArray("connectedDevices") ?: JSONArray()
        val devices = buildList {
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                add(
                    ConnectedDeviceInfo(
                        id = obj.optString("id"),
                        name = obj.optString("name", "Mobile"),
                        ip = obj.optString("ip", ""),
                        via = obj.optString("via", "LAN")
                    )
                )
            }
        }
        return DesktopSyncStatus(
            hostname = json.optString("hostname", "Desktop PC"),
            activeCompany = json.optString("activeCompany").takeIf { it.isNotBlank() && it != "null" },
            companyId = json.optString("companyId").takeIf { it.isNotBlank() && it != "null" },
            vouchers = json.optInt("vouchers", 0),
            ledgers = json.optInt("ledgers", 0),
            connectedCount = json.optInt("connectedCount", devices.size),
            connectedDevices = devices
        )
    }
    fun getDeviceLanIps(): List<String> {
        val usbIps = mutableListOf<String>()
        val wifiIps = mutableListOf<String>()
        runCatching {
            val interfaces = NetworkInterface.getNetworkInterfaces() ?: return@runCatching
            for (intf in interfaces) {
                if (!intf.isUp || intf.isLoopback) continue
                val isUsb = intf.name.startsWith("rndis", ignoreCase = true) ||
                    intf.name.startsWith("usb", ignoreCase = true) ||
                    intf.name.startsWith("ncm", ignoreCase = true)
                for (addr in intf.inetAddresses) {
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        val ip = addr.hostAddress ?: continue
                        if (ip.startsWith("169.254.")) continue
                        if (isUsb) usbIps.add(ip) else wifiIps.add(ip)
                    }
                }
            }
        }
        return (usbIps + wifiIps).distinct()
    }

    fun isUsbTetheringActive(): Boolean {
        return runCatching {
            val interfaces = NetworkInterface.getNetworkInterfaces() ?: return@runCatching false
            interfaces.toList().any { intf ->
                intf.isUp && (
                    intf.name.startsWith("rndis", ignoreCase = true) ||
                    intf.name.startsWith("usb", ignoreCase = true) ||
                    intf.name.startsWith("ncm", ignoreCase = true)
                )
            }
        }.getOrDefault(false)
    }

    suspend fun discoverDesktop(port: Int = 4789): DiscoveredDesktop? = withContext(Dispatchers.IO) {
        val candidates = mutableListOf("127.0.0.1:$port")
        for (ip in getDeviceLanIps()) {
            val prefix = ip.substringBeforeLast('.')
            for (host in 1..254) {
                val candidate = "$prefix.$host:$port"
                if (candidate != "$ip:$port") candidates.add(candidate)
            }
        }
        coroutineScope {
            val checks = candidates.chunked(32).flatMap { batch ->
                batch.map { target ->
                    async {
                        runCatching {
                            val conn = (URL("http://$target/api/sync/status").openConnection() as HttpURLConnection).apply {
                                connectTimeout = 300
                                readTimeout = 400
                                attachDeviceHeaders(this, target)
                            }
                            try {
                                if (conn.responseCode in 200..299) {
                                    val json = JSONObject(conn.inputStream.bufferedReader().readText())
                                    if (json.optString("app") == "LedgerDesk") {
                                        DiscoveredDesktop(
                                            hostAndPort = target,
                                            status = parseStatus(json)
                                        )
                                    } else null
                                } else null
                            } finally {
                                conn.disconnect()
                            }
                        }.getOrNull()
                    }
                }.awaitAll()
            }
            checks.filterNotNull().firstOrNull()
        }
    }
    suspend fun checkStatus(hostAndPort: String): DesktopSyncStatus = withContext(Dispatchers.IO) {
        val base = normalizeBaseUrl(hostAndPort)
        val conn = (URL("$base/api/sync/status").openConnection() as HttpURLConnection).apply {
            connectTimeout = 5000
            readTimeout = 5000
            attachDeviceHeaders(this, hostAndPort)
        }
        try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.readText().orEmpty()
            if (code !in 200..299) error("Desktop returned HTTP $code: $text")
            parseStatus(JSONObject(text))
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
