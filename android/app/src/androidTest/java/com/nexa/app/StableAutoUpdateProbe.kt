package com.nexa.app

import android.app.Instrumentation
import android.content.Intent
import android.os.SystemClock
import android.view.KeyEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.webkit.WebView
import org.json.JSONObject
import java.net.ServerSocket
import java.net.Socket
import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/** Actual Activity lifecycle + native dialog. Only this isolated debug process can substitute the probe.
 * The fixture endpoint is loopback, and the real channel is checked separately using the production parser.
 */
class StableAutoUpdateProbe(private val runner: Instrumentation) {
    private lateinit var activity: MainActivity
    private lateinit var web: WebView
    private val pin="57ad983bf70aec4d668d2a0e6f7ea850afd0f0724f021f926372bf27b28eeddb"
    private val requests=AtomicInteger()
    private val mode=AtomicInteger()
    private val finished=AtomicInteger()
    private fun waitFor(label:String, timeout:Long=15000, f:()->Boolean) {
        val until=SystemClock.uptimeMillis()+timeout
        while(SystemClock.uptimeMillis()<until){if(f())return;SystemClock.sleep(100)}
        error("timeout $label requests=${requests.get()} finished=${finished.get()} native=${texts()}")
    }
    private fun nodes(n:AccessibilityNodeInfo?):List<AccessibilityNodeInfo> {
        if(n==null)return emptyList()
        return listOf(n)+(0 until n.childCount).flatMap{nodes(n.getChild(it))}
    }
    private fun texts()=nodes(runner.uiAutomation.rootInActiveWindow).mapNotNull{it.text?.toString()}
    private fun click(label:String){
        val n=nodes(runner.uiAutomation.rootInActiveWindow).firstOrNull{it.text?.toString()==label}
            ?:error("button $label not found: ${texts()}")
        val r=android.graphics.Rect();n.getBoundsInScreen(r)
        val down=SystemClock.uptimeMillis()
        for (action in listOf(android.view.MotionEvent.ACTION_DOWN,android.view.MotionEvent.ACTION_UP)) {
            val event=android.view.MotionEvent.obtain(down,SystemClock.uptimeMillis(),action,r.exactCenterX(),r.exactCenterY(),0)
            event.source=android.view.InputDevice.SOURCE_TOUCHSCREEN;runner.sendPointerSync(event);event.recycle();SystemClock.sleep(40)
        }
    }
    private fun eval(js:String):String {
        val l=CountDownLatch(1);var result=""
        runner.runOnMainSync{web.evaluateJavascript(js){result=it?:"";l.countDown()}}
        check(l.await(10,TimeUnit.SECONDS));return result
    }
    private fun launch(){
        val intent=Intent(runner.targetContext,MainActivity::class.java).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runner.targetContext.startActivity(intent)
    }
    private fun background(){
        runner.sendKeyDownUpSync(KeyEvent.KEYCODE_HOME)
        SystemClock.sleep(1000)
    }
    private fun fixture():String {
        // Known, isolated public-style JSON fixture served by a real socket; it has no user data and is never installed.
        val code=172
        return JSONObject().put("versionName","1.0.$code").put("versionCode",code)
            .put("apkUrl","https://github.com/C666249/Nexa/releases/download/nexa-stable-$code/Nexa-Stable-$code.apk")
            .put("sizeBytes",7340032).put("sha256","a".repeat(64)).put("packageName","com.nexa.app")
            .put("channel","stable").put("sourceBranch","stable").put("sourceCommit","b".repeat(40))
            .put("certificateSha256",pin).put("releaseNotes","自动检查新版\n保留手动更新").toString()
    }
    fun run():String {
        check(android.os.Build.HARDWARE.contains("ranchu")||android.os.Build.FINGERPRINT.contains("generic"))
        val server=ServerSocket(0,4,java.net.InetAddress.getLoopbackAddress())
        val localThread=thread(isDaemon=true){
            while(!server.isClosed) {
                val socket=runCatching{server.accept()}.getOrNull()?:break
                socket.use { client ->
                    client.soTimeout=3000
                    client.getInputStream().bufferedReader().let { reader -> while(!reader.readLine().isNullOrEmpty()){} }
                    if(mode.get()!=1){
                        val data=fixture().toByteArray()
                        client.getOutputStream().write(("HTTP/1.0 200 OK\r\nContent-Length: ${data.size}\r\n\r\n").toByteArray())
                        client.getOutputStream().write(data);client.getOutputStream().flush()
                    }
                }
            }
        }
        val released=NexaStableUpdater.readRelease(pin)
        check(released.code==170L){"unexpected real channel ${released.code}"}
        NexaStableUpdater.setDebugProbe(runner.targetContext) {
            requests.incrementAndGet()
            try {
                if(mode.get()==0) NexaStableUpdater.CheckedRelease(released,171L,pin)
                else {
                    val body=Socket(java.net.InetAddress.getLoopbackAddress(),server.localPort).use { socket ->
                        socket.soTimeout=3000
                        socket.getOutputStream().write("GET /stable-update.json HTTP/1.0\r\n\r\n".toByteArray())
                        val response=socket.getInputStream().bufferedReader().readText()
                        if(!response.startsWith("HTTP/1.0 200"))throw IOException("fixture connection dropped")
                        response.substringAfter("\r\n\r\n")
                    }
                    NexaStableUpdater.CheckedRelease(NexaStableUpdater.parseRelease(pin,body),171L,pin)
                }
            } finally { finished.incrementAndGet() }
        }
        try {
            activity=runner.startActivitySync(Intent(runner.targetContext,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
            web=MainActivity::class.java.getDeclaredField("webView").apply{isAccessible=true}.get(activity) as WebView
            waitFor("cold start check",30000){finished.get()==1}
            SystemClock.sleep(1800)
            check(requests.get()==1 && texts().none{it.contains("检查 Stable 更新")||it.contains("发现 Nexa")||it.contains("检查更新失败")})
            eval("NexaGuide.finish(true);true")
            // Re-rendering the WebView is not a new foreground visit.
            eval("window.NexaShell?.navigate('space');true")
            SystemClock.sleep(1800)
            check(requests.get()==1)
            mode.set(1);background();launch()
            waitFor("second entry network failure"){finished.get()==2}
            SystemClock.sleep(1800)
            check(requests.get()==2 && texts().none{it.contains("检查更新失败")||it.contains("发现 Nexa")})
            mode.set(2);background();launch()
            waitFor("third entry manifests"){finished.get()==3}
            waitFor("real native new version dialog",20000){texts().any{it.contains("发现 Nexa Stable 1.0.172")}}
            check(texts().any{it.contains("自动检查新版") && it.contains("保留手动更新")})
            check(texts().any{it=="下载并安装"})
            runner.uiAutomation.takeScreenshot()?.let{bitmap->java.io.File(runner.targetContext.filesDir,"auto-update-171.png").outputStream().use{bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it)};bitmap.recycle()}
            click("稍后")
            SystemClock.sleep(1600)
            check(requests.get()==3 && texts().none{it.contains("发现 Nexa Stable 1.0.172")})
            // No repeated prompt in one visit; a fresh actual foreground visit checks only once again.
            mode.set(0);background();launch()
            waitFor("fourth entry current channel"){finished.get()==4};SystemClock.sleep(1500)
            check(requests.get()==4 && texts().none{it.contains("发现 Nexa")||it.contains("检查更新失败")})
            return "PASS: Android cold entry, real Stable channel, no-new silent, dropped endpoint silent, new foreground check once, actual native offer with notes, dismiss without repeat, new foreground recheck"
        } finally {
            NexaStableUpdater.setDebugProbe(runner.targetContext,null);server.close();localThread.join(1000)
            if(::activity.isInitialized)runner.runOnMainSync{activity.finish()}
        }
    }
}
