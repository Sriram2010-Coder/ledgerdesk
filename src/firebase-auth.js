const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

const FIREBASE_CONFIG = {
  projectId: 'ledgerdesk-2026',
  appId: '1:35250592020:web:be6e7c5a3a2dd9da9bca01',
  apiKey: 'AIzaSyA7HDMYVjvZ8DbxRnOlCX19jc8WHurpMVA',
  authDomain: 'ledgerdesk-2026.firebaseapp.com'
};

const IDENTITY_BASE = 'https://identitytoolkit.googleapis.com/v1';

function sessionFilePath() {
  return path.join(app.getPath('userData'), 'firebase-session.json');
}

function readStoredSession() {
  try {
    const file = sessionFilePath();
    if (!fs.existsSync(file)) return null;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!raw || !raw.refreshToken || !raw.uid) return null;
    return raw;
  } catch {
    return null;
  }
}

function writeStoredSession(session) {
  const file = sessionFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(session, null, 2), 'utf8');
  return session;
}

function clearStoredSession() {
  try {
    const file = sessionFilePath();
    if (fs.existsSync(file)) fs.unlinkSync(file);
  } catch {
    // Ignore cleanup errors
  }
}

function friendlyFirebaseError(codeOrMessage) {
  const msg = String(codeOrMessage || 'Authentication failed.');
  if (msg.includes('CONFIGURATION_NOT_FOUND') || msg.includes('OPERATION_NOT_ALLOWED')) {
    return 'Enable this sign-in method in Firebase Console (Project: ledgerdesk-2026 -> Authentication -> Sign-in method).';
  }
  if (msg.includes('INVALID_LOGIN_CREDENTIALS') || msg.includes('INVALID_PASSWORD') || msg.includes('EMAIL_NOT_FOUND')) {
    return 'Incorrect email or password.';
  }
  if (msg.includes('EMAIL_EXISTS')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('WEAK_PASSWORD')) {
    return 'Password must be at least 6 characters.';
  }
  if (msg.includes('INVALID_EMAIL')) {
    return 'Enter a valid email address.';
  }
  if (msg.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return msg;
}

async function postIdentity(endpoint, body) {
  const res = await fetch(`${IDENTITY_BASE}/${endpoint}?key=${FIREBASE_CONFIG.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(friendlyFirebaseError(data?.error?.message || res.statusText));
  }
  return data;
}

function toSession(data, providerId, fallbackDisplayName = '') {
  const expiresInSec = Number(data.expiresIn || 3600);
  return {
    uid: data.localId || data.userId,
    email: data.email || '',
    displayName: data.displayName || fallbackDisplayName || data.email || 'LedgerDesk User',
    providerId,
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Math.max(60, expiresInSec - 120) * 1000
  };
}

async function refreshSession(stored) {
  const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE_CONFIG.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: stored.refreshToken
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) {
    clearStoredSession();
    return null;
  }
  const expiresInSec = Number(data.expires_in || 3600);
  return writeStoredSession({
    ...stored,
    idToken: data.id_token,
    refreshToken: data.refresh_token || stored.refreshToken,
    expiresAt: Date.now() + Math.max(60, expiresInSec - 120) * 1000
  });
}

async function getSession() {
  const stored = readStoredSession();
  if (!stored) return null;
  if (stored.expiresAt && Date.now() < stored.expiresAt) return stored;
  return refreshSession(stored);
}

async function signInWithEmail(email, password) {
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail || !password) throw new Error('Email and password are required.');
  const data = await postIdentity('accounts:signInWithPassword', {
    email: cleanEmail,
    password,
    returnSecureToken: true
  });
  return writeStoredSession(toSession(data, 'password'));
}

async function signUpWithEmail(email, password, displayName = '') {
  const cleanEmail = String(email || '').trim();
  const cleanName = String(displayName || '').trim();
  if (!cleanEmail || !password) throw new Error('Email and password are required.');
  const data = await postIdentity('accounts:signUp', {
    email: cleanEmail,
    password,
    returnSecureToken: true
  });
  if (cleanName && data.idToken) {
    await postIdentity('accounts:update', {
      idToken: data.idToken,
      displayName: cleanName,
      returnSecureToken: false
    }).catch(() => {});
  }
  return writeStoredSession(toSession(data, 'password', cleanName));
}

async function sendPasswordReset(email) {
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail) throw new Error('Enter your email address first.');
  await postIdentity('accounts:sendOobCode', {
    requestType: 'PASSWORD_RESET',
    email: cleanEmail
  });
  return { ok: true, email: cleanEmail };
}

async function signInWithApple(parentWindow) {
  const continueUri = `https://${FIREBASE_CONFIG.authDomain}/__/auth/handler`;
  const authUriResp = await postIdentity('accounts:createAuthUri', {
    providerId: 'apple.com',
    continueUri,
    authFlowType: 'CODE_FLOW'
  });
  if (!authUriResp.authUri) {
    throw new Error('Apple Sign-In is not configured in Firebase Console yet.');
  }

  const redirectUri = await new Promise((resolve, reject) => {
    let settled = false;
    const authWin = new BrowserWindow({
      width: 480,
      height: 680,
      parent: parentWindow || undefined,
      modal: Boolean(parentWindow),
      title: 'Sign in with Apple',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    const handleUrl = (url) => {
      if (settled) return;
      if (url.startsWith(continueUri)) {
        settled = true;
        resolve(url);
        authWin.close();
      }
    };

    authWin.webContents.on('will-redirect', (_event, url) => handleUrl(url));
    authWin.webContents.on('will-navigate', (_event, url) => handleUrl(url));
    authWin.on('closed', () => {
      if (!settled) {
        settled = true;
        reject(new Error('Apple sign-in was cancelled.'));
      }
    });
    authWin.loadURL(authUriResp.authUri);
  });

  const data = await postIdentity('accounts:signInWithIdp', {
    requestUri: redirectUri,
    sessionId: authUriResp.sessionId,
    returnSecureToken: true,
    returnIdpCredential: true
  });
  return writeStoredSession(toSession(data, 'apple.com'));
}

function signOut() {
  clearStoredSession();
  return { ok: true };
}

function firestoreDocUrl(uid) {
  return `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${encodeURIComponent(uid)}/cloudSync/latest`;
}

async function requireValidSession() {
  const session = await getSession();
  if (!session || !session.idToken || !session.uid) {
    throw new Error('Sign in with Email or Apple first to use Cloud Sync.');
  }
  return session;
}

async function cloudGetMetadata() {
  const session = await requireValidSession();
  const res = await fetch(firestoreDocUrl(session.uid), {
    headers: { Authorization: `Bearer ${session.idToken}` }
  });
  if (res.status === 404) return { exists: false };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Could not check Cloud Sync status.');
  }
  const fields = data.fields || {};
  return {
    exists: Boolean(fields.dbBase64?.stringValue),
    updatedAt: fields.updatedAt?.stringValue || '',
    device: fields.device?.stringValue || 'Unknown device',
    companyName: fields.companyName?.stringValue || '',
    sizeBytes: Number(fields.sizeBytes?.integerValue || 0)
  };
}

async function cloudUploadDatabase(bytes, companyName = '') {
  const session = await requireValidSession();
  const rawBuffer = Buffer.from(bytes);
  const compressed = zlib.gzipSync(rawBuffer);
  const b64 = compressed.toString('base64');
  if (b64.length > 900000) {
    throw new Error('Database is too large for a single Firestore cloud snapshot (>900 KB compressed).');
  }
  const updatedAt = new Date().toISOString();
  const device = `LedgerDesk Desktop (${os.platform()})`;
  const res = await fetch(firestoreDocUrl(session.uid), {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${session.idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: {
        dbBase64: { stringValue: b64 },
        updatedAt: { stringValue: updatedAt },
        device: { stringValue: device },
        companyName: { stringValue: String(companyName || '') },
        sizeBytes: { integerValue: String(rawBuffer.length) }
      }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Cloud upload failed.');
  }
  return { exists: true, updatedAt, device, companyName: String(companyName || ''), sizeBytes: rawBuffer.length };
}

async function cloudDownloadDatabase() {
  const session = await requireValidSession();
  const res = await fetch(firestoreDocUrl(session.uid), {
    headers: { Authorization: `Bearer ${session.idToken}` }
  });
  if (res.status === 404) {
    throw new Error('No cloud backup found for this account yet.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Cloud download failed.');
  }
  const fields = data.fields || {};
  const b64 = fields.dbBase64?.stringValue;
  if (!b64) {
    throw new Error('Cloud backup document is empty.');
  }
  const compressed = Buffer.from(b64, 'base64');
  const bytes = zlib.gunzipSync(compressed);
  return {
    bytes,
    updatedAt: fields.updatedAt?.stringValue || '',
    device: fields.device?.stringValue || 'Cloud',
    companyName: fields.companyName?.stringValue || ''
  };
}

module.exports = {
  FIREBASE_CONFIG,
  getSession,
  signInWithEmail,
  signUpWithEmail,
  sendPasswordReset,
  signInWithApple,
  signOut,
  cloudGetMetadata,
  cloudUploadDatabase,
  cloudDownloadDatabase
};
