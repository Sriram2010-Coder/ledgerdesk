package com.ledgerdesk.mobile.data

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File

data class StorageBackupInfo(
    val locationLabel: String,
    val exists: Boolean,
    val sizeBytes: Long
)

object StorageBackupManager {
    private const val FILE_NAME = "ledgerdesk.sqlite"
    private const val SUB_DIR = "LedgerDesk"

    fun backupToSharedStorage(context: Context, bytes: ByteArray): Boolean {
        return runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = context.contentResolver
                val collection = MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                val relativePath = "${Environment.DIRECTORY_DOCUMENTS}/$SUB_DIR/"
                val existingUri = findMediaStoreUri(context)
                val targetUri = existingUri ?: resolver.insert(
                    collection,
                    ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, FILE_NAME)
                        put(MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream")
                        put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
                    }
                ) ?: return false
                resolver.openOutputStream(targetUri, "wt")?.use { out ->
                    out.write(bytes)
                } ?: return false
                true
            } else {
                @Suppress("DEPRECATION")
                val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), SUB_DIR)
                if (!dir.exists()) dir.mkdirs()
                File(dir, FILE_NAME).writeBytes(bytes)
                true
            }
        }.getOrDefault(false)
    }

    fun restoreFromSharedStorage(context: Context): ByteArray? {
        return runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val uri = findMediaStoreUri(context)
                if (uri != null) {
                    val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    if (bytes != null && bytes.isNotEmpty()) return bytes
                }
            }
            @Suppress("DEPRECATION")
            val file = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), "$SUB_DIR/$FILE_NAME")
            if (file.exists() && file.canRead()) file.readBytes() else null
        }.getOrNull()
    }

    fun getBackupInfo(context: Context): StorageBackupInfo {
        val label = "Documents/$SUB_DIR/$FILE_NAME"
        val bytes = restoreFromSharedStorage(context)
        return StorageBackupInfo(
            locationLabel = label,
            exists = bytes != null && bytes.isNotEmpty(),
            sizeBytes = bytes?.size?.toLong() ?: 0L
        )
    }

    private fun findMediaStoreUri(context: Context): Uri? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
        val resolver = context.contentResolver
        val collection = MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val projection = arrayOf(MediaStore.MediaColumns._ID)
        val selection = "${MediaStore.MediaColumns.DISPLAY_NAME} = ? AND ${MediaStore.MediaColumns.RELATIVE_PATH} LIKE ?"
        val args = arrayOf(FILE_NAME, "%$SUB_DIR%")
        resolver.query(collection, projection, selection, args, null)?.use { c ->
            if (c.moveToFirst()) {
                val id = c.getLong(0)
                return Uri.withAppendedPath(collection, id.toString())
            }
        }
        return null
    }
}
