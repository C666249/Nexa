package com.nexa.app

import android.Manifest
import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.ClipData
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.provider.OpenableColumns
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import android.view.HapticFeedbackConstants
import android.view.inputmethod.InputMethodManager
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsAnimationCompat
import com.nexa.app.manager.FloatWindowManager
import com.nexa.app.receiver.MidnightReceiver
import com.nexa.app.reminder.DailyTaskStore
import com.nexa.app.reminder.ReminderDiagnostics
import com.nexa.app.reminder.ReminderNotifier
import com.nexa.app.reminder.ReminderScheduler
import com.nexa.app.reminder.TodoReminderRecord
import com.nexa.app.reminder.ReminderStore
import com.nexa.app.service.FloatWindowService
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.util.UUID

class MainActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_FOCUS_TODO_ID = "focus_todo_id"
        const val EXTRA_FOCUS_DAILY_TASK_ID = "focus_daily_task_id"
        private const val REQ_NOTIFICATIONS = 901
    }

    private lateinit var webView: WebView
    private lateinit var agentRich: AgentRichOverlay
    private var agentRichImeMoving = false
    private val agentArtifacts by lazy { AgentArtifactStore(this) }
    private val agentInputs by lazy { AgentInputStore(this) }
    private val agentVersions by lazy { AgentHistoryStore(this, "nexa_agent_versions_v1.json") }
    private val agentHistory by lazy { AgentHistoryStore(this) }
    private val agentMemory by lazy { AgentMemoryStore(this) }
    private var agentPickId: String? = null
    private fun deliverAgentPick(id:String,result:JSONObject) = runOnUiThread {
        if(!isDestroyed&&pageReady)webView.evaluateJavascript("window.__nexaAgentPicked && window.__nexaAgentPicked("+JSONObject.quote(id)+","+result.toString()+");",null)
    }
    // Same visual-media contract as Note, but independent request ownership.
    private val agentPhotoPicker = registerForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(3)) { uris ->
        handlePickedAgentInputs(uris)
    }
    private val agentInputPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        handlePickedAgentInputs(uris)
    }
    private fun handlePickedAgentInputs(uris: List<Uri>) {
        val id=agentPickId;agentPickId=null
        if(id!=null)Thread {
            val rows=JSONArray()
            for(uri in uris.take(3))try{rows.put(agentInputs.read(uri))}catch(e:Exception){rows.put(JSONObject().put("ok",false).put("error",e.message?.take(160)?:"附件读取失败"))}
            deliverAgentPick(id,JSONObject().put("rows",rows).put("limited",uris.size>3))
        }.start()
    }
    private val agentFileJobs=java.util.concurrent.atomic.AtomicInteger(0)
    private var pendingAgentExport: File? = null
    private val agentSavePicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val file=pendingAgentExport;pendingAgentExport=null
        val uri=result.data?.data
        if(result.resultCode!=android.app.Activity.RESULT_OK||file==null||uri==null)return@registerForActivityResult
        Thread {
            val message=try{contentResolver.openOutputStream(uri,"w")?.use{out->file.inputStream().use{it.copyTo(out)}}?:error("无法写入");"文件已保存"}catch(_:Exception){"保存失败，请重试"}
            runOnUiThread{if(!isDestroyed)Toast.makeText(this,message,Toast.LENGTH_SHORT).show()}
        }.start()
    }
    private val backupStore by lazy { NexaBackupStore(this) }
    private var backupWebSnapshot = ""
    @Volatile private var backupBusy = false
    private val backupExportPicker = registerForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri ->
        if (uri == null) { finishBackup("已取消备份") }
        else if (backupWebSnapshot.isEmpty()) { finishBackup("应用已重新启动，请重新导出备份") }
        else runBackupWork { backupStore.export(uri, backupWebSnapshot); "完整备份已保存（包含私密数据，请妥善保管）" }
    }
    private val backupImportPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) { finishBackup("已取消恢复") }
        else if (backupWebSnapshot.isEmpty()) { finishBackup("应用已重新启动，请重新选择备份") }
        else Thread {
            try {
                backupStore.prepare(uri, backupWebSnapshot)
                // Keep the transaction locked until the early restore script commits/rolls back.
                runOnUiThread { if (!isDestroyed) webView.reload() }
            } catch (e: Exception) { finishBackup("未完成：${e.message}。原数据未删除。") }
        }.start()
    }
    private fun finishBackup(message: String) {
        runOnUiThread {
            backupBusy = false
            backupWebSnapshot = ""
            webView.evaluateJavascript("window.__nexaBackupFinished && window.__nexaBackupFinished(${JSONObject.quote(message)});", null)
            Toast.makeText(this, message, Toast.LENGTH_LONG).show()
        }
    }
    private fun runBackupWork(block: () -> String) {
        Thread {
            try { finishBackup(block()) } catch (e: Exception) { finishBackup("未完成：${e.message}。原数据未删除。") }
        }.start()
    }
    private var pageReady = false
    @Volatile private var agentWakeEnabled = false
    private val agentWake = AgentTwoFingerWake()
    private var agentWakeConsumed = false

    override fun dispatchTouchEvent(event: android.view.MotionEvent): Boolean {
        val action = event.actionMasked
        if (action == android.view.MotionEvent.ACTION_DOWN) {
            agentWake.reset()
            agentWakeConsumed = false
        }
        if (agentWakeConsumed) {
            if (action == android.view.MotionEvent.ACTION_CANCEL ||
                (action == android.view.MotionEvent.ACTION_POINTER_DOWN && event.pointerCount > 2)) agentWake.invalidate()
            if (action == android.view.MotionEvent.ACTION_UP || action == android.view.MotionEvent.ACTION_CANCEL) {
                val invoke = action == android.view.MotionEvent.ACTION_UP && agentWake.canCommit && agentWakeEnabled
                agentWake.reset()
                agentWakeConsumed = false
                if (invoke && pageReady && !isDestroyed) {
                    webView.evaluateJavascript("window.__nexaWakeFromNative && window.__nexaWakeFromNative()") { result ->
                        if (result == "true" && !isDestroyed) webView.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
                    }
                }
            }
            return true
        }
        if (!pageReady || !agentWakeEnabled || !::webView.isInitialized ||
            ViewCompat.getRootWindowInsets(webView)?.isVisible(WindowInsetsCompat.Type.ime()) == true) {
            agentWake.reset()
            return super.dispatchTouchEvent(event)
        }
        if (agentWake.observe(event, resources.displayMetrics.density)) {
            val cancel = android.view.MotionEvent.obtain(event)
            cancel.action = android.view.MotionEvent.ACTION_CANCEL
            try { super.dispatchTouchEvent(cancel) } finally { cancel.recycle() }
            agentWakeConsumed = true
            return true
        }
        return super.dispatchTouchEvent(event)
    }
    private var backDispatchInFlight = false
    private var pendingFocusTodoId: Long = -1L
    private var pendingFocusDailyTaskId: Long = -1L
    private var pendingFocusTodoRetries = 0
    private var pendingFocusDailyRetries = 0
    private var pendingNoteImageNoteId: Long = -1L
    private var pendingNoteFileNoteId: Long = -1L
    private var pendingExternalNotePayload: Pair<Long, String>? = null
    private var externalImportLaunched = false
    private var externalImportWentBackground = false
    private var externalImportShareHandled = false

    private val noteImagePicker = registerForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(20)
    ) { uris ->
        handlePickedNoteImages(uris)
    }

    private val noteFilePicker = registerForActivityResult(
        ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        handlePickedNoteFiles(uris)
    }

    private var permissionFlowActive = false
    private var notificationAttempted = false
    private var overlayAttempted = false
    private var exactAlarmAttempted = false

    private val nativeMutationReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == FloatWindowService.ACTION_NATIVE_TODO_MUTATED) {
                pullNativeMutationsIntoWeb()
            }
        }
    }

    // An effective foreground visit is an onStart/onStop interval, not every onResume or WebView reload.
    private val updateHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private var updateVisit = 0
    private var updateVisitActive = false
    private var updateVisitConsumed = false
    private var updateResumed = false
    private val startUpdateCheck = Runnable {
        if (updateVisitActive && !updateVisitConsumed && pageReady && updateResumed && hasWindowFocus()) {
            updateVisitConsumed = true
            if (!permissionFlowActive && !externalImportLaunched) NexaStableUpdater.checkAutomatically(this, updateVisit)
        }
    }

    internal fun isUpdateVisit(visit: Int) = updateVisitActive && updateVisit == visit && !isFinishing && !isDestroyed
    internal fun consumeUpdateVisit() {
        updateVisitConsumed = true
        updateHandler.removeCallbacks(startUpdateCheck)
    }

    private fun scheduleUpdateVisit() {
        if (!updateVisitActive || updateVisitConsumed || !pageReady || !updateResumed || !hasWindowFocus()) return
        updateHandler.removeCallbacks(startUpdateCheck)
        updateHandler.postDelayed(startUpdateCheck, 900)
    }

    // Network I/O is already finished. Wait for a usable surface without running another check.
    internal fun whenUpdateSurfaceReady(visit: Int, stillCurrent: () -> Boolean, present: () -> Unit) {
        val deadline = android.os.SystemClock.elapsedRealtime() + 120_000
        fun attempt() {
            if (!isUpdateVisit(visit) || !stillCurrent() || android.os.SystemClock.elapsedRealtime() > deadline) return
            if (!pageReady || !updateResumed || !hasWindowFocus() || permissionFlowActive || externalImportLaunched) {
                updateHandler.postDelayed({ attempt() }, 400)
                return
            }
            webView.evaluateJavascript("""(()=>{const active=document.activeElement;return !document.hidden&&!active?.matches('input,textarea,[contenteditable=true]')&&!document.querySelector('#onboardingWelcome.active,#onboardingOverlay.active,#helpGuideOverlay.active,#contextCoach.active,#confirmOverlay.active,#aiChatModal.agent-open,#noteImagePreview.active,#noteFileActionsOverlay.active,#noteFileImportOverlay.active,.ai-ime-visible,.note-ime-visible')})()""") { ready ->
                if (!isUpdateVisit(visit) || !stillCurrent() || android.os.SystemClock.elapsedRealtime() > deadline) return@evaluateJavascript
                if (ready == "true" && updateResumed && hasWindowFocus() && !permissionFlowActive && !externalImportLaunched) present()
                else updateHandler.postDelayed({ attempt() }, 400)
            }
        }
        attempt()
    }

    override fun onStart() {
        super.onStart()
        updateVisit += 1
        updateVisitActive = true
        updateVisitConsumed = permissionFlowActive || externalImportLaunched
        scheduleUpdateVisit()
    }

    override fun onStop() {
        updateVisitActive = false
        updateHandler.removeCallbacksAndMessages(null)
        super.onStop()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) scheduleUpdateVisit()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pendingFocusTodoId = intent.getLongExtra(EXTRA_FOCUS_TODO_ID, -1L)
        if (pendingFocusTodoId > 0L) pendingFocusTodoRetries = 0
        consumeDailyFocusIntent(intent)

        webView = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                allowFileAccess = true
                domStorageEnabled = true
                loadWithOverviewMode = true
                useWideViewPort = true
                setSupportZoom(false)
                builtInZoomControls = false
            }

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val uri = request?.url ?: return true
                    if (uri.toString() == "file:///android_asset/todo.html") return false
                    // Never expose the privileged bridge to an external page inside this WebView.
                    if (request.isForMainFrame && uri.scheme in listOf("http", "https", "mailto", "tel")) {
                        try { startActivity(Intent(Intent.ACTION_VIEW, uri)) } catch (_: Exception) {}
                    }
                    return true
                }
                override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                    val uri = request?.url
                    if (uri?.scheme == "https" && uri.host == "note.local" && uri.path?.startsWith("/image/") == true) {
                        val fileName = uri.lastPathSegment?.takeIf { isSafeNoteImageName(it) } ?: return emptyImageResponse()
                        val file = File(noteImageDir(), fileName)
                        if (!file.exists() || !file.isFile) return emptyImageResponse()
                        val mime = guessImageMime(fileName)
                        return try {
                            WebResourceResponse(mime, null, FileInputStream(file))
                        } catch (_: Exception) {
                            emptyImageResponse()
                        }
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    pageReady = true
                    scheduleUpdateVisit()
                    ViewCompat.requestApplyInsets(webView)
                    pullNativeMutationsIntoWeb()
                    deliverPendingFocus()
                    deliverPendingDailyFocus()
                    consumeExternalImportQueue()
                    deliverPendingExternalNoteFiles()
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(AndroidBridge(), "AndroidBridge")
            loadUrl("file:///android_asset/todo.html")
        }

        agentRich = AgentRichOverlay(this, webView)
        val root = android.widget.FrameLayout(this)
        root.addView(webView, android.widget.FrameLayout.LayoutParams(-1, -1))
        root.addView(agentRich, android.widget.FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        installImeInsetsBridge()
        registerNativeMutationReceiver()

        try {
            ReminderScheduler.rescheduleAll(this, restoreFiredOverdue = true)
            if (ReminderScheduler.hasArmedWork(this)) FloatWindowService.ensureKeeperRunning(this)
        } catch (_: Exception) {}
        consumeExternalImportQueue()
    }

    override fun onResume() {
        super.onResume()
        updateResumed = true
        scheduleUpdateVisit()
        try {
            ReminderScheduler.rescheduleAll(this, restoreFiredOverdue = false)
            if (ReminderScheduler.hasArmedWork(this)) FloatWindowService.refreshKeeper(this)
        } catch (_: Exception) {}
        if (permissionFlowActive) {
            webView.postDelayed({ continueReminderPermissionFlow() }, 250)
        }
        pullNativeMutationsIntoWeb()
        deliverPendingFocus()
        deliverPendingDailyFocus()
        consumeExternalImportQueue()
        deliverPendingExternalNoteFiles()
        if (externalImportLaunched && externalImportWentBackground && !externalImportShareHandled) {
            webView.postDelayed({
                if (externalImportLaunched && !externalImportShareHandled) {
                    val noteId = externalImportPrefs().getLong("note_id", -1L)
                    clearExternalImportState()
                    if (noteId > 0L && pageReady) {
                        webView.evaluateJavascript(
                            "window.__onExternalNoteImportCancelled && window.__onExternalNoteImportCancelled($noteId);",
                            null
                        )
                    }
                }
            }, 650)
        }
    }

    override fun onPause() {
        updateResumed = false
        updateHandler.removeCallbacks(startUpdateCheck)
        agentWake.reset()
        agentWakeConsumed = false
        if (externalImportLaunched) externalImportWentBackground = true
        super.onPause()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val id = intent.getLongExtra(EXTRA_FOCUS_TODO_ID, -1L)
        if (id > 0L) {
            pendingFocusTodoId = id
            pendingFocusTodoRetries = 0
        }
        consumeDailyFocusIntent(intent)
        consumeExternalImportQueue()
        pullNativeMutationsIntoWeb()
        deliverPendingFocus()
        deliverPendingDailyFocus()
    }

    override fun onDestroy() {
        updateHandler.removeCallbacksAndMessages(null)
        NexaStableUpdater.dismissAutomaticOffer(this)
        try { unregisterReceiver(nativeMutationReceiver) } catch (_: Exception) {}
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (!pageReady) {
            if (webView.canGoBack()) webView.goBack() else finish()
            return
        }
        if (backDispatchInFlight) return

        backDispatchInFlight = true
        webView.evaluateJavascript(
            "(function(){return !!(window.__handleSystemBack && window.__handleSystemBack());})()"
        ) { raw ->
            backDispatchInFlight = false
            val handledByWeb = raw.trim('"') == "true"
            if (!handledByWeb) {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_NOTIFICATIONS && permissionFlowActive) {
            webView.postDelayed({ continueReminderPermissionFlow() }, 150)
        }
    }

    private fun installImeInsetsBridge() {
        ViewCompat.setOnApplyWindowInsetsListener(webView) { _, insets ->
            val imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
            val imeBottom = if (imeVisible) insets.getInsets(WindowInsetsCompat.Type.ime()).bottom else 0
            if (pageReady) {
                webView.post {
                    webView.evaluateJavascript(
                        "window.__onNativeImeInset && window.__onNativeImeInset(${imeBottom},${if (imeVisible) "true" else "false"});",
                        null
                    )
                }
            }
            insets
        }
        // Separate frame channel for Agent; retain Note/Todo final-inset delivery.
        var agentImeAnimating = false
        var agentImeBottom = 0
        fun agentFrame(phase: String, bottom: Int) {
            if (pageReady) webView.evaluateJavascript(
                "window.__onAiNativeImeAnimation && window.__onAiNativeImeAnimation('${phase}',${bottom});", null)
        }
        ViewCompat.setWindowInsetsAnimationCallback(webView, object : WindowInsetsAnimationCompat.Callback(WindowInsetsAnimationCompat.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
            override fun onPrepare(animation: WindowInsetsAnimationCompat) {
                if ((animation.typeMask and WindowInsetsCompat.Type.ime()) != 0) {
                    agentImeAnimating = true
                    agentRichImeMoving = true
                    if (::agentRich.isInitialized) agentRich.visibility = android.view.View.INVISIBLE
                    agentImeBottom = ViewCompat.getRootWindowInsets(webView)?.getInsets(WindowInsetsCompat.Type.ime())?.bottom ?: 0
                    agentFrame("start", agentImeBottom)
                }
            }
            override fun onProgress(insets: WindowInsetsCompat, runningAnimations: MutableList<WindowInsetsAnimationCompat>): WindowInsetsCompat {
                if (agentImeAnimating) {
                    agentImeBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
                    agentFrame("progress", agentImeBottom)
                }
                return insets
            }
            override fun onEnd(animation: WindowInsetsAnimationCompat) {
                if ((animation.typeMask and WindowInsetsCompat.Type.ime()) != 0) {
                    agentImeAnimating = false
                    agentRichImeMoving = false
                    if (::agentRich.isInitialized) agentRich.clear()
                    agentImeBottom = ViewCompat.getRootWindowInsets(webView)?.getInsets(WindowInsetsCompat.Type.ime())?.bottom ?: agentImeBottom
                    agentFrame("end", agentImeBottom)
                }
            }
        })
        ViewCompat.requestApplyInsets(webView)
    }

    private fun hideSoftKeyboard() {
        try {
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.hideSoftInputFromWindow(webView.windowToken, 0)
        } catch (_: Exception) {}
    }

    private fun registerNativeMutationReceiver() {
        val filter = IntentFilter(FloatWindowService.ACTION_NATIVE_TODO_MUTATED)
        ContextCompat.registerReceiver(this, nativeMutationReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    }

    private fun beginReminderPermissionFlow() {
        if (permissionFlowActive) return
        permissionFlowActive = true
        notificationAttempted = false
        overlayAttempted = false
        exactAlarmAttempted = false
        continueReminderPermissionFlow()
    }

    private fun continueReminderPermissionFlow() {
        if (!permissionFlowActive || isFinishing) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
            !notificationAttempted
        ) {
            notificationAttempted = true
            ActivityCompat.requestPermissions(
                this,
                arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                REQ_NOTIFICATIONS
            )
            return
        }

        if (!Settings.canDrawOverlays(this) && !overlayAttempted) {
            overlayAttempted = true
            try {
                startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                )
                return
            } catch (_: Exception) {}
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            !ReminderScheduler.canScheduleExact(this) &&
            !exactAlarmAttempted
        ) {
            exactAlarmAttempted = true
            try {
                startActivity(
                    Intent(
                        Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:$packageName")
                    )
                )
                return
            } catch (_: Exception) {}
        }

        permissionFlowActive = false
        try { ReminderScheduler.rescheduleAll(this, restoreFiredOverdue = true) } catch (_: Exception) {}
        notifyWebPermissionState()
    }

    private fun reminderPermissionState(): String {
        val parts = mutableListOf<String>()
        if (!Settings.canDrawOverlays(this)) parts += "overlay"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !ReminderScheduler.canScheduleExact(this)) {
            parts += "exact_alarm"
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            parts += "notification"
        }
        return if (parts.isEmpty()) "ok" else parts.joinToString(",")
    }

    private fun notifyWebPermissionState() {
        if (!pageReady) return
        val state = reminderPermissionState().replace("'", "\\'")
        webView.post {
            webView.evaluateJavascript(
                "window.__onNativeReminderPermissionState && window.__onNativeReminderPermissionState('$state');",
                null
            )
        }
    }

    private fun pullNativeMutationsIntoWeb() {
        if (backupBusy) return
        if (!pageReady) return
        webView.post {
            webView.evaluateJavascript(
                "window.__pullNativeTodoMutations && window.__pullNativeTodoMutations(); window.__pullNativeDailyTaskMutations && window.__pullNativeDailyTaskMutations();",
                null
            )
        }
    }

    private fun deliverPendingFocus() {
        if (!pageReady || pendingFocusTodoId <= 0L) return
        val id = pendingFocusTodoId
        webView.post {
            webView.evaluateJavascript(
                "(function(){try{return !!(window.__focusTodoFromNative && window.__focusTodoFromNative($id));}catch(e){return false;}})();"
            ) { raw ->
                val accepted = raw.trim('"') == "true"
                if (accepted && pendingFocusTodoId == id) {
                    pendingFocusTodoId = -1L
                    pendingFocusTodoRetries = 0
                } else if (pendingFocusTodoId == id && pendingFocusTodoRetries < 8) {
                    pendingFocusTodoRetries += 1
                    webView.postDelayed({ deliverPendingFocus() }, 140L)
                }
            }
        }
    }

    private fun consumeDailyFocusIntent(intent: Intent) {
        val id = intent.getLongExtra(EXTRA_FOCUS_DAILY_TASK_ID, -1L)
        if (id <= 0L) return
        pendingFocusDailyTaskId = id
        pendingFocusDailyRetries = 0
        // AlarmClockInfo's "show alarm" intent is only an informational shortcut. It must not
        // count as ignoring today's Daily item before the reminder has actually fired.
        if (intent.action == "com.nexa.app.action.OPEN_REMINDER_INFO") return
        try {
            DailyTaskStore.markDismissed(this, id)
            ReminderNotifier.cancelDailyTask(this, id)
            DailyTaskStore.get(this, id)?.let { ReminderScheduler.scheduleDailyTask(this, it) }
        } catch (_: Exception) {}
    }

    private fun deliverPendingDailyFocus() {
        if (!pageReady || pendingFocusDailyTaskId <= 0L) return
        val id = pendingFocusDailyTaskId
        webView.post {
            webView.evaluateJavascript(
                "(function(){try{return !!(window.__focusDailyFromNative && window.__focusDailyFromNative($id));}catch(e){return false;}})();"
            ) { raw ->
                val accepted = raw.trim('"') == "true"
                if (accepted && pendingFocusDailyTaskId == id) {
                    pendingFocusDailyTaskId = -1L
                    pendingFocusDailyRetries = 0
                } else if (pendingFocusDailyTaskId == id && pendingFocusDailyRetries < 8) {
                    pendingFocusDailyRetries += 1
                    webView.postDelayed({ deliverPendingDailyFocus() }, 140L)
                }
            }
        }
    }

    private fun noteImageDir(): File = File(filesDir, "note_images").apply { mkdirs() }

    private fun isSafeNoteImageName(name: String): Boolean =
        name.matches(Regex("[A-Za-z0-9._-]{1,180}")) && !name.contains("..")

    private fun getNoteImage(fileName: String): File? {
        if (!isSafeNoteImageName(fileName)) return null
        val file = File(noteImageDir(), fileName)
        return file.takeIf { it.exists() && it.isFile }
    }

    private fun guessImageMime(fileName: String): String {
        val ext = fileName.substringAfterLast('.', "").lowercase()
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "image/*"
    }

    private fun emptyImageResponse(): WebResourceResponse =
        WebResourceResponse("image/png", null, java.io.ByteArrayInputStream(ByteArray(0)))

    private fun copyPickedImage(noteId: Long, source: Uri, index: Int): JSONObject? {
        return try {
            val resolver = contentResolver
            val mime = resolver.getType(source) ?: "image/jpeg"
            val extension = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime)
                ?.lowercase()
                ?.takeIf { it.matches(Regex("[a-z0-9]{2,8}")) }
                ?: "jpg"
            val fileName = "note_${noteId}_${System.currentTimeMillis()}_${index}_${UUID.randomUUID().toString().take(8)}.$extension"
            val destination = File(noteImageDir(), fileName)
            resolver.openInputStream(source)?.use { input ->
                destination.outputStream().buffered().use { output -> input.copyTo(output) }
            } ?: return null
            if (destination.length() <= 0L) {
                destination.delete()
                return null
            }
            JSONObject()
                .put("name", fileName)
                .put("url", "https://note.local/image/$fileName")
        } catch (_: Exception) {
            null
        }
    }

    private fun handlePickedNoteImages(uris: List<Uri>) {
        val noteId = pendingNoteImageNoteId
        pendingNoteImageNoteId = -1L
        // Copying several screenshots can be expensive; keep it off the UI thread.
        Thread {
            val payload = JSONArray()
            if (noteId > 0L) {
                uris.take(20).forEachIndexed { index, uri ->
                    copyPickedImage(noteId, uri, index)?.let { payload.put(it) }
                }
            }
            if (!pageReady) return@Thread
            val json = payload.toString()
            webView.post {
                webView.evaluateJavascript(
                    "window.__onNoteImagesPicked && window.__onNoteImagesPicked($json);",
                    null
                )
            }
        }.start()
    }

    private fun noteFileDir(): File = File(filesDir, "note_files").apply { mkdirs() }

    private fun isSafeNoteFileName(name: String): Boolean =
        name.matches(Regex("[A-Za-z0-9._-]{1,180}")) && !name.contains("..")

    private fun queryDocumentMeta(uri: Uri): Pair<String, Long> {
        var displayName = "附件"
        var size = -1L
        try {
            contentResolver.query(
                uri,
                arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE),
                null, null, null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
                    if (nameIndex >= 0) displayName = cursor.getString(nameIndex)?.takeIf { it.isNotBlank() } ?: displayName
                    if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) size = cursor.getLong(sizeIndex)
                }
            }
        } catch (_: Exception) {}
        return displayName to size
    }

    private fun safeDocumentExtension(displayName: String, mime: String): String {
        val fromName = displayName.substringAfterLast('.', "")
            .lowercase()
            .takeIf { it.matches(Regex("[a-z0-9]{1,10}")) }
        if (fromName != null) return fromName
        return MimeTypeMap.getSingleton().getExtensionFromMimeType(mime)
            ?.lowercase()
            ?.takeIf { it.matches(Regex("[a-z0-9]{1,10}")) }
            ?: "bin"
    }

    private fun guessNoteFileMime(fileName: String): String {
        val ext = fileName.substringAfterLast('.', "").lowercase()
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: when (ext) {
            "md", "markdown" -> "text/markdown"
            "json" -> "application/json"
            "csv" -> "text/csv"
            "log" -> "text/plain"
            else -> "application/octet-stream"
        }
    }

    private fun copyPickedNoteFile(noteId: Long, source: Uri, index: Int): JSONObject? {
        return try {
            val resolver = contentResolver
            val rawMime = resolver.getType(source) ?: "application/octet-stream"
            val (displayName, reportedSize) = queryDocumentMeta(source)
            val mime = if (rawMime == "application/octet-stream") guessNoteFileMime(displayName) else rawMime
            val extension = safeDocumentExtension(displayName, mime)
            val fileName = "note_file_${noteId}_${System.currentTimeMillis()}_${index}_${UUID.randomUUID().toString().take(8)}.$extension"
            val destination = File(noteFileDir(), fileName)
            resolver.openInputStream(source)?.use { input ->
                destination.outputStream().buffered().use { output -> input.copyTo(output) }
            } ?: return null
            if (destination.length() <= 0L) {
                destination.delete()
                return null
            }
            JSONObject()
                .put("name", fileName)
                .put("displayName", displayName)
                .put("mime", mime)
                .put("size", if (reportedSize > 0L) reportedSize else destination.length())
        } catch (_: Exception) {
            null
        }
    }

    private fun handlePickedNoteFiles(uris: List<Uri>) {
        val noteId = pendingNoteFileNoteId
        pendingNoteFileNoteId = -1L
        Thread {
            val payload = JSONArray()
            if (noteId > 0L) {
                uris.take(30).forEachIndexed { index, uri ->
                    copyPickedNoteFile(noteId, uri, index)?.let { payload.put(it) }
                }
            }
            if (!pageReady) return@Thread
            val json = payload.toString()
            webView.post {
                webView.evaluateJavascript(
                    "window.__onNoteFilesPicked && window.__onNoteFilesPicked($json);",
                    null
                )
            }
        }.start()
    }

    private fun getNoteFile(fileName: String): File? {
        if (!isSafeNoteFileName(fileName)) return null
        val file = File(noteFileDir(), fileName)
        return file.takeIf { it.exists() && it.isFile }
    }

    private fun getShareableFileUri(file: File): Uri =
        FileProvider.getUriForFile(this, "$packageName.fileprovider", file)

    private fun buildNoteImageShareIntent(file: File): Intent {
        val uri = getShareableFileUri(file)
        return Intent(Intent.ACTION_SEND).apply {
            type = guessImageMime(file.name)
            putExtra(Intent.EXTRA_STREAM, uri)
            clipData = ClipData.newRawUri("note_image", uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    private fun buildNoteFileShareIntent(file: File): Intent {
        val uri = getShareableFileUri(file)
        return Intent(Intent.ACTION_SEND).apply {
            type = guessNoteFileMime(file.name)
            putExtra(Intent.EXTRA_STREAM, uri)
            clipData = ClipData.newRawUri("note_attachment", uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    private fun resolvePreferredSharePackage(intent: Intent, target: String): String? {
        val directPackage = when (target) {
            "wechat" -> "com.tencent.mm"
            "qq" -> "com.tencent.mobileqq"
            else -> null
        }
        if (directPackage != null) {
            val probe = Intent(intent).setPackage(directPackage)
            if (probe.resolveActivity(packageManager) != null) return directPackage
        }
        val candidates = try { packageManager.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY) } catch (_: Exception) { emptyList() }
        return candidates.firstOrNull { info ->
            val label = try { info.loadLabel(packageManager).toString() } catch (_: Exception) { "" }
            when (target) {
                "wechat" -> label.contains("微信", ignoreCase = true) || label.contains("WeChat", ignoreCase = true)
                "qq" -> label.equals("QQ", ignoreCase = true) || label.contains("QQ", ignoreCase = true)
                else -> false
            }
        }?.activityInfo?.packageName
    }

    private fun launchNoteShare(baseIntent: Intent, target: String, chooserTitle: String): String {
        return try {
            if (target == "more") {
                runOnUiThread {
                    try { startActivity(Intent.createChooser(baseIntent, chooserTitle)) } catch (_: Exception) {}
                }
                "ok"
            } else {
                val preferredPackage = resolvePreferredSharePackage(baseIntent, target) ?: return "unavailable"
                val directIntent = Intent(baseIntent).setPackage(preferredPackage)
                runOnUiThread {
                    try { startActivity(directIntent) } catch (_: Exception) {}
                }
                "ok"
            }
        } catch (_: Exception) {
            "failed"
        }
    }

    private fun externalImportPrefs() = getSharedPreferences("note_external_import", Context.MODE_PRIVATE)
    private fun externalImportQueuePrefs() = getSharedPreferences("note_external_import_queue", Context.MODE_PRIVATE)

    private fun consumeExternalImportQueue() {
        if (backupBusy) return
        val prefs = externalImportQueuePrefs()
        val payload = prefs.getString("payload", null) ?: return
        val noteId = prefs.getLong("note_id", -1L)
        prefs.edit().clear().apply()
        externalImportShareHandled = true
        externalImportLaunched = false
        externalImportWentBackground = false
        externalImportPrefs().edit().clear().apply()
        pendingExternalNotePayload = noteId to payload
        deliverPendingExternalNoteFiles()
    }

    private fun clearExternalImportState() {
        externalImportLaunched = false
        externalImportWentBackground = false
        externalImportShareHandled = false
        externalImportPrefs().edit().clear().apply()
    }

    private fun pendingExternalNoteId(): Long = externalImportPrefs().getLong("note_id", -1L)

    @Suppress("DEPRECATION")
    private fun extractIncomingNoteUris(intent: Intent): List<Uri> {
        val result = linkedSetOf<Uri>()
        when (intent.action) {
            Intent.ACTION_SEND -> {
                intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)?.let { result += it }
                intent.data?.let { result += it }
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)?.forEach { result += it }
            }
            Intent.ACTION_VIEW -> intent.data?.let { result += it }
        }
        intent.clipData?.let { clip ->
            for (i in 0 until clip.itemCount) clip.getItemAt(i).uri?.let { result += it }
        }
        return result.filter { it.scheme == "content" || it.scheme == "file" }
    }

    private fun handleIncomingNoteShareIntent(intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_SEND && action != Intent.ACTION_SEND_MULTIPLE && action != Intent.ACTION_VIEW) return
        val uris = extractIncomingNoteUris(intent)
        if (uris.isEmpty()) return
        val noteId = pendingExternalNoteId().takeIf { it > 0L } ?: return
        externalImportShareHandled = true
        externalImportLaunched = false
        externalImportWentBackground = false
        externalImportPrefs().edit().clear().apply()
        Thread {
            val payload = JSONArray()
            uris.take(30).forEachIndexed { index, uri ->
                copyPickedNoteFile(noteId, uri, index)?.let { payload.put(it) }
            }
            val json = payload.toString()
            pendingExternalNotePayload = noteId to json
            deliverPendingExternalNoteFiles()
        }.start()
    }

    private fun deliverPendingExternalNoteFiles() {
        if (!pageReady) return
        val pending = pendingExternalNotePayload ?: return
        pendingExternalNotePayload = null
        val noteId = pending.first
        val json = pending.second
        webView.post {
            webView.evaluateJavascript(
                "window.__onExternalNoteFilesPicked && window.__onExternalNoteFilesPicked($noteId,$json);",
                null
            )
        }
    }

    private fun launchExternalImportTarget(noteId: Long, target: String): String {
        val packageId = when (target) {
            "wechat" -> "com.tencent.mm"
            "qq" -> "com.tencent.mobileqq"
            else -> return "invalid"
        }
        val launch = packageManager.getLaunchIntentForPackage(packageId) ?: return "unavailable"
        externalImportPrefs().edit()
            .putLong("note_id", noteId)
            .putString("target", target)
            .putLong("started_at", System.currentTimeMillis())
            .apply()
        externalImportLaunched = true
        externalImportWentBackground = false
        externalImportShareHandled = false
        runOnUiThread {
            try {
                Toast.makeText(
                    this,
                    if (target == "wechat") "选好微信文件后，分享给「添加到 Nexa」" else "选好 QQ 文件后，分享给「添加到 Nexa」",
                    Toast.LENGTH_LONG
                ).show()
                startActivity(launch)
            } catch (_: Exception) {
                clearExternalImportState()
            }
        }
        return "ok"
    }

    private fun cloneStoredNoteFile(sourceName: String, noteId: Long, displayName: String, mime: String): JSONObject? {
        val source = getNoteFile(sourceName) ?: return null
        return try {
            val extension = safeDocumentExtension(displayName, mime)
            val newName = "note_file_${noteId}_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(8)}.$extension"
            val destination = File(noteFileDir(), newName)
            source.inputStream().buffered().use { input ->
                destination.outputStream().buffered().use { output -> input.copyTo(output) }
            }
            if (destination.length() <= 0L) { destination.delete(); return null }
            JSONObject()
                .put("name", newName)
                .put("displayName", displayName.ifBlank { sourceName })
                .put("mime", mime.ifBlank { guessNoteFileMime(displayName) })
                .put("size", destination.length())
        } catch (_: Exception) { null }
    }

    private fun openNoteFileWithExternalApp(file: File, displayName: String, mime: String): String {
        return try {
            val uri = getShareableFileUri(file)
            val resolvedMime = mime.takeUnless { it.isBlank() || it == "application/octet-stream" }
                ?: guessNoteFileMime(displayName.ifBlank { file.name })
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, resolvedMime)
                clipData = ClipData.newRawUri(displayName.ifBlank { "note_attachment" }, uri)
                putExtra(Intent.EXTRA_TITLE, displayName)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            if (intent.resolveActivity(packageManager) == null) return "unavailable"
            runOnUiThread {
                try { startActivity(Intent.createChooser(intent, "使用其他应用打开")) } catch (_: Exception) {}
            }
            "ok"
        } catch (_: Exception) { "failed" }
    }

    private fun launcherIconKey(): String =
    getSharedPreferences("nexa_launcher", Context.MODE_PRIVATE).getString("icon", "star") ?: "star"

private fun setLauncherIcon(keyRaw: String): String {
    val key = when (keyRaw) { "star", "n", "warm" -> keyRaw else -> return "invalid" }
    val base = MainActivity::class.java.packageName
    val aliases = linkedMapOf(
        "star" to "$base.LauncherStar",
        "n" to "$base.LauncherN",
        "warm" to "$base.LauncherWarm"
    )
    return try {
        val target = android.content.ComponentName(this, aliases.getValue(key))
        packageManager.setComponentEnabledSetting(
            target,
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
            PackageManager.DONT_KILL_APP
        )
        aliases.filterKeys { it != key }.values.forEach { className ->
            packageManager.setComponentEnabledSetting(
                android.content.ComponentName(this, className),
                PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP
            )
        }
        getSharedPreferences("nexa_launcher", Context.MODE_PRIVATE).edit().putString("icon", key).apply()
        key
    } catch (_: Exception) { "failed" }
}

    inner class AndroidBridge {
        @JavascriptInterface fun setAgentWakeEnabled(enabled:Boolean) { agentWakeEnabled = enabled }
        @JavascriptInterface fun loadAgentVersions(): String = agentVersions.load()
        @JavascriptInterface fun saveAgentVersions(raw: String): Boolean =
            raw.length <= 1_500_000 && agentVersions.save(raw)
        @JavascriptInterface fun verifyAgentReminder(idRaw: String, timeRaw: String): Boolean {
            val id = idRaw.toLongOrNull() ?: return false
            val time = timeRaw.toLongOrNull() ?: return false
            val record = ReminderStore.get(this@MainActivity, id) ?: return false
            return record.reminderAt == time && !record.fired
        }
        @JavascriptInterface fun getAgentVisibleReminderIds(): String = org.json.JSONArray(FloatWindowManager.agentVisibleTodoIds()).toString()
        @JavascriptInterface fun saveAgentImage(session:String,id:String,value:String):Boolean = agentInputs.saveImage(session,id,value)
        @JavascriptInterface fun loadAgentImage(session:String,id:String):String = agentInputs.loadImage(session,id)
        @JavascriptInterface fun deleteAgentImages(session:String) = agentInputs.deleteImages(session)
        @JavascriptInterface fun loadAgentHistory():String = agentHistory.load()
        @JavascriptInterface fun saveAgentHistory(raw:String):Boolean = agentHistory.save(raw)
        @JavascriptInterface fun loadAgentMemory():String = agentMemory.load()
        @JavascriptInterface fun saveAgentMemory(raw:String):Boolean = agentMemory.save(raw)
        @JavascriptInterface fun pickAgentInput(id:String,kind:String) {
            if(!id.matches(Regex("pick_[0-9]{1,20}_[0-9]{1,12}")))return
            runOnUiThread {
                if(agentPickId!=null){deliverAgentPick(id,JSONObject().put("rows",JSONArray()).put("error","已有文件选择操作"));return@runOnUiThread}
                agentPickId=id
                try {
                    when(kind) {
                        "image" -> agentPhotoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                        "file" -> agentInputPicker.launch(arrayOf("application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.presentationml.presentation","text/*","application/json","application/xml"))
                        else -> error("不支持的附件入口")
                    }
                }
                catch(_:Exception){agentPickId=null;deliverAgentPick(id,JSONObject().put("rows",JSONArray()).put("error","无法打开系统选择器"))}
            }
        }
        @JavascriptInterface fun previewAgentPdf(requestId:String,id:String,index:Int) {
            if(!requestId.matches(Regex("pdf_[0-9]{1,20}_[0-9]{1,12}")))return
            Thread {
                val result=try {val f=agentArtifacts.lookup(id)?:error("文件已不存在");require(f.extension=="pdf");agentInputs.page(f,index)}catch(e:Exception){JSONObject().put("ok",false).put("error",e.message?.take(160)?:"预览失败")}
                runOnUiThread{if(!isDestroyed&&pageReady)webView.evaluateJavascript("window.__nexaAgentPdfPage && window.__nexaAgentPdfPage("+JSONObject.quote(requestId)+","+result.toString()+");",null)}
            }.start()
        }

        @JavascriptInterface fun createAgentFile(requestId:String,payload:String) {
            if(!requestId.matches(Regex("artifact_[0-9]{1,20}_[0-9]{1,12}")))return
            fun deliver(result:JSONObject){runOnUiThread { if(!isDestroyed&&pageReady)webView.evaluateJavascript("window.__nexaAgentFileResult && window.__nexaAgentFileResult("+JSONObject.quote(requestId)+","+result.toString()+");",null) }}
            if(payload.length>3_000_000){deliver(JSONObject().put("ok",false).put("error","内容超限"));return}
            if(agentFileJobs.incrementAndGet()>6){agentFileJobs.decrementAndGet();deliver(JSONObject().put("ok",false).put("error","正在生成的文件过多"));return}
            Thread {
                try{deliver(agentArtifacts.create(payload))}catch(e:Exception){deliver(JSONObject().put("ok",false).put("error",e.message?.take(180)?:"文件生成失败"))}
                finally{agentFileJobs.decrementAndGet()}
            }.start()
        }
        @JavascriptInterface fun agentFileAction(id:String,mode:String):String {
            val file=try{agentArtifacts.lookup(id)}catch(_:Exception){null}?:return "文件不存在"
            if(mode !in listOf("open","save","share"))return "不支持的操作"
            runOnUiThread {
                try {
                    val mime=agentArtifacts.mime(file)
                    if(mode=="save"){
                        if(pendingAgentExport!=null){Toast.makeText(this@MainActivity,"已有保存操作",Toast.LENGTH_SHORT).show();return@runOnUiThread}
                        pendingAgentExport=file
                        try{agentSavePicker.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).apply{addCategory(Intent.CATEGORY_OPENABLE);type=mime;putExtra(Intent.EXTRA_TITLE,file.name)})}catch(e:Exception){pendingAgentExport=null;throw e}
                    }else{
                        val uri=getShareableFileUri(file)
                        val intent=Intent(if(mode=="open")Intent.ACTION_VIEW else Intent.ACTION_SEND).apply{
                            if(mode=="open")setDataAndType(uri,mime) else {type=mime;putExtra(Intent.EXTRA_STREAM,uri)}
                            clipData=ClipData.newRawUri(file.name,uri);addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        startActivity(Intent.createChooser(intent,if(mode=="open")"打开文件" else "分享文件"))
                    }
                }catch(_:Exception){Toast.makeText(this@MainActivity,"没有可用的应用或操作失败",Toast.LENGTH_SHORT).show()}
            }
            return "ok"
        }
        @JavascriptInterface fun renderAgentRich(payload: String) {
            if (payload.length > 180000) return
            runOnUiThread { if (::agentRich.isInitialized && !isDestroyed && !agentRichImeMoving) { agentRich.update(payload); agentRich.visibility = android.view.View.VISIBLE } }
        }
        @JavascriptInterface fun clearAgentRich() {
            runOnUiThread { if (::agentRich.isInitialized) agentRich.clear() }
        }
        @JavascriptInterface fun hasNexaStableUpdate(): Boolean = packageName == NexaStableUpdater.PACKAGE

        // Read the installed package, never the remote channel or a hard-coded label.
        @Suppress("DEPRECATION")
        @JavascriptInterface fun getNexaInstalledVersion(): String = try {
            val info = packageManager.getPackageInfo(packageName, 0)
            val code = if (android.os.Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
            JSONObject().put("versionName", info.versionName ?: "").put("versionCode", code).toString()
        } catch (_: Exception) { "{}" }

        @JavascriptInterface fun checkNexaStableUpdate() = runOnUiThread {
            NexaStableUpdater.check(this@MainActivity)
        }

        @JavascriptInterface fun getLauncherIcon(): String = launcherIconKey()
        @JavascriptInterface fun setLauncherIcon(key: String): String = this@MainActivity.setLauncherIcon(key)
        @JavascriptInterface @Synchronized fun beginNexaBackup(web: String, importing: Boolean): String {
            if (backupBusy || web.toByteArray(Charsets.UTF_8).size > 32 * 1024 * 1024) return "当前操作未完成或数据超出安全大小"
            try { JSONObject(web) } catch (_: Exception) { return "数据无效" }
            backupBusy = true; backupWebSnapshot = web
            runOnUiThread {
                try {
                    if (importing) backupImportPicker.launch(arrayOf("application/zip", "application/octet-stream"))
                    else backupExportPicker.launch("Nexa-backup-${System.currentTimeMillis()}.zip")
                } catch (e: Exception) { finishBackup("无法打开文件窗口：${e.message}") }
            }
            return "ok"
        }
        @JavascriptInterface fun pendingNexaBackup(): String = try { backupStore.pending() } catch (e: Exception) { JSONObject().put("error", e.message).toString() }
        @JavascriptInterface fun finishNexaRestore() { backupBusy = false; backupWebSnapshot = "" }
        @JavascriptInterface fun commitNexaBackup(): String = backupStore.commit()
        @JavascriptInterface fun cancelNexaBackup(): String = try { backupStore.cancel(); "ok" } catch (_: Exception) { "无法取消恢复，请保留备份" }

        @JavascriptInterface
        fun pickNoteImages(noteIdRaw: String): String {
            val noteId = noteIdRaw.toLongOrNull() ?: return "invalid"
            if (noteId <= 0L) return "invalid"
            pendingNoteImageNoteId = noteId
            runOnUiThread {
                try {
                    noteImagePicker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                } catch (_: Exception) {
                    pendingNoteImageNoteId = -1L
                    if (pageReady) {
                        webView.evaluateJavascript(
                            "window.__onNoteImagesPicked && window.__onNoteImagesPicked([]);",
                            null
                        )
                    }
                }
            }
            return "ok"
        }

        @JavascriptInterface
        fun deleteNoteImage(fileName: String): String {
            if (!isSafeNoteImageName(fileName)) return "invalid"
            return try {
                val file = File(noteImageDir(), fileName)
                if (file.exists()) file.delete()
                "ok"
            } catch (_: Exception) {
                "failed"
            }
        }

        @JavascriptInterface
        fun shareNoteImage(fileName: String, target: String): String {
            val file = getNoteImage(fileName) ?: return "missing"
            return launchNoteShare(buildNoteImageShareIntent(file), target, "分享图片")
        }

        @JavascriptInterface
        fun pickNoteFiles(noteIdRaw: String): String {
            val noteId = noteIdRaw.toLongOrNull() ?: return "invalid"
            if (noteId <= 0L) return "invalid"
            pendingNoteFileNoteId = noteId
            runOnUiThread {
                try {
                    noteFilePicker.launch(arrayOf("*/*"))
                } catch (_: Exception) {
                    pendingNoteFileNoteId = -1L
                    if (pageReady) {
                        webView.evaluateJavascript(
                            "window.__onNoteFilesPicked && window.__onNoteFilesPicked([]);",
                            null
                        )
                    }
                }
            }
            return "ok"
        }

        @JavascriptInterface
        fun deleteNoteFile(fileName: String): String {
            val file = getNoteFile(fileName) ?: return "invalid"
            return try {
                file.delete()
                "ok"
            } catch (_: Exception) {
                "failed"
            }
        }

        @JavascriptInterface
        fun hideNoteKeyboard(): String {
            runOnUiThread { hideSoftKeyboard() }
            return "ok"
        }

        @JavascriptInterface
        fun performNoteTitleHaptic(): String {
            runOnUiThread {
                try { webView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK) } catch (_: Exception) {}
            }
            return "ok"
        }

        @JavascriptInterface
        fun performHaptic(kind: String): String {
            runOnUiThread {
                val feedback = when (kind.lowercase()) {
                    "confirm", "armed" -> HapticFeedbackConstants.CONFIRM
                    else -> HapticFeedbackConstants.CLOCK_TICK
                }
                try { webView.performHapticFeedback(feedback) } catch (_: Exception) {}
            }
            return "ok"
        }

        @JavascriptInterface
        fun openExternalUrl(urlRaw: String): String {
            val uri = try { Uri.parse(urlRaw.trim()) } catch (_: Exception) { return "invalid" }
            val scheme = uri.scheme?.lowercase() ?: return "invalid"
            if (scheme != "http" && scheme != "https") return "invalid"
            if (uri.host.isNullOrBlank()) return "invalid"
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
            }
            if (intent.resolveActivity(packageManager) == null) return "unavailable"
            return try {
                runOnUiThread {
                    try { startActivity(intent) } catch (_: Exception) {}
                }
                "ok"
            } catch (_: Exception) { "failed" }
        }

        @JavascriptInterface
        fun beginExternalNoteImport(noteIdRaw: String, target: String): String {
            val noteId = noteIdRaw.toLongOrNull() ?: return "invalid"
            if (noteId <= 0L) return "invalid"
            return launchExternalImportTarget(noteId, target)
        }

        @JavascriptInterface
        fun cloneNoteFile(sourceName: String, noteIdRaw: String, displayName: String, mime: String): String {
            val noteId = noteIdRaw.toLongOrNull() ?: return "{}"
            if (noteId <= 0L) return "{}"
            return cloneStoredNoteFile(sourceName, noteId, displayName, mime)?.toString() ?: "{}"
        }

        @JavascriptInterface
        fun previewNoteFile(fileName: String, displayName: String, mime: String): String {
            val file = getNoteFile(fileName) ?: return "missing"
            val resolvedMime = mime.takeUnless { it.isBlank() || it == "application/octet-stream" }
                ?: guessNoteFileMime(displayName.ifBlank { file.name })
            if (!NoteFileViewerActivity.supportsInternalPreview(displayName.ifBlank { file.name }, resolvedMime)) {
                return openNoteFileWithExternalApp(file, displayName, resolvedMime)
            }
            return try {
                runOnUiThread {
                    try {
                        startActivity(
                            Intent(this@MainActivity, NoteFileViewerActivity::class.java).apply {
                                putExtra(NoteFileViewerActivity.EXTRA_FILE_PATH, file.absolutePath)
                                putExtra(NoteFileViewerActivity.EXTRA_DISPLAY_NAME, displayName.ifBlank { file.name })
                                putExtra(NoteFileViewerActivity.EXTRA_MIME, resolvedMime)
                            }
                        )
                    } catch (_: Exception) {}
                }
                "ok"
            } catch (_: Exception) { "failed" }
        }

        @JavascriptInterface
        fun openNoteFileExternally(fileName: String, displayName: String, mime: String): String {
            val file = getNoteFile(fileName) ?: return "missing"
            return openNoteFileWithExternalApp(file, displayName, mime)
        }

        // Backward-compatible alias retained for any existing note content / older UI callbacks.
        @JavascriptInterface
        fun openNoteFile(fileName: String): String {
            val file = getNoteFile(fileName) ?: return "missing"
            return openNoteFileWithExternalApp(file, file.name, guessNoteFileMime(file.name))
        }

        @JavascriptInterface
        fun shareNoteFile(fileName: String, target: String): String {
            val file = getNoteFile(fileName) ?: return "missing"
            return launchNoteShare(buildNoteFileShareIntent(file), target, "分享附件")
        }

        @JavascriptInterface
        fun syncDailyData(
            percent: Float,
            completed: Int,
            total: Int,
            inProgressJson: String,
            todoJson: String,
            completedJson: String
        ) {
            fun parseList(json: String): String {
                val arr = JSONArray(json)
                return (0 until arr.length()).map { arr.getString(it) }.joinToString("|||")
            }
            val prefs = getSharedPreferences("daily_banner", Context.MODE_PRIVATE)
            prefs.edit()
                .putFloat("percent", percent)
                .putInt("completed", completed)
                .putInt("total", total)
                .putString("in_progress", parseList(inProgressJson))
                .putString("todo", parseList(todoJson))
                .putString("completed_items", parseList(completedJson))
                .apply()
        }

        @JavascriptInterface
        fun syncTodoSnapshot(todosJson: String) {
            try {
                ReminderScheduler.syncTodoSnapshot(this@MainActivity, todosJson)
                ReminderStore.getAll(this@MainActivity)
                    .filter { it.fired }
                    .forEach { FloatWindowManager.updateTodo(it.id, it.text, it.status, it.reminderAt) }
                if (ReminderScheduler.hasArmedWork(this@MainActivity)) {
                    FloatWindowService.ensureKeeperRunning(this@MainActivity)
                    FloatWindowService.refreshKeeper(this@MainActivity)
                }
            } catch (_: Exception) {}
        }

        @JavascriptInterface
        fun syncDailyTasks(dailyJson: String) {
            try {
                val beforeIds = DailyTaskStore.getAll(this@MainActivity).map { it.id }.toSet()
                ReminderScheduler.syncDailyTasks(this@MainActivity, dailyJson)
                val afterIds = DailyTaskStore.getAll(this@MainActivity).map { it.id }.toSet()
                (beforeIds - afterIds).forEach {
                    FloatWindowManager.dismissDailyTask(it, silent = true)
                    ReminderNotifier.cancelDailyTask(this@MainActivity, it)
                }
                val today = java.time.LocalDate.now().toString()
                DailyTaskStore.getAll(this@MainActivity).filter { it.isCompleted(today) || it.isDismissed(today) }.forEach {
                    FloatWindowManager.dismissDailyTask(it.id, silent = true)
                    ReminderNotifier.cancelDailyTask(this@MainActivity, it.id)
                }
                if (ReminderScheduler.hasArmedWork(this@MainActivity)) {
                    FloatWindowService.ensureKeeperRunning(this@MainActivity)
                    FloatWindowService.refreshKeeper(this@MainActivity)
                }
            } catch (_: Exception) {}
        }

        @JavascriptInterface
        fun getDailyTaskMutations(): String = DailyTaskStore.peekMutations(this@MainActivity)

        @JavascriptInterface
        fun ackDailyTaskMutations() {
            DailyTaskStore.clearMutations(this@MainActivity)
        }

        @JavascriptInterface
        fun scheduleTodoReminder(idRaw: String, text: String, status: String, reminderAtRaw: String): String {
            return try {
                val id = idRaw.toLong()
                val reminderAt = reminderAtRaw.toLong()
                if (id <= 0L || reminderAt <= System.currentTimeMillis()) return "invalid"
                val record = TodoReminderRecord(id, text, status, reminderAt, fired = false)
                ReminderStore.upsert(this@MainActivity, record)
                FloatWindowService.ensureKeeperRunning(this@MainActivity)
                ReminderScheduler.scheduleTodo(this@MainActivity, record)
                FloatWindowService.refreshKeeper(this@MainActivity)
                ReminderDiagnostics.record(this@MainActivity, "todo_bridge_armed", "$id:$reminderAt")
                "ok"
            } catch (e: Exception) {
                "失败: ${e.message ?: e.javaClass.simpleName}"
            }
        }

        @JavascriptInterface
        fun cancelTodoReminder(idRaw: String): String {
            return try {
                val id = idRaw.toLong()
                ReminderScheduler.cancelTodo(this@MainActivity, id)
                ReminderStore.remove(this@MainActivity, id, enqueueClearMutation = false)
                FloatWindowManager.dismissTodoReminder(id, silent = true)
                FloatWindowService.refreshKeeper(this@MainActivity)
                "ok"
            } catch (e: Exception) {
                "失败: ${e.message ?: e.javaClass.simpleName}"
            }
        }

        @JavascriptInterface
        fun getReminderDiagnostics(): String = ReminderDiagnostics.json(this@MainActivity)

        @JavascriptInterface
        fun getTodoMutations(): String = ReminderStore.peekMutations(this@MainActivity)

        @JavascriptInterface
        fun ackTodoMutations() {
            ReminderStore.clearMutations(this@MainActivity)
        }

        @JavascriptInterface
        fun requestReminderPermissions(): String {
            runOnUiThread { beginReminderPermissionFlow() }
            return reminderPermissionState()
        }

        @JavascriptInterface
        fun getReminderPermissionState(): String = reminderPermissionState()

        @JavascriptInterface
        fun checkBatteryOptimization(): String {
            val pm = getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
            return if (pm.isIgnoringBatteryOptimizations(packageName)) "ok" else "battery_optimizing"
        }

        @JavascriptInterface
        fun requestBatteryOptimization() {
            runOnUiThread {
                try {
                    startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun scheduleTestAlarm(): String {
            runOnUiThread { beginReminderPermissionFlow() }
            return try {
                FloatWindowService.ensureKeeperRunning(this@MainActivity)
                val triggerAt = MidnightReceiver.scheduleTest(this@MainActivity)
                FloatWindowService.armTestFallback(this@MainActivity, triggerAt)
                "ok"
            } catch (e: Exception) {
                "失败: ${e.message}"
            }
        }

        @JavascriptInterface
        fun syncBannerTime(hour: Int, minute: Int): String {
            val prefs = getSharedPreferences("banner_time", Context.MODE_PRIVATE)
            prefs.edit()
                .putInt("hour", hour.coerceIn(0, 23))
                .putInt("minute", minute.coerceIn(0, 59))
                .putBoolean("enabled", true)
                .apply()
            try {
                FloatWindowService.ensureKeeperRunning(this@MainActivity)
                ReminderScheduler.scheduleDaily(this@MainActivity)
                FloatWindowService.refreshKeeper(this@MainActivity)
            } catch (_: Exception) {}
            runOnUiThread { beginReminderPermissionFlow() }
            return reminderPermissionState()
        }

        @JavascriptInterface
        fun showDailyBanner(
            percent: Float,
            completed: Int,
            total: Int,
            inProgressJson: String,
            todoJson: String,
            completedJson: String
        ): String {
            if (!Settings.canDrawOverlays(this@MainActivity)) {
                runOnUiThread { beginReminderPermissionFlow() }
                return "悬浮窗权限未授予"
            }

            fun parseArr(json: String): List<String> {
                val arr = JSONArray(json)
                return (0 until arr.length()).map { arr.getString(it) }
            }
            val inProgress = parseArr(inProgressJson)
            val todo = parseArr(todoJson)
            val completedItems = parseArr(completedJson)

            return try {
                runOnUiThread {
                    FloatWindowManager.showBanner(
                        this@MainActivity,
                        percent,
                        completed,
                        total,
                        inProgress,
                        todo,
                        completedItems
                    ) {
                        val launchIntent = Intent(this@MainActivity, MainActivity::class.java).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                        }
                        startActivity(launchIntent)
                    }
                }
                "ok"
            } catch (e: Exception) {
                "弹窗失败: ${e.message}"
            }
        }
    }
}
