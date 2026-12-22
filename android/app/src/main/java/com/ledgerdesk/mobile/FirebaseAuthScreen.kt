package com.ledgerdesk.mobile

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.util.Base64
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.OAuthProvider
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.firestore.FirebaseFirestore
import com.ledgerdesk.mobile.ui.TallyColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

@Composable
fun FirebaseAuthGateScreen(onSignedIn: () -> Unit) {
    val context = LocalContext.current
    val activity = context as? Activity
    val auth = remember { FirebaseAuth.getInstance() }

    var isSignUp by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<Pair<Boolean, String>?>(null) }

    LaunchedEffect(Unit) {
        auth.pendingAuthResult?.addOnSuccessListener {
            onSignedIn()
        }?.addOnFailureListener { err ->
            message = false to (err.localizedMessage ?: "Apple sign-in failed.")
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(TallyColors.NavyDark, TallyColors.Navy)))
            .padding(20.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(TallyColors.White)
                .padding(22.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(TallyColors.Navy),
                    contentAlignment = Alignment.Center
                ) {
                    Text("L", color = TallyColors.Gold, fontWeight = FontWeight.ExtraBold, fontSize = 22.sp)
                }
                Column {
                    Text("LedgerDesk", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = TallyColors.Ink)
                    Text("Sign in with Email or Apple to continue", fontSize = 12.sp, color = TallyColors.Muted)
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(TallyColors.IceSoft)
                    .padding(4.dp)
            ) {
                listOf(false to "Email Sign In", true to "Create Account").forEach { (mode, label) ->
                    val active = isSignUp == mode
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(9.dp))
                            .background(if (active) TallyColors.Navy else Color.Transparent)
                            .clickable {
                                isSignUp = mode
                                message = null
                            }
                            .padding(vertical = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(label, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = if (active) TallyColors.OnPrimary else TallyColors.Muted)
                    }
                }
            }

            if (message != null) {
                val (isInfo, text) = message!!
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (isInfo) Color(0xFFEFF6FF) else Color(0xFFFEF2F2))
                        .border(1.dp, if (isInfo) Color(0xFFBFDBFE) else Color(0xFFFECACA), RoundedCornerShape(10.dp))
                        .padding(12.dp)
                ) {
                    Text(text, fontSize = 12.sp, color = if (isInfo) Color(0xFF1E40AF) else Color(0xFF991B1B))
                }
            }

            if (isSignUp) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Full Name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email Address") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                modifier = Modifier.fillMaxWidth()
            )

            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                modifier = Modifier.fillMaxWidth()
            )

            if (!isSignUp) {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
                    Text(
                        "Forgot password?",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TallyColors.AccentLink,
                        modifier = Modifier.clickable {
                            val clean = email.trim()
                            if (clean.isEmpty()) {
                                message = false to "Enter your email address first."
                            } else {
                                busy = true
                                auth.sendPasswordResetEmail(clean)
                                    .addOnSuccessListener {
                                        busy = false
                                        message = true to "Password reset link sent to $clean."
                                    }
                                    .addOnFailureListener { err ->
                                        busy = false
                                        message = false to (err.localizedMessage ?: "Failed to send reset email.")
                                    }
                            }
                        }
                    )
                }
            }

            Button(
                onClick = {
                    val cleanEmail = email.trim()
                    if (cleanEmail.isEmpty() || password.length < 6) {
                        message = false to "Enter a valid email and a password of at least 6 characters."
                        return@Button
                    }
                    busy = true
                    message = null
                    if (isSignUp) {
                        auth.createUserWithEmailAndPassword(cleanEmail, password)
                            .addOnSuccessListener { res ->
                                val cleanName = fullName.trim()
                                if (cleanName.isNotEmpty()) {
                                    res.user?.updateProfile(
                                        UserProfileChangeRequest.Builder().setDisplayName(cleanName).build()
                                    )
                                }
                                busy = false
                                onSignedIn()
                            }
                            .addOnFailureListener { err ->
                                busy = false
                                message = false to (err.localizedMessage ?: "Account creation failed.")
                            }
                    } else {
                        auth.signInWithEmailAndPassword(cleanEmail, password)
                            .addOnSuccessListener {
                                busy = false
                                onSignedIn()
                            }
                            .addOnFailureListener { err ->
                                busy = false
                                message = false to (err.localizedMessage ?: "Sign-in failed.")
                            }
                    }
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)
            ) {
                Text(
                    if (busy) "Please wait..." else if (isSignUp) "Create Account with Email" else "Sign In with Email",
                    fontWeight = FontWeight.Bold,
                    color = TallyColors.OnPrimary
                )
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                HorizontalDivider(modifier = Modifier.weight(1f), color = TallyColors.Line)
                Text("or", fontSize = 12.sp, color = TallyColors.Muted)
                HorizontalDivider(modifier = Modifier.weight(1f), color = TallyColors.Line)
            }

            Button(
                onClick = {
                    if (activity == null) {
                        message = false to "Unable to launch Apple sign-in from this context."
                        return@Button
                    }
                    busy = true
                    message = null
                    val provider = OAuthProvider.newBuilder("apple.com")
                    auth.startActivityForSignInWithProvider(activity, provider.build())
                        .addOnSuccessListener {
                            busy = false
                            onSignedIn()
                        }
                        .addOnFailureListener { err ->
                            busy = false
                            message = false to (err.localizedMessage ?: "Apple sign-in failed.")
                        }
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color.Black)
            ) {
                Text("  Continue with Apple", fontWeight = FontWeight.Bold, color = Color.White, fontSize = 14.sp)
            }
        }
    }
}

