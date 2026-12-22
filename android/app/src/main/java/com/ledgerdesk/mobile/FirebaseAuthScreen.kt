package com.ledgerdesk.mobile

import android.app.Activity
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
import com.ledgerdesk.mobile.ui.TallyColors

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
