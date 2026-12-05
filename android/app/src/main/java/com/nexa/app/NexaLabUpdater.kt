package com.nexa.app

import android.app.PendingIntent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

internal object NexaLabUpdater {
    const val PACKAGE = "com.nexa.app.lab"
    const val RESULT = "$PACKAGE.UPDATE_RESULT"
    private const val BRANCH = "lab-todo-gold34"
    private const val DOWNLOADS = "https://github.com/C666249/Nexa/releases/download/"
    private const val CHANNEL = "${DOWNLOADS}nexa-lab-todo-channel/nexa-lab-update.json"
    private const val CACHE_PREFIX = "nexa-lab-update-"
    private const val MAX_APK = 160L * 1024 * 1024
    private val digestPattern = Regex("[a-f0-9]{64}")
    private val versionPattern = Regex("1\\.0\\.34-lab\\.([1-9][0-9]*)")
    private val busy = AtomicBoolean()

    private data class Release(val name: String, val code: Long, val url: String, val size: Long, val sha: String)

    fun check(activity: MainActivity) {
        if (activity.packageName != PACKAGE || !busy.compareAndSet(false, true)) return
        val progress = AlertDialog.Builder(activity).setTitle("检查 Lab 更新")
            .setMessage("正在读取 GitHub 发布渠道…").setCancelable(false).showRounded()
        thread(name = "NexaLabCheck") {
            try {
                val pm = activity.packageManager
                val current = pm.getPackageInfo(PACKAGE, signingFlags())
                val pin = trustedSigner(activity)
                if (signer(current) != pin) throw IOException("当前安装的 Lab 签名不同，请先备份并迁移到固定签名版")
                val release = readRelease(pin)
                finish(activity, progress) {
                    if (release.code <= version(current)) {
                        toast(activity, "当前已是最新 Lab 版本")
                    } else {
                        AlertDialog.Builder(activity).setTitle("发现 Nexa Lab ${release.name}")
                            .setMessage("下载完成后会打开 Android 安装确认。覆盖更新会保留 Lab 数据。")
                            .setNegativeButton("稍后", null)
                            .setPositiveButton("下载并安装") { _, _ -> download(activity, release, pin) }.showRounded()
                    }
                }
            } catch (error: Exception) {
                finish(activity, progress) { toast(activity, "检查失败：${error.message ?: "网络异常"}") }
            }
        }
    }

    private fun readRelease(pin: String): Release {
        val data = JSONObject(withDownload(CHANNEL) { stream ->
            val output = java.io.ByteArrayOutputStream()
            val buffer = ByteArray(4096)
            while (true) {
                val length = stream.read(buffer)
                if (length == -1) break
                if (output.size() + length > 65536) throw IOException("更新清单过大")
                output.write(buffer, 0, length)
            }
            output.toString(Charsets.UTF_8.name())
        })
        val release = Release(data.getString("versionName"), data.getLong("versionCode"),
            data.getString("apkUrl"), data.getLong("sizeBytes"), data.getString("sha256"))
        val revision = versionPattern.matchEntire(release.name)?.groupValues?.get(1)?.toLongOrNull()
        if (data.getString("packageName") != PACKAGE || data.getString("channel") != "lab-todo" ||
            data.getString("sourceBranch") != BRANCH || !Regex("[a-f0-9]{40}").matches(data.getString("sourceCommit")) ||
            data.getString("certificateSha256") != pin || revision == null || revision !in 3..999 ||
            release.code != 103400L + revision || release.size !in 1..MAX_APK || !digestPattern.matches(release.sha) ||
            release.url != "${DOWNLOADS}nexa-lab-todo-${release.code}/Nexa-Lab-${release.code}.apk") {
            throw IOException("更新清单与 Lab 渠道或固定签名不符")
        }
        return release
    }