@Composable
fun CloudSyncCard(
    exportDbBytes: () -> ByteArray,
    companyName: String,
    onRestoreDbBytes: (ByteArray) -> Unit,
    onToast: (String) -> Unit
) {
    val auth = remember { FirebaseAuth.getInstance() }
    val db = remember { FirebaseFirestore.getInstance() }
    var busy by remember { mutableStateOf(false) }
    var statusLine by remember { mutableStateOf("Checking cloud backup...") }

    fun docRef() = auth.currentUser?.uid?.let { uid ->
        db.collection("users").document(uid).collection("cloudSync").document("latest")
    }

    fun refreshStatus() {
        val ref = docRef() ?: run {
            statusLine = "Sign in to enable Firebase Cloud Sync."
            return
        }
        busy = true
        ref.get()
            .addOnSuccessListener { snap ->
                busy = false
                if (!snap.exists() || snap.getString("dbBase64").isNullOrEmpty()) {
                    statusLine = "No cloud backup saved for this account yet."
                } else {
                    val updatedAt = snap.getString("updatedAt") ?: ""
                    val device = snap.getString("device") ?: "Device"
                    val comp = snap.getString("companyName") ?: ""
                    val kb = ((snap.getLong("sizeBytes") ?: 0L) / 1024L).toInt()
                    statusLine = "Last backup: $updatedAt · $device" +
                        (if (comp.isNotEmpty()) " ($comp)" else "") + " · ${kb} KB"
                }
            }
            .addOnFailureListener { err ->
                busy = false
                statusLine = err.localizedMessage ?: "Failed to check cloud status."
            }
    }

    LaunchedEffect(auth.currentUser?.uid) {
        refreshStatus()
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(TallyColors.SurfaceAlt)
            .border(1.dp, TallyColors.Line, RoundedCornerShape(18.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("☁️ Firebase Cloud Sync (Data Anywhere)", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = TallyColors.Ink)
        Text(
            "Signed in as ${auth.currentUser?.email ?: auth.currentUser?.displayName ?: "User"}",
            fontSize = 12.sp,
            color = TallyColors.AccentLink,
            fontWeight = FontWeight.SemiBold
        )
        Text(statusLine, fontSize = 12.sp, color = TallyColors.Muted)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(
                onClick = {
                    val ref = docRef() ?: return@Button
                    busy = true
                    runCatching {
                        val raw = exportDbBytes()
                        val bos = ByteArrayOutputStream()
                        GZIPOutputStream(bos).use { it.write(raw) }
                        val b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP)
                        val payload = hashMapOf(
                            "dbBase64" to b64,
                            "updatedAt" to Instant.now().toString(),
                            "device" to "LedgerDesk Android",
                            "companyName" to companyName,
                            "sizeBytes" to raw.size.toLong()
                        )
                        ref.set(payload)
                            .addOnSuccessListener {
                                busy = false
                                onToast("Uploaded workspace to Firebase Cloud!")
                                refreshStatus()
                            }
                            .addOnFailureListener { err ->
                                busy = false
                                onToast(err.localizedMessage ?: "Cloud upload failed.")
                            }
                    }.onFailure { err ->
                        busy = false
                        onToast(err.localizedMessage ?: "Cloud upload failed.")
                    }
                },
                enabled = !busy,
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = TallyColors.Navy)
            ) {
                Text(if (busy) "Syncing..." else "Upload Cloud", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TallyColors.OnPrimary)
            }
            OutlinedButton(
                onClick = {
                    val ref = docRef() ?: return@OutlinedButton
                    busy = true
                    ref.get()
                        .addOnSuccessListener { snap ->
                            runCatching {
                                val b64 = snap.getString("dbBase64") ?: error("No cloud backup found.")
                                val compressed = Base64.decode(b64, Base64.DEFAULT)
                                val raw = GZIPInputStream(ByteArrayInputStream(compressed)).use { it.readBytes() }
                                onRestoreDbBytes(raw)
                                busy = false
                                onToast("Restored workspace from Firebase Cloud!")
                            }.onFailure { err ->
                                busy = false
                                onToast(err.localizedMessage ?: "Cloud restore failed.")
                            }
                        }
                        .addOnFailureListener { err ->
                            busy = false
                            onToast(err.localizedMessage ?: "Cloud restore failed.")
                        }
                },
                enabled = !busy,
                modifier = Modifier.weight(1f)
            ) {
                Text("Restore Cloud", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TallyColors.Navy)
            }
        }
    }
}

