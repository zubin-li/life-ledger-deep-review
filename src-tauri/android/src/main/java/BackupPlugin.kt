// SPDX-License-Identifier: Apache-2.0 OR MIT
package app.zubinli.lifeledger.backup

import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import android.util.Base64
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowInsetsControllerCompat
import androidx.activity.result.ActivityResult
import app.tauri.Logger
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.io.BufferedOutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import java.util.zip.CRC32

private const val BUFFER_SIZE = 65536

@InvokeArg
class PickExportArgs {
    var fileName: String? = null
    var mimeType: String? = null
}

@InvokeArg
class UriArgs {
    lateinit var uri: String
}

@InvokeArg
class WriteOpenArgs {
    lateinit var uri: String
}

@InvokeArg
class WriteChunkArgs {
    var handle: Int = 0
    var data: String = ""
}

@InvokeArg
class HandleArgs {
    var handle: Int = 0
}

@InvokeArg
class ReadChunkArgs {
    var handle: Int = 0
    var maxBytes: Int = BUFFER_SIZE
}

@InvokeArg
class BackEnabledArgs {
    var enabled: Boolean = false
}

@InvokeArg
class CloseWriteArgs {
    var handle: Int = 0
    var expectedLength: Long = -1
    var checksum: String? = null
}

private class WriteSession(val stream: BufferedOutputStream, val file: File, val uri: Uri) {
    val checksum = CRC32()
    var length: Long = 0
}

private class ReadSession(val stream: BufferedInputStream) {
    val checksum = CRC32()
}

private fun verifyBytes(input: InputStream): Pair<Long, String> {
    val checksum = CRC32()
    val buffer = ByteArray(BUFFER_SIZE)
    var length = 0L
    while (true) {
        val read = input.read(buffer)
        if (read < 0) break
        checksum.update(buffer, 0, read)
        length += read
    }
    return length to checksum.value.toString()
}

@InvokeArg
class SystemBarsArgs {
    var dark: Boolean = false
}

@TauriPlugin
class BackupPlugin(private val activity: Activity) : Plugin(activity) {
    private val writeSessions = ConcurrentHashMap<Int, WriteSession>()
    private val readSessions = ConcurrentHashMap<Int, ReadSession>()
    private val nextHandle = AtomicInteger(1)
    private val ioExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private var backCallback: OnBackPressedCallback? = null
    private var hostWebView: WebView? = null

