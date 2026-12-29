package com.nexa.app

import android.app.Instrumentation
import android.content.Intent
import android.os.SystemClock
import android.view.InputDevice
import android.view.MotionEvent
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONTokener
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Synthetic gateway only. Real app WebView, physical touchscreen events, no user account. */
class AgentSessionProbe(private val runner: Instrumentation) {
    private lateinit var web: WebView
    private fun eval(js:String):Any? {
        val l=CountDownLatch(1);var raw:String?=null
        runner.runOnMainSync { web.evaluateJavascript(js) { raw=it;l.countDown() } }
        check(l.await(10,TimeUnit.SECONDS)){"JS timeout"}
        return JSONTokener(raw?:"null").nextValue()
    }
    private fun until(name:String, js:String, millis:Long=10000) {
        val stop=SystemClock.uptimeMillis()+millis
        while(SystemClock.uptimeMillis()<stop){if(eval(js)==true)return;SystemClock.sleep(80)}
        val detail=eval("JSON.stringify({agent:document.querySelector('#aiChatModal')?.className,selection:document.querySelector('.agent-text-selection-layer')?.hidden,geometry:document.querySelector('.agent-text-selection-layer')?.dataset.geometry,reply:document.querySelector('[data-qa-reply]')?.getBoundingClientRect()?.toJSON(),toolbar:document.querySelector('.agent-selection-toolbar')?.hidden,quote:document.querySelector('.nexa-agent-quote')?.hidden,touches:window.qaTouches||[]})");error("Timed out $name: $detail")
    }
    private fun tap(selector:String,hold:Long=35,textGlyph:Boolean=false) {
        val q=JSONObject.quote(selector)
        val a=eval("""(()=>{const e=document.querySelector($q);if(!e)return null;let r=e.getBoundingClientRect();if($textGlyph){const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const range=document.createRange();range.setStart(n,0);range.setEnd(n,Math.min(1,n.length));const glyph=range.getBoundingClientRect();if(glyph.width>0&&glyph.height>0){r=glyph;break}}}return [r.left+r.width/2,r.top+r.height/2,devicePixelRatio]})()""") as? JSONArray ?: error("missing $selector")
        val origin=IntArray(2);runner.runOnMainSync{web.getLocationOnScreen(origin)}
        val x=(origin[0]+a.getDouble(0)*a.getDouble(2)).toFloat();val y=(origin[1]+a.getDouble(1)*a.getDouble(2)).toFloat()
        val t=SystemClock.uptimeMillis()
        fun event(action:Int){val v=MotionEvent.obtain(t,SystemClock.uptimeMillis(),action,x,y,0);v.source=InputDevice.SOURCE_TOUCHSCREEN;runner.sendPointerSync(v);v.recycle()}
        event(MotionEvent.ACTION_DOWN);SystemClock.sleep(hold);event(MotionEvent.ACTION_UP);SystemClock.sleep(250)
    }
    private fun prompt(text:String){eval("document.querySelector('#aiChatInput').value="+JSONObject.quote(text)+";document.querySelector('#aiChatInput').dispatchEvent(new Event('input'));true");tap("#aiChatSend")}
    private fun history(){tap(".ai-chat__title");until("history open","document.querySelector('.nexa-agent-history-layer').classList.contains('is-open')");SystemClock.sleep(400)}
    fun run():String{
        check(android.os.Build.FINGERPRINT.contains("generic")||android.os.Build.MODEL.contains("sdk",true)||android.os.Build.HARDWARE.contains("ranchu")){"Emulator only"}
        val activity=runner.startActivitySync(Intent(runner.targetContext,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        web=MainActivity::class.java.getDeclaredField("webView").apply{isAccessible=true}.get(activity) as WebView
        try {
            until("ready","!!(window.NexaAgent&&window.NexaGuide)",20000)
            eval("""NexaGuide.finish(true);localStorage.setItem('todo_ai_deepseek_key','synthetic');localStorage.setItem('todo_ai_agnes_key','synthetic');setAiProvider('deepseek');window.qaWire=[];window.fetch=async(url,init)=>{if(!url.endsWith('/chat/completions'))throw Error('offline only');const body=JSON.parse(init.body);qaWire.push({url,body});if(qaWire.length===2)await new Promise(r=>window.qaRelease=r);const msg='甲乙丙丁，测试真实来源'+qaWire.length;return body.stream===false?new Response(JSON.stringify({choices:[{index:0,message:{role:'assistant',content:msg},finish_reason:'stop'}]}),{headers:{'content-type':'application/json'}}):new Response('data: '+JSON.stringify({choices:[{index:0,delta:{content:msg},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}})};openAiChat();true""")
            until("agent open","document.querySelector('#aiChatModal').classList.contains('agent-open')");SystemClock.sleep(650)
            prompt("旧会话任务");until("first complete","document.querySelector('#aiChatMessages').innerText.includes('测试真实来源1')&&document.querySelector('#aiChatSend').dataset.mode!=='stop'")
            history();tap(".nexa-agent-history-new");SystemClock.sleep(400)
            prompt("执行中任务");until("second held","!!window.qaRelease")
            history();eval("Array.from(document.querySelectorAll('.nexa-agent-history-item')).find(x=>x.textContent.includes('旧会话任务')).dataset.qaOld='1';true");tap("[data-qa-old='1']")
            until("browse old","!!document.querySelector('.nexa-agent-browsing')&&document.querySelector('.nexa-agent-browse-log').innerText.includes('测试真实来源1')")
            check(eval("document.querySelector('#aiChatSend').getBoundingClientRect().width===0")==true)
            eval("document.querySelector('.nexa-agent-browse-bar textarea').value='旧草稿';document.querySelector('.nexa-agent-browse-bar textarea').dispatchEvent(new Event('input'));true")
            eval("""window.qaProviderRect=document.querySelector('#aiProviderBtn').getBoundingClientRect().toJSON();window.qaProviderFrames=[];(()=>{const e=document.querySelector('.nexa-provider-cube'),started=performance.now();function frame(){const m=new DOMMatrixReadOnly(getComputedStyle(e).transform);qaProviderFrames.push([m.m11,m.m22,m.m23,m.m41,m.m42]);if(performance.now()-started<1000)requestAnimationFrame(frame)}requestAnimationFrame(frame)})();true""")
            tap("#aiProviderBtn");until("next provider","localStorage.getItem('todo_ai_provider')==='agnes'")
            until("provider settled","Math.abs(new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.nexa-provider-cube')).transform).m22-1)<.01")
            check(eval("""(()=>{const r=document.querySelector('#aiProviderBtn').getBoundingClientRect(),before=qaProviderRect;return ['x','y','width','height'].every(k=>Math.abs(before[k]-r[k])<1)&&qaProviderFrames.some(m=>Math.abs(m[0]-1)<.01&&m[1]>.02&&m[1]<.98&&m[2]<-.02&&m[2]>-.98&&Math.abs(m[3])<.01&&Math.abs(m[4])<.01)})()""")==true){"provider cube did not rotate vertically through stationary geometry"}
            runner.uiAutomation.takeScreenshot()?.let{bitmap->java.io.File(runner.targetContext.filesDir,"provider-turn-172.png").outputStream().use{bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it)};bitmap.recycle()}

            tap(".nexa-agent-browse-bar button");until("running owner","document.querySelector('#aiChatSend').dataset.mode==='stop'&&!document.querySelector('.nexa-agent-browsing')")
            history();eval("Array.from(document.querySelectorAll('.nexa-agent-history-item')).find(x=>x.textContent.includes('旧会话任务')).dataset.qaOld='1';true");tap("[data-qa-old='1']")
            eval("window.qaRelease();true");until("settled other draft","!document.querySelector('.nexa-agent-browsing')&&document.querySelector('#aiChatInput').value==='旧草稿'")
            val checked=eval("""(()=>{const all=JSON.parse(AndroidBridge.loadAgentHistory());const a=all.find(s=>s.title==='执行中任务'),b=all.find(s=>s.title==='旧会话任务');return !!a&&!!b&&a.rows.some(r=>r.text?.includes('测试真实来源2'))&&!b.rows.some(r=>r.text?.includes('测试真实来源2'))&&qaWire.length===2})()""")
            check(checked==true){"archive owner mismatch"}
            history();eval("Array.from(document.querySelectorAll('.nexa-agent-history-item')).find(x=>x.textContent.includes('执行中任务')).dataset.qaRun='1';true");tap("[data-qa-run='1']");SystemClock.sleep(500)
            eval("Array.from(document.querySelectorAll('#aiChatMessages .ai-chat__msg--ai .ai-chat__bubble')).at(-1).dataset.qaReply='1';true");tap("[data-qa-reply='1']",600,true)
            until("native selected substring","(()=>{const t=window.getSelection()?.toString()||'',full=document.querySelector('[data-qa-reply]').innerText;return !!t&&t.length<full.length&&!document.querySelector('.agent-text-selection-layer,.nexa-agent-quote')})()")
            val initial=eval("window.getSelection().toString()") as String
            val geometry=eval("""(()=>{const s=window.getSelection(),r=s.getRangeAt(0),q=r.getBoundingClientRect(),b=document.querySelector('[data-qa-reply]'),w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;let a=document.createRange();a.selectNodeContents(n);const z=a.getBoundingClientRect();if(z.width>0)return [q.right,q.bottom,z.right,z.bottom,devicePixelRatio]}return null})()""") as JSONArray
            val origin=IntArray(2);runner.runOnMainSync{web.getLocationOnScreen(origin)}
            fun x(n:Double)=(origin[0]+n*geometry.getDouble(4)).toFloat()
            fun y(n:Double)=(origin[1]+n*geometry.getDouble(4)).toFloat()
            val fromX=x(geometry.getDouble(0));val fromY=y(geometry.getDouble(1))+18f
            val toX=x(geometry.getDouble(2));val toY=y(geometry.getDouble(3))+18f
            val t=SystemClock.uptimeMillis()
            fun move(action:Int,a:Float,b:Float){val event=MotionEvent.obtain(t,SystemClock.uptimeMillis(),action,a,b,0);event.source=InputDevice.SOURCE_TOUCHSCREEN;runner.sendPointerSync(event);event.recycle()}
            move(MotionEvent.ACTION_DOWN,fromX,fromY);SystemClock.sleep(100)
            for(k in 1..8){move(MotionEvent.ACTION_MOVE,fromX+(toX-fromX)*k/8,fromY+(toY-fromY)*k/8);SystemClock.sleep(40)}
            move(MotionEvent.ACTION_UP,toX,toY);SystemClock.sleep(500)
            val after=eval("window.getSelection()?.toString()||''") as String
            check(after.isNotBlank()&&after!=initial){"native handle did not alter selection: '$initial' '$after'"}
            fun flatten(node:android.view.accessibility.AccessibilityNodeInfo?):List<android.view.accessibility.AccessibilityNodeInfo>{if(node==null)return emptyList();return listOf(node)+(0 until node.childCount).flatMap{flatten(node.getChild(it))}}
            val automation=runner.uiAutomation
            automation.serviceInfo=automation.serviceInfo.apply{flags=flags or android.accessibilityservice.AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS}
            fun allNodes()=flatten(automation.rootInActiveWindow)+automation.windows.flatMap{flatten(it.root)}
            var copy:android.view.accessibility.AccessibilityNodeInfo?=null
            val copyDeadline=SystemClock.uptimeMillis()+7000
            while(copy==null&&SystemClock.uptimeMillis()<copyDeadline){copy=allNodes().firstOrNull{it.text?.toString() in listOf("Copy","复制")||it.contentDescription?.toString() in listOf("Copy","复制")};if(copy==null)SystemClock.sleep(200)}
            checkNotNull(copy){"system Copy not found; native windows: "+allNodes().map{listOf(it.text,it.contentDescription,it.className)}}
            runner.uiAutomation.takeScreenshot()?.let{bitmap->java.io.File(runner.targetContext.filesDir,"native-selection-171.png").outputStream().use{bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it)};bitmap.recycle()}
            val area=android.graphics.Rect();checkNotNull(copy).getBoundsInScreen(area)
            val now=SystemClock.uptimeMillis();for(action in listOf(MotionEvent.ACTION_DOWN,MotionEvent.ACTION_UP)){val e=MotionEvent.obtain(now,SystemClock.uptimeMillis(),action,area.exactCenterX(),area.exactCenterY(),0);e.source=InputDevice.SOURCE_TOUCHSCREEN;runner.sendPointerSync(e);e.recycle();SystemClock.sleep(40)}
            // FloatingToolbar dismiss/copy is asynchronous; wait until its clipboard write reaches the foreground WebView.
            var copied="";val clipDeadline=SystemClock.uptimeMillis()+7000
            while(copied!=after&&SystemClock.uptimeMillis()<clipDeadline){SystemClock.sleep(220);runner.runOnMainSync{val clipboard=activity.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager;copied=clipboard.primaryClip?.getItemAt(0)?.coerceToText(activity)?.toString().orEmpty()}}
            check(copied==after){"native clipboard mismatch '$copied' '$after'"}
            check(eval("!document.querySelector('.agent-text-selection-layer,.agent-selection-toolbar,.nexa-agent-quote')")==true)
            return "PASS: Android real WebView Agent session isolation, physical navigation, model-next-round, vertical provider turnover and native system selection/copy"

        }catch(e:Throwable){runCatching{val bitmap=runner.uiAutomation.takeScreenshot();if(bitmap!=null){java.io.File(runner.targetContext.filesDir,"agent-session-failure.png").outputStream().use{bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it)};bitmap.recycle()}};throw e}finally{runner.runOnMainSync{activity.finish()}}
    }
}