data class AppUpdateInfo(
    val currentVersion: String,
    val latestVersion: String,
    val hasUpdate: Boolean,
    val downloadUrl: String
)

suspend fun checkGitHubAppUpdate(currentVersion: String): AppUpdateInfo = withContext(Dispatchers.IO) {
    val conn = (URL("https://api.github.com/repos/Sriram2010-Coder/ledgerdesk/releases/latest").openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = 8000
        readTimeout = 8000
        setRequestProperty("User-Agent", "LedgerDesk-Android")
    }
    val code = conn.responseCode
    if (code !in 200..299) error("Update check failed (HTTP $code)")
    val body = conn.inputStream.bufferedReader().use { it.readText() }
    val json = JSONObject(body)
    val latest = json.optString("tag_name", "").removePrefix("v").removePrefix("V")
    val htmlUrl = json.optString("html_url", "https://github.com/Sriram2010-Coder/ledgerdesk/releases/latest")
    var apkUrl = htmlUrl
    val assets = json.optJSONArray("assets")
    if (assets != null) {
        for (i in 0 until assets.length()) {
            val a = assets.getJSONObject(i)
            val name = a.optString("name", "")
            if (name.endsWith(".apk", ignoreCase = true)) {
                apkUrl = a.optString("browser_download_url", htmlUrl)
                break
            }
        }
    }
    AppUpdateInfo(
        currentVersion = currentVersion,
        latestVersion = latest.ifEmpty { currentVersion },
        hasUpdate = latest.isNotEmpty() && latest != currentVersion,
        downloadUrl = apkUrl
    )
}