    override fun load(webView: WebView) {
        super.load(webView)
        hostWebView = webView
        val componentActivity = activity as? ComponentActivity ?: return
        activity.runOnUiThread {
            componentActivity.enableEdgeToEdge()
            if (backCallback != null) return@runOnUiThread
            // Always on and registered after wry's own callback, so it runs first. Wry's fallback finishes the
            // Activity when the WebView has no history, which (a) skipped our sheets when the enable flag never
            // arrived and (b) crashed tao on destroy (FORTIFY destroyed mutex). Unhandled back now backgrounds
            // the task like Android 12+ root activities, so the app is never torn down by Back.
            val callback = object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val wv = hostWebView
                    if (wv == null) {
                        componentActivity.moveTaskToBack(true)
                        return
                    }
                    wv.evaluateJavascript("(function(){try{return window.LifeLedgerAndroidFace&&window.LifeLedgerAndroidFace.handleBack()?'1':'0';}catch(_){return '0';}})()") { result ->
                        if (result?.contains("1") != true) componentActivity.moveTaskToBack(true)
                    }
                }
            }
            backCallback = callback
            componentActivity.onBackPressedDispatcher.addCallback(componentActivity, callback)
        }
    }

    @Command
    fun setBackEnabled(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(BackEnabledArgs::class.java)
            // Kept for the JS bridge contract; the callback stays enabled and asks the page on every Back.
            val ret = JSObject()
            ret.put("enabled", args.enabled)
            invoke.resolve(ret)
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "setBackEnabled failed")
        }
    }

    @Command
    fun setSystemBars(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(SystemBarsArgs::class.java)
            activity.runOnUiThread {
                try {
                    activity.window.statusBarColor = Color.TRANSPARENT
                    activity.window.navigationBarColor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Color.TRANSPARENT else Color.BLACK
                    val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)
                    controller.isAppearanceLightStatusBars = !args.dark
                    controller.isAppearanceLightNavigationBars = !args.dark
                    val ret = JSObject()
                    ret.put("dark", args.dark)
                    invoke.resolve(ret)
                } catch (ex: Exception) {
                    invoke.reject(ex.message ?: "setSystemBars failed")
                }
            }
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "setSystemBars failed")
        }
    }

    @Command
    fun pickImport(invoke: Invoke) {
        try {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT)
            intent.addCategory(Intent.CATEGORY_OPENABLE)
            intent.type = "*/*"
            intent.putExtra(
                Intent.EXTRA_MIME_TYPES,
                arrayOf(
                    "application/json",
                    "text/plain",
                    "application/octet-stream",
                    "application/x-life-ledger-media",
                ),
            )
            startActivityForResult(invoke, intent, "importPickResult")
        } catch (ex: Exception) {
            val message = ex.message ?: "Failed to open document picker"
            Logger.error(message)
            invoke.reject(message)
        }
    }

    @ActivityCallback
    fun importPickResult(invoke: Invoke, result: ActivityResult) {
        try {
            when (result.resultCode) {
                Activity.RESULT_OK -> {
                    val uri = result.data?.data
                    if (uri == null) {
                        invoke.reject("No document selected")
                        return
                    }
                    ioExecutor.execute {
                        try {
                            val displayName = queryDisplayName(uri) ?: "life-ledger-backup"
                            val ret = JSObject()
                            ret.put("cancelled", false)
                            ret.put("uri", uri.toString())
                            ret.put("displayName", displayName)
                            invoke.resolve(ret)
                        } catch (ex: Exception) {
                            invoke.reject(ex.message ?: "Failed to read document metadata")
                        }
                    }
                }
                Activity.RESULT_CANCELED -> {
                    val ret = JSObject()
                    ret.put("cancelled", true)
                    invoke.resolve(ret)
                }
                else -> invoke.reject("Failed to open document")
            }
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Failed to read import picker result")
        }
    }

    @Command
    fun pickExport(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(PickExportArgs::class.java)
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            intent.addCategory(Intent.CATEGORY_OPENABLE)
            intent.putExtra(Intent.EXTRA_TITLE, args.fileName ?: "life-ledger-backup")
            intent.type = args.mimeType?.takeIf { it.isNotBlank() } ?: "application/octet-stream"

            startActivityForResult(invoke, intent, "exportPickResult")
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Failed to open save picker")
        }
    }

    @ActivityCallback
    fun exportPickResult(invoke: Invoke, result: ActivityResult) {
        try {
            when (result.resultCode) {
                Activity.RESULT_OK -> {
                    val uri = result.data?.data
                    if (uri == null) {
                        invoke.reject("No destination selected")
                        return
                    }
                    val ret = JSObject()
                    ret.put("cancelled", false)
                    ret.put("uri", uri.toString())
                    invoke.resolve(ret)
                }
                Activity.RESULT_CANCELED -> {
                    val ret = JSObject()
                    ret.put("cancelled", true)
                    invoke.resolve(ret)
                }
                else -> invoke.reject("Failed to create document")
            }
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Failed to read export picker result")
        }
    }

    @Command
    fun documentLength(invoke: Invoke) {
        ioExecutor.execute {
            try {
                val args = invoke.parseArgs(UriArgs::class.java)
                val uri = Uri.parse(args.uri)
                val length = queryLength(uri)
                if (length < 0) {
                    invoke.reject("Unable to read document length")
                    return@execute
                }
                val ret = JSObject()
                ret.put("length", length)
                invoke.resolve(ret)
            } catch (ex: Exception) {
                invoke.reject(ex.message ?: "documentLength failed")
            }
        }
    }

    @Command
    fun openWrite(invoke: Invoke) {
        ioExecutor.execute {
            var file: File? = null
            var stream: BufferedOutputStream? = null
            try {
                val args = invoke.parseArgs(WriteOpenArgs::class.java)
                val staging = File.createTempFile("ledger-backup-", ".tmp", activity.cacheDir)
                file = staging
                val output = BufferedOutputStream(FileOutputStream(staging), BUFFER_SIZE)
                stream = output
                val handle = nextHandle.getAndIncrement()
                writeSessions[handle] = WriteSession(output, staging, Uri.parse(args.uri))
                val ret = JSObject()
                ret.put("handle", handle)
                invoke.resolve(ret)
            } catch (ex: Exception) {
                try { stream?.close() } catch (_: Throwable) {}
                file?.delete()
                invoke.reject(ex.message ?: "openWrite failed")
            }
        }
    }

    @Command
    fun writeChunk(invoke: Invoke) {
        ioExecutor.execute {
            try {
                val args = invoke.parseArgs(WriteChunkArgs::class.java)
                val session = writeSessions[args.handle] ?: throw Exception("invalid-write-handle")
                val bytes = Base64.decode(args.data, Base64.DEFAULT)
                session.stream.write(bytes)
                session.checksum.update(bytes)
                session.length += bytes.size
                val ret = JSObject()
                ret.put("written", bytes.size)
                invoke.resolve(ret)
            } catch (ex: Exception) {
                // JS aborts this session; the user's destination has not been opened.
                invoke.reject(ex.message ?: "writeChunk failed")
            }
        }
    }

    @Command
    fun closeWrite(invoke: Invoke) {
        ioExecutor.execute {
            var session: WriteSession? = null
            try {
                val args = invoke.parseArgs(CloseWriteArgs::class.java)
                val current = writeSessions.remove(args.handle) ?: throw Exception("invalid-write-handle")
                session = current
                current.stream.close()
                val ret = JSObject()
                if (args.expectedLength < 0 || args.checksum == null) {
                    ret.put("checksum", "0")
                    ret.put("length", 0)
                    invoke.resolve(ret)
                    return@execute
                }
                val expected = args.expectedLength to args.checksum
                val staged = current.file.inputStream().use { verifyBytes(it) }
                if (staged != expected || current.length != args.expectedLength || current.checksum.value.toString() != args.checksum) {
                    throw Exception("backup-verification-failed")
                }
                // SAF has no atomic rename/replace. Only open the destination once all new bytes are verified.
                val pfd = activity.contentResolver.openFileDescriptor(current.uri, "wt")
                    ?: throw Exception("Unable to open document for writing")
                ParcelFileDescriptor.AutoCloseOutputStream(pfd).use { output ->
                    current.file.inputStream().use { input -> input.copyTo(output, BUFFER_SIZE) }
                }
                val saved = activity.contentResolver.openInputStream(current.uri)?.use { verifyBytes(it) }
                    ?: throw Exception("Unable to verify saved backup")
                if (saved != staged) throw Exception("backup-verification-failed")
                ret.put("checksum", saved.second)
                ret.put("length", saved.first)
                invoke.resolve(ret)
            } catch (ex: Exception) {
                invoke.reject(ex.message ?: "closeWrite failed")
            } finally {
                session?.file?.delete()
            }
        }
    }

    @Command
    fun openRead(invoke: Invoke) {
        ioExecutor.execute {
            var opened: ParcelFileDescriptor? = null
            var stream: BufferedInputStream? = null
            try {
                val args = invoke.parseArgs(UriArgs::class.java)
                val uri = Uri.parse(args.uri)
                opened = activity.contentResolver.openFileDescriptor(uri, "r")
                if (opened == null) {
                    invoke.reject("Unable to open document for reading")
                    return@execute
                }
                val handle = nextHandle.getAndIncrement()
                val pfd = opened
                stream = BufferedInputStream(ParcelFileDescriptor.AutoCloseInputStream(pfd), BUFFER_SIZE)
                opened = null
                readSessions[handle] = ReadSession(stream)
                val ret = JSObject()
                ret.put("handle", handle)
                invoke.resolve(ret)
            } catch (ex: Exception) {
                try { stream?.close() } catch (_: Throwable) {}
                try { opened?.close() } catch (_: Throwable) {}
                invoke.reject(ex.message ?: "openRead failed")
            }
        }
    }

    @Command
    fun readChunk(invoke: Invoke) {
        ioExecutor.execute {
            try {
                val args = invoke.parseArgs(ReadChunkArgs::class.java)
                val session = readSessions[args.handle]
                    ?: run {
                        invoke.reject("invalid-read-handle")
                        return@execute
                    }
                val maxBytes = args.maxBytes.coerceIn(1, BUFFER_SIZE)
                val buf = ByteArray(maxBytes)
                val read = session.stream.read(buf)
                val ret = JSObject()
                if (read < 0) {
                    ret.put("done", true)
                    ret.put("data", "")
                } else {
                    val slice = buf.copyOf(read)
                    session.checksum.update(slice)
                    ret.put("done", false)
                    ret.put("data", Base64.encodeToString(slice, Base64.NO_WRAP))
                }
                invoke.resolve(ret)
            } catch (ex: Exception) {
                invoke.reject(ex.message ?: "readChunk failed")
            }
        }
    }

    @Command
    fun closeRead(invoke: Invoke) {
        ioExecutor.execute {
            try {
                val args = invoke.parseArgs(HandleArgs::class.java)
                val session = readSessions.remove(args.handle)
                    ?: run {
                        invoke.reject("invalid-read-handle")
                        return@execute
                    }
                var closeError: Throwable? = null
                try {
                    session.stream.close()
                } catch (t: Throwable) {
                    closeError = t
                }

                if (closeError != null) throw (closeError as? Exception ?: Exception(closeError))

                val ret = JSObject()
                ret.put("checksum", session.checksum.value.toString())
                invoke.resolve(ret)
            } catch (ex: Exception) {
                invoke.reject(ex.message ?: "closeRead failed")
            }
        }
    }

    @Command
    fun getRingerMode(invoke: Invoke) {
        try {
            val audioManager = activity.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            val ringerMode = audioManager?.ringerMode ?: AudioManager.RINGER_MODE_SILENT
            val dndActive = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val nm = activity.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                val filter = nm?.currentInterruptionFilter ?: NotificationManager.INTERRUPTION_FILTER_ALL
                filter == NotificationManager.INTERRUPTION_FILTER_NONE ||
                    filter == NotificationManager.INTERRUPTION_FILTER_ALARMS ||
                    filter == NotificationManager.INTERRUPTION_FILTER_PRIORITY
            } else {
                false
            }
            val modeName = when {
                dndActive -> "dnd"
                ringerMode == AudioManager.RINGER_MODE_NORMAL -> "normal"
                ringerMode == AudioManager.RINGER_MODE_VIBRATE -> "vibrate"
                else -> "silent"
            }
            val ret = JSObject()
            ret.put("mode", modeName)
            ret.put("silent", dndActive || ringerMode != AudioManager.RINGER_MODE_NORMAL)
            invoke.resolve(ret)
        } catch (_: Exception) {
            val ret = JSObject()
            ret.put("mode", "silent")
            ret.put("silent", true)
            invoke.resolve(ret)
        }
    }

    private fun queryDisplayName(uri: Uri): String? {
        activity.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (nameIndex >= 0 && cursor.moveToFirst()) {
                return cursor.getString(nameIndex)
            }
        }
        return null
    }

    private fun queryLength(uri: Uri): Long {
        activity.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
            if (sizeIndex >= 0 && cursor.moveToFirst() && !cursor.isNull(sizeIndex)) {
                return cursor.getLong(sizeIndex)
            }
        }
        val pfd = activity.contentResolver.openFileDescriptor(uri, "r") ?: return -1
        pfd.use { return it.statSize }
    }
}