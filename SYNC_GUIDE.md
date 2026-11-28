# LedgerDesk — Step-by-Step Sync Guide (Desktop ↔ Android)

This guide covers syncing **LedgerDesk Desktop** (macOS / Windows) with **LedgerDesk Mobile** (Android).

---

## Method 1: Live Wi-Fi Sync (Same Network)

### Step 1 — Start LedgerDesk Desktop
1. Open **LedgerDesk** on your Mac or Windows computer.
2. The built-in sync server starts automatically on port **`4789`**.
3. Look at the **bottom-right status bar** (or open **Gateway → Utilities → Mobile Sync & Guide**). You will see your Desktop's local Wi-Fi address, for example:
   ```text
   SYNC: 192.168.0.5:4789
   ```

### Step 2 — Connect Both Devices to the Same Wi-Fi
1. Ensure your **Android phone** and your **Desktop computer** are connected to the **same Wi-Fi router / subnet**.
2. Do not use mobile cellular data or a guest Wi-Fi network that isolates devices.

### Step 3 — Allow Firewall Access (If Prompted)
- **macOS**: If macOS asks *"Do you want the application LedgerDesk.app to accept incoming network connections?"*, click **Allow**.
  - To check manually: **System Settings → Network → Firewall → Options** → ensure `LedgerDesk` / `Electron` is set to **Allow incoming connections**.
- **Windows**: If Windows Defender Firewall prompts, check **Private networks** and click **Allow access**.

### Step 4 — Test Connection on Android
1. Open **LedgerDesk Mobile** on your Android phone.
2. Tap **Sync** in the top-right bar (or bottom quick-key strip).
3. Enter the exact `IP:4789` shown on your Desktop (for example, `192.168.0.5:4789`).
4. Tap **Test Connection**.
5. You should see:
   `Connected! Active company: <Company Name> (<N> vouchers)`

### Step 5 — Pull Desktop Data to Android
1. On the Android **Sync** screen, tap **Pull from Desktop**.
2. Your Desktop's companies, chart of accounts, vouchers, and inventory items are copied to your Android phone.

### Step 6 — Push New Vouchers from Android to Desktop
1. On Android, open **Vouchers (`V`)**.
2. Enter your voucher details (Type, Date, Debit Ledger, Credit Ledger, Amount, Narration).
3. Check **"Also push to LedgerDesk Desktop over Wi-Fi"**.
4. Tap **Accept (Post)**.
5. The voucher saves on Android and immediately posts to LedgerDesk Desktop (Desktop refreshes automatically).

---

## Method 2: Offline `.sqlite` File Sync (No Wi-Fi Required)

### Desktop → Android
1. On LedgerDesk Desktop, click **Y: Data** in the top bar to save `LedgerDesk-Backup.sqlite`.
2. Transfer that `.sqlite` file to your Android phone (USB, Google Drive, AirDrop/Nearby Share).
3. On Android, tap **Sync → Import .sqlite** and select the file.

### Android → Desktop
1. On Android, tap **Sync → Export .sqlite** and save the file.
2. Copy it to your Desktop's data folder as `ledgerdesk.sqlite`:
   - **macOS**: `~/Library/Application Support/LedgerDesk/ledgerdesk.sqlite`
   - **Windows**: `%APPDATA%\LedgerDesk\ledgerdesk.sqlite`
3. Restart LedgerDesk Desktop.
