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
    private const val RANGE_PREFIX = "nexa-stable-ranges-"
    private val rangeDirPattern = Regex("""nexa-stable-ranges-([0-9]+)-([a-f0-9]{64})""")
    private const val MAX_APK = 160L * 1024 * 1024
    private val digestPattern = Regex("[a-f0-9]{64}")
    private val versionPattern = Regex("""[0-9]+\.[0-9]+\.[0-9]+""")
    private val busy = AtomicBoolean()

    internal data class Release(val name: String, val code: Long, val url: String, val size: Long, val sha: String, val notes: String = "")
    internal data class CheckedRelease(val release: Release, val installed: Long, val pin: String)
    private var generation = 0 // Main-thread token; manual checks supersede the silent offer.
    private var offer = java.lang.ref.WeakReference<NexaUpdateDialog>(null)
    @Volatile private var debugProbe: ((MainActivity) -> CheckedRelease)? = null

    // Instrumentation-only injection; release builds ignore/reject it, and the JS bridge exposes no hook.
    internal fun setDebugProbe(activityContext: Context, probe: ((MainActivity) -> CheckedRelease)?) {
        check(activityContext.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0)
        debugProbe = probe
    }

    private fun inspect(activity: MainActivity): CheckedRelease {
        val pm = activity.packageManager
        val current = pm.getPackageInfo(PACKAGE, signingFlags())
        val pin = trustedSigner(activity)
        if (signer(current) != pin) throw IOException("当前安装的 Stable 签名不同，请先备份并迁移到固定签名版")
        return CheckedRelease(readRelease(pin), version(current), pin)
    }

    internal fun checkAutomatically(activity: MainActivity, visit: Int) {
        if (!activity.isUpdateVisit(visit) || activity.packageName != PACKAGE || busy.get() || offer.get()?.isShowing == true) return
        val ticket = ++generation
        thread(name = "NexaStableAutoCheck") {
            val checked = runCatching {
                val probe = if (activity.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0) debugProbe else null
                probe?.invoke(activity) ?: inspect(activity)
            }.getOrNull() ?: return@thread // Both network failure and no newer release are silent.
            if (checked.release.code <= checked.installed) return@thread
            activity.runOnUiThread {
                activity.whenUpdateSurfaceReady(visit, { ticket == generation && !busy.get() && offer.get()?.isShowing != true }) {
                    if (ticket == generation && !busy.get() && offer.get()?.isShowing != true) showOffer(activity, checked)
                }
            }
        }
    }

    fun check(activity: MainActivity) {
        if (activity.packageName != PACKAGE || !busy.compareAndSet(false, true)) return
        ++generation
        activity.consumeUpdateVisit() // A deliberate check supersedes a queued startup check.
        if (offer.get()?.isShowing == true) { busy.set(false); return }
        val progress = NexaUpdateDialog(activity, "检查 Stable 更新", "正在读取 GitHub 发布渠道…", progressMode = 1)
        progress.setCancelable(false)
        progress.show()
        thread(name = "NexaStableCheck") {
            try {
                val checked = inspect(activity)
                cleanOldApks(activity, checked.installed, checked.release.code, checked.release.sha)
                finish(activity, progress) {
                    if (checked.release.code <= checked.installed) toast(activity, "当前已是最新 Stable 版本")
                    else showOffer(activity, checked)
                }
            } catch (error: Exception) {
                finish(activity, progress) {
                    NexaUpdateDialog(activity, "检查更新失败", error.message ?: "网络异常",
                        negative = "取消", positive = "重试", onPositive = { check(activity) }).show()
                }
            }
        }
    }

    private fun showOffer(activity: MainActivity, checked: CheckedRelease) {
        if (activity.isFinishing || activity.isDestroyed || offer.get()?.isShowing == true) return
        val release = checked.release
        val reusable = cachedApk(activity, release.code).let { it.isFile && it.length() == release.size }
        val partial = rangeDir(activity, release).listFiles()?.any { it.isFile && it.extension == "part" && it.length() > 0 } == true
        val pending = activity.packageManager.packageInstaller.mySessions.any { it.appPackageName == PACKAGE }
        val status = when {
            reusable -> "已找到上次下载的安装包，将重新校验并继续安装，无需重复下载。"
            pending -> "上次安装未完成。将清理旧的 Stable 安装会话并重新安装，保留应用数据。"
            partial -> "发现上次下载的分段，将继续下载剩余内容。"
            else -> "下载完成后会打开 Android 安装确认。覆盖更新会保留 Stable 数据。"
        }
        val notes = release.notes.ifBlank { "该版本未提供更新说明" }
        val size = String.format(java.util.Locale.ROOT, "%.1f MB", release.size / 1048576.0)
        val panel = NexaUpdateDialog(activity, "发现 Nexa Stable ${release.name}",
            "更新内容（$size）\n$notes\n\n$status",
            negative = "稍后", positive = if (reusable || pending) "继续安装" else if (partial) "继续下载" else "下载并安装",
            onPositive = { download(activity, release, checked.pin) }, scrollMessage = true)
        offer = java.lang.ref.WeakReference(panel)
        panel.show()
    }

    internal fun dismissAutomaticOffer(activity: MainActivity) {
        offer.get()?.takeIf { it.belongsTo(activity) && it.isShowing }?.dismiss()
    }

    // Keep only a fully verified APK in private, non-backed-up storage. A cancelled
    // Android confirmation must not force the user to fetch it again.
    private fun updateDir(context: Context): File = File(context.noBackupFilesDir, "nexa-stable-updates").apply { mkdirs() }
    private fun cachedApk(context: Context, code: Long): File = File(updateDir(context), "$CACHE_PREFIX$code.apk")
    private fun rangeDir(context: Context, release: Release): File =
        File(updateDir(context), "$RANGE_PREFIX${release.code}-${release.sha}")

    private fun cleanOldApks(context: Context, installed: Long, keep: Long? = null, keepSha: String? = null) {
        updateDir(context).listFiles()?.forEach { file ->
            val code = file.name.removePrefix(CACHE_PREFIX).removeSuffix(".apk").toLongOrNull()
            if (file.name.startsWith(CACHE_PREFIX) && file.extension == "apk" && code != null &&
                (code <= installed || (keep != null && code != keep))) file.delete()
            if (file.name.startsWith("nexa-stable-part-") && file.extension == "apk") file.delete()
            val range = rangeDirPattern.matchEntire(file.name)
            if (file.isDirectory && range != null) {
                val oldCode = range.groupValues[1].toLongOrNull()
                if (oldCode == null || oldCode <= installed || (keep != null && oldCode != keep) ||
                    (keepSha != null && range.groupValues[2] != keepSha)) RangeApkDownload.clear(file)
            }
        }
    }
    private fun apkDigest(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) { val count = input.read(buffer); if (count == -1) break; digest.update(buffer, 0, count) }
        }
        return hex(digest.digest())
    }
    private fun verifyApk(pm: PackageManager, file: File, release: Release, pin: String) {
        if (!file.isFile || file.length() != release.size || apkDigest(file) != release.sha) throw IOException("安装包 SHA-256 校验失败")
        val next = pm.getPackageArchiveInfo(file.path, signingFlags()) ?: throw IOException("安装包无效")
        val current = pm.getPackageInfo(PACKAGE, signingFlags())
        if (next.packageName != PACKAGE || version(next) != release.code || next.versionName != release.name ||
            version(next) <= version(current) || signer(next) != pin || signer(current) != pin) {
            throw IOException("安装包包名、版本或证书校验失败")
        }
    }

    internal fun readRelease(pin: String): Release {
        return parseRelease(pin, withDownload(CHANNEL) { stream ->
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
    }

    internal fun parseRelease(pin: String, body: String): Release {
        val data = JSONObject(body)
        val release = Release(data.getString("versionName"), data.getLong("versionCode"),
            data.getString("apkUrl"), data.getLong("sizeBytes"), data.getString("sha256"), data.optString("releaseNotes", "").trim().take(1200))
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
        val progress = NexaUpdateDialog(activity, "更新 ${release.name}", "正在检查已下载的安装包…",
            negative = "暂停并保留", onNegative = { cancelled.set(true) }, progressMode = 2)
        progress.setOnCancelListener { cancelled.set(true) }
        progress.show()
        thread(name = "NexaStableDownload") {
            val installer = pm.packageInstaller
            var partial: File? = null
            var sessionId: Int? = null
            var committed = false
            try {
                // Only our own package's sessions are abandoned, after an explicit install/retry tap.
                installer.mySessions.filter { it.appPackageName == PACKAGE }.forEach { old ->
                    runCatching { installer.abandonSession(old.sessionId) }
                }
                if (installer.mySessions.any { it.appPackageName == PACKAGE }) throw IOException("系统仍在结束上次安装，请再次重试")
                val file = cachedApk(activity, release.code)
                cleanOldApks(activity, version(pm.getPackageInfo(PACKAGE, signingFlags())), release.code, release.sha)
                val reusable = file.isFile && runCatching { verifyApk(pm, file, release, pin) }.isSuccess
                if (!reusable) {
                    if (file.exists() && !file.delete()) throw IOException("无法清理无效安装包")
                    val parts = rangeDir(activity, release)
                    var shown = -1
                    var shownStage = ""
                    val engine = RangeApkDownload(parts, release.size, release.sha,
                        RangeApkDownload.Connector { first, last, range ->
                            openDownload(release.url, if (range) "bytes=$first-$last" else null) {
                                cancelled.get() || activity.isDestroyed || activity.isFinishing
                            }
                        },
                        RangeApkDownload.Observer { snapshot ->
                            val received = snapshot.received.coerceIn(0L, release.size)
                            val tenths = (received * 1000 / release.size).toInt()
                            val stage = snapshot.stage
                            if (tenths != shown || stage != shownStage) {
                                shown = tenths
                                shownStage = stage
                                val label = "${tenths / 10}.${tenths % 10}%"
                                val message = when {
                                    stage.startsWith("正在合并") -> "正在合并并校验安装包…"
                                    stage.startsWith("检测") -> "正在建立下载连接…"
                                    else -> "正在下载 $label"
                                }
                                activity.runOnUiThread {
                                    if (progress.isShowing && !cancelled.get() && !activity.isDestroyed && !activity.isFinishing) {
                                        progress.setMessage(message)
                                        progress.setDownloadProgress(tenths)
                                    }
                                }
                            }
                        },
                        java.util.function.BooleanSupplier {
                            cancelled.get() || activity.isDestroyed || activity.isFinishing
                        })
                    val temp = engine.fetch()
                    partial = temp
                    if (cancelled.get() || activity.isDestroyed || activity.isFinishing) throw IOException("已暂停，已下载分段保留")
                    // The final filename is published only after size/hash/package/version/signer verification.
                    try {
                        verifyApk(pm, temp, release, pin)
                    } catch (error: Exception) {
                        RangeApkDownload.clear(parts)
                        throw error
                    }
                    if (!temp.renameTo(file)) throw IOException("无法保存已验证的安装包")
                    partial = null
                    RangeApkDownload.clear(parts)
                }
                activity.runOnUiThread { if (progress.isShowing) { progress.setMessage(if (reusable) "已复用安装包 · 正在准备安装…" else "安装包验证通过 · 正在准备安装…"); progress.setDownloadProgress(1000) } }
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
                    // Keep the verified private APK until the installed version catches up.
                    // Android retains its own staged copy; cancel/retry reuses our verified source.
                    val callback = Intent(activity, NexaStableInstallReceiver::class.java).setAction(RESULT)
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                    session.commit(PendingIntent.getBroadcast(activity, id, callback, flags).intentSender)
                    committed = true
                }
                finish(activity, progress) { toast(activity, "请在 Android 安装界面确认覆盖更新") }
            } catch (error: Exception) {
                finish(activity, progress) {
                    if (!cancelled.get()) NexaUpdateDialog(activity, "下载或安装未完成", RangeApkDownload.describe(error),
                        negative = "取消", positive = "重试", onPositive = { download(activity, release, pin) }).show()
                }
            } finally {
                if (!committed) sessionId?.let { runCatching { installer.abandonSession(it) } }
                partial?.delete()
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

    // Same explicit HTTPS redirect allowlist for the manifest and all four byte ranges.
    // Keep Range and identity encoding on every hop; do not forward credentials.
    private fun openDownload(address: String, range: String?, cancelled: () -> Boolean = { false }): HttpURLConnection {
        var url = URL(address)
        repeat(6) {
            if (cancelled()) throw IOException("已暂停，已下载分段保留")
            if (url.protocol != "https" || url.userInfo != null || url.port !in listOf(-1, 443) ||
                url.host !in setOf("github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com")) {
                throw IOException("更新地址不受信任")
            }
            val connection = url.openConnection() as HttpURLConnection
            var handedOff = false
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 15000
                connection.readTimeout = 20000
                connection.useCaches = false
                connection.setRequestProperty("User-Agent", "Nexa-Stable-Updater")
                connection.setRequestProperty("Accept-Encoding", "identity")
                if (range != null) connection.setRequestProperty("Range", range)
                when (val status = connection.responseCode) {
                    200, 206 -> {
                        if (cancelled()) throw IOException("已暂停，已下载分段保留")
                        handedOff = true
                        return connection
                    }
                    301, 302, 303, 307, 308 -> url = URL(url, connection.getHeaderField("Location") ?: throw IOException("更新重定向无效"))
                    404 -> throw IOException("Stable 更新渠道暂无可用发布")
                    else -> throw IOException("GitHub HTTP $status")
                }
            } finally { if (!handedOff) connection.disconnect() }
        }
        throw IOException("更新重定向次数过多")
    }

    private fun <T> withDownload(address: String, read: (java.io.InputStream) -> T): T {
        val connection = openDownload(address, null)
        try {
            if (connection.responseCode != 200) throw IOException("更新清单 HTTP ${connection.responseCode}")
            return connection.inputStream.use(read)
        } finally { connection.disconnect() }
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
    progressMode: Int = 0,
    scrollMessage: Boolean = false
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
        if (scrollMessage) {
            val scroll = object : android.widget.ScrollView(activity) {
                override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
                    super.onMeasure(widthMeasureSpec, android.view.View.MeasureSpec.makeMeasureSpec(dp(240), android.view.View.MeasureSpec.AT_MOST))
                }
            }
            scroll.addView(body, android.widget.FrameLayout.LayoutParams(-1, -2))
            panel.addView(scroll, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(12) })
        } else panel.addView(body, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(12) })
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
    fun belongsTo(owner: MainActivity) = activity === owner
    fun setMessage(value: String) { body.text = value }
    fun setDownloadProgress(value: Int) { bar?.setProgress(value.coerceIn(0, 1000), true) }
}

class NexaStableInstallReceiver : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != NexaStableUpdater.RESULT || context.packageName != NexaStableUpdater.PACKAGE) return
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            val id = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)
            if (id < 0 || context.packageManager.packageInstaller.getSessionInfo(id)?.appPackageName != NexaStableUpdater.PACKAGE) return
            val confirmation = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
            if (confirmation != null && runCatching {
                    context.startActivity(confirmation.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }.isSuccess) return
            if (id >= 0) runCatching { context.packageManager.packageInstaller.abandonSession(id) }
        }
        if (status != PackageInstaller.STATUS_SUCCESS) {
            Toast.makeText(context, "Stable 安装未完成，原版仍可打开；再次检查更新可继续安装", Toast.LENGTH_LONG).show()
        }
    }
}
