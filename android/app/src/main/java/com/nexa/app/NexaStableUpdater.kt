package com.nexa.app

import android.app.PendingIntent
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
import android.app.Dialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.view.Window
import android.view.WindowManager
import android.view.Gravity
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.ProgressBar
import android.content.res.ColorStateList
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

internal object NexaStableUpdater {
    const val PACKAGE = "com.nexa.app"
    const val RESULT = "$PACKAGE.UPDATE_RESULT"
    private const val BRANCH = "stable"
    private const val DOWNLOADS = "https://github.com/C666249/Nexa/releases/download/"
    private const val CHANNEL = "${DOWNLOADS}nexa-stable-channel/stable-update.json"
    private const val CACHE_PREFIX = "nexa-stable-update-"
    private const val MAX_APK = 160L * 1024 * 1024
    private val digestPattern = Regex("[a-f0-9]{64}")
    private val versionPattern = Regex("""[0-9]+\.[0-9]+\.[0-9]+""")
    private val busy = AtomicBoolean()

    private data class Release(val name: String, val code: Long, val url: String, val size: Long, val sha: String)

    fun check(activity: MainActivity) {
        if (activity.packageName != PACKAGE || !busy.compareAndSet(false, true)) return
        val progress = NexaUpdateDialog(activity, "检查 Stable 更新", "正在读取 GitHub 发布渠道…", progressMode = 1)
        progress.setCancelable(false)
        progress.show()
        thread(name = "NexaStableCheck") {
            try {
                val pm = activity.packageManager
                val current = pm.getPackageInfo(PACKAGE, signingFlags())
                val pin = trustedSigner(activity)
                if (signer(current) != pin) throw IOException("当前安装的 Stable 签名不同，请先备份并迁移到固定签名版")
                val release = readRelease(pin)
                finish(activity, progress) {
                    if (release.code <= version(current)) {
                        toast(activity, "当前已是最新 Stable 版本")
                    } else {
                        NexaUpdateDialog(activity, "发现 Nexa Stable ${release.name}",
                            "下载完成后会打开 Android 安装确认。覆盖更新会保留 Stable 数据。",
                            negative = "稍后", positive = "下载并安装", onPositive = { download(activity, release, pin) }).show()
                    }
                }
            } catch (error: Exception) {
                finish(activity, progress) {
                    NexaUpdateDialog(activity, "检查更新失败", error.message ?: "网络异常",
                        negative = "取消", positive = "重试", onPositive = { check(activity) }).show()
                }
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
        if (data.getString("packageName") != PACKAGE || data.getString("channel") != "stable" ||
            data.getString("sourceBranch") != BRANCH || !Regex("[a-f0-9]{40}").matches(data.getString("sourceCommit")) ||
            data.getString("certificateSha256") != pin || !versionPattern.matches(release.name) ||
            release.code !in 45..Int.MAX_VALUE.toLong() || release.size !in 1..MAX_APK || !digestPattern.matches(release.sha) ||
            release.url != "${DOWNLOADS}nexa-stable-${release.code}/Nexa-Stable-${release.code}.apk") {
            throw IOException("更新清单与 Stable 渠道或固定签名不符")
        }
        return release
    }

    private fun download(activity: MainActivity, release: Release, pin: String) {
        val pm = activity.packageManager
        if (!pm.canRequestPackageInstalls()) {
            NexaUpdateDialog(activity, "允许 Nexa Stable 安装更新",
                "请在系统设置允许 Nexa Stable 安装应用，返回后再次检查更新。",
                negative = "取消", positive = "去设置", onPositive = {
                    try {
                        activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$PACKAGE")))
                    } catch (_: Exception) { toast(activity, "请在系统设置中授权") }
                }).show()
            return
        }
        if (!busy.compareAndSet(false, true)) return
        val cancelled = AtomicBoolean()
        val progress = NexaUpdateDialog(activity, "下载 ${release.name}", "正在下载 0.0%",
            negative = "取消", onNegative = { cancelled.set(true) }, progressMode = 2)
        progress.setOnCancelListener { cancelled.set(true) }
        progress.show()
        thread(name = "NexaStableDownload") {
            val installer = pm.packageInstaller
            var apk: File? = null
            var sessionId: Int? = null
            var committed = false
            try {
                if (installer.mySessions.any { it.appPackageName == PACKAGE }) throw IOException("已有等待确认的 Stable 安装")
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
                                activity.runOnUiThread { if (progress.isShowing) { progress.setMessage("正在下载 $label"); progress.setDownloadProgress(tenths) } }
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
                    val callback = Intent(activity, NexaStableInstallReceiver::class.java).setAction(RESULT)
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                    session.commit(PendingIntent.getBroadcast(activity, id, callback, flags).intentSender)
                    committed = true
                }
                finish(activity, progress) { toast(activity, "请在 Android 安装界面确认覆盖更新") }
            } catch (error: Exception) {
                finish(activity, progress) {
                    if (!cancelled.get()) NexaUpdateDialog(activity, "下载或安装未完成", error.message ?: "请重试",
                        negative = "取消", positive = "重试", onPositive = { download(activity, release, pin) }).show()
                }
            } finally {
                if (!committed) sessionId?.let { runCatching { installer.abandonSession(it) } }
                apk?.delete()
            }
        }
    }

    private fun trustedSigner(context: Context) = context.resources.openRawResource(R.raw.nexa_stable_signer).bufferedReader().use { it.readText().trim() }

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
                connection.setRequestProperty("User-Agent", "Nexa-Stable-Updater")
                when (val status = connection.responseCode) {
                    200 -> return connection.inputStream.use(read)
                    301, 302, 303, 307, 308 -> url = URL(url, connection.getHeaderField("Location") ?: throw IOException("更新重定向无效"))
                    404 -> throw IOException("Stable 更新渠道暂无可用发布")
                    else -> throw IOException("GitHub HTTP $status")
                }
            } finally { connection.disconnect() }
        }
        throw IOException("更新重定向次数过多")
    }

    private fun finish(activity: MainActivity, dialog: NexaUpdateDialog, callback: () -> Unit) {
        activity.runOnUiThread {
            busy.set(false)
            if (!activity.isFinishing && !activity.isDestroyed) { dialog.dismiss(); callback() }
        }
    }

    private fun toast(context: Context, message: String) = Toast.makeText(context, message, Toast.LENGTH_LONG).show()
}

