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
            tap("#aiProviderBtn");until("next provider","localStorage.getItem('todo_ai_provider')==='agnes'")
            tap(".nexa-agent-browse-bar button");until("running owner","document.querySelector('#aiChatSend').dataset.mode==='stop'&&!document.querySelector('.nexa-agent-browsing')")
            history();eval("Array.from(document.querySelectorAll('.nexa-agent-history-item')).find(x=>x.textContent.includes('旧会话任务')).dataset.qaOld='1';true");tap("[data-qa-old='1']")
            eval("window.qaRelease();true");until("settled other draft","!document.querySelector('.nexa-agent-browsing')&&document.querySelector('#aiChatInput').value==='旧草稿'")
            val checked=eval("""(()=>{const all=JSON.parse(AndroidBridge.loadAgentHistory());const a=all.find(s=>s.title==='执行中任务'),b=all.find(s=>s.title==='旧会话任务');return !!a&&!!b&&a.rows.some(r=>r.text?.includes('测试真实来源2'))&&!b.rows.some(r=>r.text?.includes('测试真实来源2'))&&qaWire.length===2})()""")
            check(checked==true){"archive owner mismatch"}
            history();eval("Array.from(document.querySelectorAll('.nexa-agent-history-item')).find(x=>x.textContent.includes('执行中任务')).dataset.qaRun='1';true");tap("[data-qa-run='1']");SystemClock.sleep(500)
            eval("Array.from(document.querySelectorAll('#aiChatMessages .ai-chat__msg--ai .ai-chat__bubble')).at(-1).dataset.qaReply='1';true");tap("[data-qa-reply='1']",600,true)
            until("quote selection","!document.querySelector('.agent-text-selection-layer').hidden");until("quote toolbar real geometry","(()=>{const b=document.querySelector('.agent-selection-toolbar button:last-child');if(!b||b.closest('[hidden]'))return false;const r=b.getBoundingClientRect(),e=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return r.width>0&&r.height>0&&(e===b||b.contains(e))})()");eval("window.qaTouches=[];for(const type of ['pointerdown','pointerup','click','touchstart','touchend'])document.addEventListener(type,e=>qaTouches.push([e.type,e.target?.className,e.clientX,e.clientY]),true);true");tap(".agent-selection-toolbar button:last-child")
            until("quote attached","!document.querySelector('.nexa-agent-quote').hidden&&!!document.querySelector('.nexa-agent-quote-text').textContent")
            return "PASS: Android real WebView Agent session isolation, physical navigation, model-next-round and quote selection"
        }catch(e:Throwable){runCatching{val bitmap=runner.uiAutomation.takeScreenshot();if(bitmap!=null){java.io.File(runner.targetContext.filesDir,"agent-session-failure.png").outputStream().use{bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it)};bitmap.recycle()}};throw e}finally{runner.runOnMainSync{activity.finish()}}
    }
}