    private fun download(activity: MainActivity, release: Release, pin: String) {
        val pm = activity.packageManager
        if (!pm.canRequestPackageInstalls()) {
            AlertDialog.Builder(activity).setTitle("允许 Nexa Lab 安装更新")
                .setMessage("请在系统设置允许 Nexa Lab 安装应用，返回后再次检查更新。")
                .setNegativeButton("取消", null).setPositiveButton("去设置") { _, _ ->
                    try {
                        activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$PACKAGE")))
                    } catch (_: Exception) { toast(activity, "请在系统设置中授权") }
                }.showRounded()
            return
        }
        if (!busy.compareAndSet(false, true)) return
        val cancelled = AtomicBoolean()
        val progress = AlertDialog.Builder(activity).setTitle("下载 ${release.name}").setMessage("正在下载 0.0%")
            .setNegativeButton("取消") { _, _ -> cancelled.set(true) }
            .setOnCancelListener { cancelled.set(true) }.showRounded()
        thread(name = "NexaLabDownload") {
            val installer = pm.packageInstaller
            var apk: File? = null
            var sessionId: Int? = null
            var committed = false
            try {
                if (installer.mySessions.any { it.appPackageName == PACKAGE }) throw IOException("已有等待确认的 Lab 安装")
                activity.cacheDir.listFiles()?.filter { it.name.startsWith(CACHE_PREFIX) && it.extension == "apk" }?.forEach { it.delete() }
                val file = File.createTempFile(CACHE_PREFIX, ".apk", activity.cacheDir)
                apk = file
                val digest = MessageDigest.getInstance("SHA-256")
                var received = 0L
                var shown = 0
                var nextProgressAt = 0L
                withDownload(release.url) { input ->
                    file.outputStream().use { output ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            val count = input.read(buffer)
                            if (count == -1) break
                            if (cancelled.get()) throw IOException("下载已取消")
                            received += count
                            if (received > release.size) throw IOException("安装包大小不匹配")
                            digest.update(buffer, 0, count)
                            output.write(buffer, 0, count)
                            val tenths = (received * 1000 / release.size).toInt()
                            val now = android.os.SystemClock.elapsedRealtime()
                            if (tenths != shown && (now >= nextProgressAt || tenths == 1000)) {
                                shown = tenths
                                nextProgressAt = now + 80
                                val label = "${tenths / 10}.${tenths % 10}%"
                                activity.runOnUiThread { if (progress.isShowing) progress.setMessage("正在下载 $label") }
                            }
                        }
                    }
                }
                if (received != release.size || hex(digest.digest()) != release.sha) throw IOException("安装包 SHA-256 校验失败")
                val next = pm.getPackageArchiveInfo(file.path, signingFlags()) ?: throw IOException("安装包无效")
                val current = pm.getPackageInfo(PACKAGE, signingFlags())
                if (next.packageName != PACKAGE || version(next) != release.code || next.versionName != release.name ||
                    version(next) <= version(current) || signer(next) != pin || signer(current) != pin) {
                    throw IOException("安装包包名、版本或证书校验失败")
                }
                if (cancelled.get() || activity.isDestroyed || activity.isFinishing) throw IOException("安装已取消")
                val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
                    setAppPackageName(PACKAGE)
                    setSize(release.size)
                    if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
                }
                val id = installer.createSession(params)
                sessionId = id
                installer.openSession(id).use { session ->
                    file.inputStream().use { input ->
                        session.openWrite("base.apk", 0, release.size).use { output ->
                            input.copyTo(output)
                            session.fsync(output)
                        }
                    }
                    if (cancelled.get()) throw IOException("安装已取消")
                    // Android owns the staged APK. No downloaded file remains in the app or Downloads.
                    if (!file.delete()) throw IOException("无法清理下载的安装包")
                    val callback = Intent(activity, NexaLabInstallReceiver::class.java).setAction(RESULT)
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                    session.commit(PendingIntent.getBroadcast(activity, id, callback, flags).intentSender)
                    committed = true
                }
                finish(activity, progress) { toast(activity, "请在 Android 安装界面确认覆盖更新") }
            } catch (error: Exception) {
                finish(activity, progress) { toast(activity, error.message ?: "安装未完成") }
            } finally {
                if (!committed) sessionId?.let { runCatching { installer.abandonSession(it) } }
                apk?.delete()
            }
        }
    }

    private fun AlertDialog.Builder.showRounded(): AlertDialog {
        val dialog = create()
        dialog.show()
        val density = dialog.context.resources.displayMetrics.density
        val paper = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = 24f * density
            setColor(Color.parseColor("#FFFDF8"))
            setStroke(density.toInt().coerceAtLeast(1), Color.parseColor("#E8E0D4"))
        }
        dialog.window?.apply {
            setBackgroundDrawable(InsetDrawable(paper, (16 * density).toInt()))
            setDimAmount(0.30f)
        }
        for (which in listOf(AlertDialog.BUTTON_POSITIVE, AlertDialog.BUTTON_NEGATIVE, AlertDialog.BUTTON_NEUTRAL)) {
            dialog.getButton(which)?.setTextColor(Color.parseColor("#897052"))
        }
        dialog.findViewById<android.widget.TextView>(android.R.id.message)?.setTextColor(Color.parseColor("#5C4D3C"))
        return dialog
    }

    private fun trustedSigner(context: Context) = context.resources.openRawResource(R.raw.nexa_lab_signer).bufferedReader().use { it.readText().trim() }

    @Suppress("DEPRECATION")
    private fun signingFlags() = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

    @Suppress("DEPRECATION")
    private fun version(info: PackageInfo) = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()

    @Suppress("DEPRECATION")
    private fun signer(info: PackageInfo): String {
        val signatures = if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners else info.signatures
        val signature = signatures?.singleOrNull() ?: throw IOException("无法验证安装包签名")
        return hex(MessageDigest.getInstance("SHA-256").digest(signature.toByteArray()))
    }

    private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it.toInt() and 255) }

    private fun <T> withDownload(address: String, read: (java.io.InputStream) -> T): T {
        var url = URL(address)
        repeat(6) {
            if (url.protocol != "https" || url.userInfo != null || url.port !in listOf(-1, 443) ||
                url.host !in setOf("github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com")) {
                throw IOException("更新地址不受信任")
            }
            val connection = url.openConnection() as HttpURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 15000
                connection.readTimeout = 20000
                connection.useCaches = false
                connection.setRequestProperty("User-Agent", "Nexa-Lab-Updater")
                when (val status = connection.responseCode) {
                    200 -> return connection.inputStream.use(read)
                    301, 302, 303, 307, 308 -> url = URL(url, connection.getHeaderField("Location") ?: throw IOException("更新重定向无效"))
                    404 -> throw IOException("Lab 更新渠道暂无可用发布")
                    else -> throw IOException("GitHub HTTP $status")
                }
            } finally { connection.disconnect() }
        }
        throw IOException("更新重定向次数过多")
    }

    private fun finish(activity: MainActivity, dialog: AlertDialog, callback: () -> Unit) {
        activity.runOnUiThread {
            busy.set(false)
            if (!activity.isFinishing && !activity.isDestroyed) { dialog.dismiss(); callback() }
        }
    }

    private fun toast(context: Context, message: String) = Toast.makeText(context, message, Toast.LENGTH_LONG).show()
}

class NexaLabInstallReceiver : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != NexaLabUpdater.RESULT || context.packageName != NexaLabUpdater.PACKAGE) return
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            val confirmation = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
            if (confirmation != null && runCatching {
                    context.startActivity(confirmation.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }.isSuccess) return
            val id = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)
            if (id >= 0) runCatching { context.packageManager.packageInstaller.abandonSession(id) }
        }
        if (status != PackageInstaller.STATUS_SUCCESS) {
            Toast.makeText(context, "Lab 安装未完成，原版仍可打开", Toast.LENGTH_LONG).show()
        }
    }
}