/** Project-owned, theme-matched updater surface. Android still owns installer/permission UI. */
private class NexaUpdateDialog(
    private val activity: MainActivity,
    title: String,
    message: String,
    negative: String? = null,
    positive: String? = null,
    onNegative: (() -> Unit)? = null,
    onPositive: (() -> Unit)? = null,
    progressMode: Int = 0
) : Dialog(activity) {
    private val density = activity.resources.displayMetrics.density
    private fun dp(value: Int) = (value * density + .5f).toInt()
    private fun tone(hex: String) = Color.parseColor(hex)
    private fun shape(color: String, radius: Int) = GradientDrawable().apply {
        setColor(tone(color)); cornerRadius = dp(radius).toFloat()
    }
    private val body = TextView(activity)
    private val bar = if (progressMode != 0) ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal) else null
    private val panel = LinearLayout(activity)
    init {
        requestWindowFeature(Window.FEATURE_NO_TITLE)
        setCanceledOnTouchOutside(false)
        panel.orientation = LinearLayout.VERTICAL
        panel.setPadding(dp(22), dp(22), dp(22), dp(18))
        panel.background = GradientDrawable(GradientDrawable.Orientation.TL_BR,
            intArrayOf(tone("#FFFEFA"), tone("#F6EFE5"))).apply { cornerRadius = dp(24).toFloat() }
        panel.elevation = dp(12).toFloat()
        val heading = TextView(activity).apply {
            text = title; textSize = 19f; setTextColor(tone("#302A23"))
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }
        panel.addView(heading)
        body.apply {
            text = message; textSize = 14f; setTextColor(tone("#756451")); setLineSpacing(dp(3).toFloat(), 1f)
        }
        panel.addView(body, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(12) })
        bar?.let {
            it.isIndeterminate = progressMode == 1
            it.max = 1000
            it.progressTintList = ColorStateList.valueOf(tone("#9B805E"))
            it.indeterminateTintList = ColorStateList.valueOf(tone("#9B805E"))
            it.progressBackgroundTintList = ColorStateList.valueOf(tone("#E8DECF"))
            panel.addView(it, LinearLayout.LayoutParams(-1, dp(6)).apply { topMargin = dp(18) })
        }
        if (negative != null || positive != null) {
            val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
            fun addAction(label: String, primary: Boolean, action: (() -> Unit)?) {
                val view = TextView(activity).apply {
                    text = label; textSize = 14f; gravity = Gravity.CENTER
                    typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                    setTextColor(tone(if (primary) "#FFFFFF" else "#756451"))
                    background = shape(if (primary) "#897052" else "#EDE4D7", 12)
                    isClickable = true; isFocusable = true
                    setOnClickListener { dismiss(); action?.invoke() }
                }
                row.addView(view, LinearLayout.LayoutParams(0, dp(46), 1f).apply {
                    if (row.childCount > 0) marginStart = dp(10)
                })
            }
            negative?.let { addAction(it, false, onNegative) }
            positive?.let { addAction(it, true, onPositive) }
            panel.addView(row, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(22) })
        }
        setContentView(panel)
        window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
            setDimAmount(.30f)
        }
    }
    override fun show() {
        super.show()
        window?.setLayout(minOf(dp(356), activity.resources.displayMetrics.widthPixels - dp(40)), ViewGroup.LayoutParams.WRAP_CONTENT)
        panel.alpha = 0f; panel.translationY = dp(12).toFloat()
        panel.animate().alpha(1f).translationY(0f).setDuration(220).start()
    }
    fun setMessage(value: String) { body.text = value }
    fun setDownloadProgress(value: Int) { bar?.setProgress(value.coerceIn(0, 1000), true) }
}

class NexaStableInstallReceiver : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != NexaStableUpdater.RESULT || context.packageName != NexaStableUpdater.PACKAGE) return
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
            Toast.makeText(context, "Stable 安装未完成，原版仍可打开", Toast.LENGTH_LONG).show()
        }
    }
}
