package com.nexa.app

import android.app.Activity
import android.app.Instrumentation
import android.content.Intent
import android.graphics.Bitmap
import android.os.SystemClock
import android.view.InputDevice
import android.view.MotionEvent
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Disposable emulator only. The real MainActivity WebView receives only synthetic test data. */
class ChecklistSplitProbe(private val runner: Instrumentation) {
    private lateinit var web: WebView
    private var down = 0L
    private fun eval(script: String): Any? {
        val done = CountDownLatch(1)
        var raw: String? = null
        runner.runOnMainSync { web.evaluateJavascript(script) { value -> raw = value; done.countDown() } }
        check(done.await(8,TimeUnit.SECONDS)) { "JS timeout: $script" }
        return JSONTokener(raw ?: "null").nextValue()
    }
    private fun until(label: String, js: String, millis: Long = 5000L) {
        val deadline = SystemClock.uptimeMillis() + millis
        while(SystemClock.uptimeMillis() < deadline) {
            if (eval(js) == true) return
            SystemClock.sleep(60)
        }
        error("Timed out: $label; last=" + eval("JSON.stringify({url:location.href,route:window.NexaShell?.page,rows:document.querySelectorAll('.todo-item').length,split:document.querySelectorAll('.nexa-split-ghost').length,body:document.body.innerText.slice(0,240)})"))
    }
    private data class P(val x: Float,val y: Float)
    private fun point(selector: String): P {
        val literal = JSONObject.quote(selector)
        val result = eval("""(()=>{const e=document.querySelector($literal);if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,devicePixelRatio]})()""") as? JSONArray ?: error("No view $selector")
        val origin=IntArray(2)
        runner.runOnMainSync { web.getLocationOnScreen(origin) }
        val scale=result.getDouble(2)
        return P((origin[0]+result.getDouble(0)*scale).toFloat(),(origin[1]+result.getDouble(1)*scale).toFloat())
    }
    private fun event(action: Int, p:P) {
        val time=SystemClock.uptimeMillis()
        if(action==MotionEvent.ACTION_DOWN)down=time
        val e=MotionEvent.obtain(down,time,action,p.x,p.y,0)
        e.source=InputDevice.SOURCE_TOUCHSCREEN
        runner.sendPointerSync(e);e.recycle()
    }
    private fun tap(selector:String) {
        val p=point(selector);event(MotionEvent.ACTION_DOWN,p);SystemClock.sleep(35);event(MotionEvent.ACTION_UP,p);SystemClock.sleep(120)
    }
    private fun drag(selector:String,drop:String,beforeDrop:(()->Unit)?=null,holdTarget:Long=0,observeLanding:Boolean=false) {
        val a=point(selector)
        event(MotionEvent.ACTION_DOWN,a);SystemClock.sleep(450)
        val partial=P(a.x+28,a.y+4)
        event(MotionEvent.ACTION_MOVE,partial);SystemClock.sleep(100)
        if(beforeDrop!=null)beforeDrop()
        val b=if(drop=="@gap") {
            val r=eval("""(()=>{const a=document.querySelector('.todo-item[data-id="1"]').getBoundingClientRect(),b=document.querySelector('.todo-item[data-id="2"]').getBoundingClientRect();return [(a.left+a.right)/2,(a.bottom+b.top)/2,devicePixelRatio]})()""") as JSONArray
            val origin=IntArray(2);runner.runOnMainSync{web.getLocationOnScreen(origin)}
            P((origin[0]+r.getDouble(0)*r.getDouble(2)).toFloat(),(origin[1]+r.getDouble(1)*r.getDouble(2)).toFloat())
        } else point(drop)
        for(i in 1..15){val f=i/15f;event(MotionEvent.ACTION_MOVE,P(partial.x+(b.x-partial.x)*f,partial.y+(b.y-partial.y)*f));SystemClock.sleep(20)}
        if(holdTarget>0)SystemClock.sleep(holdTarget)
        if(observeLanding)eval("""window.__splitFrames=[];window.__splitWatching=true;(function sample(){if(!window.__splitWatching)return;const ghost=document.querySelector('.nexa-split-ghost'),dest=document.querySelector('.nexa-split-destination');if(ghost&&dest){const r=ghost.getBoundingClientRect();window.__splitFrames.push({x:r.left,y:r.top,opacity:Number(getComputedStyle(dest).opacity),ghosts:document.querySelectorAll('.nexa-split-ghost').length});}requestAnimationFrame(sample);})();true""")
        event(MotionEvent.ACTION_UP,b)
        SystemClock.sleep(780)
        if(observeLanding){
            eval("window.__splitWatching=false;true")
            val frames=eval("window.__splitFrames") as JSONArray
            check(frames.length()>=2) { "Insufficient real landing samples: $frames" }
            for(i in 0 until frames.length()){
                val f=frames.getJSONObject(i)
                check(f.getDouble("opacity")==0.0 && f.getInt("ghosts")==1) { "Duplicate visible child: $f" }
            }
        }
    }
    private fun setRows(js:String) {
        eval("""todos=$js;pendingTodoTapHolds.clear();localStorage.removeItem(TODO_ORDER_KEY);saveTodos();setTodoFilterTab(document.querySelector('.tab[data-tab="all"]'),{snap:true});render();window.scrollTo(0,0);true""")
        SystemClock.sleep(400)
    }
    private val sourceText=".todo-item[data-id='1'] .todo-subitem[data-sub-id='12'] .todo-subitem__text"
    private fun base():String = """[{id:1,text:'今晚 QA',createdAt:Date.now()+1000,category:'学习',status:'todo',checklistExpanded:true,checklist:[{id:11,text:'第一项',done:false},{id:12,text:'待移动',done:false},{id:13,text:'第三项',done:false}]},{id:2,text:'目标清单 QA',createdAt:Date.now(),category:'学习',status:'todo',checklistExpanded:true,checklist:[{id:21,text:'现有子项',done:false}]}]"""
    fun run():String {
        check(android.os.Build.FINGERPRINT.contains("generic") || android.os.Build.MODEL.contains("sdk",true) || android.os.Build.HARDWARE.contains("ranchu")) { "Emulator only" }
        val activity=runner.startActivitySync(Intent(runner.targetContext,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        val field=MainActivity::class.java.getDeclaredField("webView").apply{isAccessible=true}
        web=field.get(activity) as WebView
        try {
            until("real app ready","!!(window.NexaChecklistSplit && window.NexaShell && window.NexaGuide)",15000)
            eval("NexaGuide.finish(true);NexaShell.navigate('todo');true")
            until("Todo visible","document.body.dataset.nexaPage==='todo'")
            setRows(base())
            // Physical checkbox and single text tap are still disjoint.
            tap(".todo-item[data-id='1'] .todo-subitem[data-sub-id='11'] .todo-subcheck")
            until("checkbox only","todos[0].checklist[0].done && todos[0].checklist.length===3")
            tap(sourceText)
            until("single tap edits","!!editingEl && editingEl.closest('.todo-subitem').dataset.subId==='12'")
            eval("commitEdit();document.activeElement.blur();true");SystemClock.sleep(240)
            // Hold without drag: no business mutation, no text editor.
            var p=point(sourceText);event(MotionEvent.ACTION_DOWN,p);SystemClock.sleep(450);event(MotionEvent.ACTION_UP,p);SystemClock.sleep(750)
            until("stationary hold safe","!editingEl && todos[0].checklist.length===3 && !document.querySelector('.nexa-split-ghost')")
            // Drag one child directly onto the other visible list.
            drag(sourceText,".todo-item[data-id='2'] .todo-item__main",beforeDrop={
                until("ghost without mutation","!!document.querySelector('.nexa-split-ghost') && !document.querySelector('.nexa-split-tray') && todos[0].checklist.length===3")
                runner.uiAutomation.takeScreenshot()?.let { bitmap ->
                    File(runner.targetContext.filesDir,"split-drag.png").outputStream().use{bitmap.compress(Bitmap.CompressFormat.PNG,100,it)}
                    bitmap.recycle()
                }
            },observeLanding=true)
            until("direct move and clean landing","todos.find(t=>t.id===1).checklist.length===2 && todos.find(t=>t.id===2).checklist.map(x=>x.id).join(',')==='21,12' && !document.querySelector('.nexa-split-ghost,.nexa-split-destination')")
            // Release back on original card before commit: cancellation, not split.
            setRows(base())
            drag(sourceText,".todo-item[data-id='1'] .todo-item__main")
            until("return to source cancels","todos.length===2 && todos[0].checklist.length===3 && !document.querySelector('.nexa-split-ghost,.nexa-split-insertion')")
            // Drop into the natural gap; no action tray. Then return it using existing whole-card merge.
            drag(sourceText,"@gap",beforeDrop={until("no tray","!!document.querySelector('.nexa-split-ghost') && !document.querySelector('.nexa-split-tray')")},observeLanding=true)
            until("standalone in natural gap","todos.some(t=>t.id!==1&&t.id!==2&&t.text==='待移动'&&!t.checklist?.length) && todos.find(t=>t.id===1).checklist.length===2 && !document.querySelector('.nexa-split-ghost,.nexa-split-insertion')")
            val detached=(eval("todos.find(t=>t.id!==1&&t.id!==2).id") as Number).toLong()
            until("persistent readback","JSON.stringify(todos)===localStorage.getItem('todo_glass_data')")
            until("placed between cards","[...document.querySelectorAll('.todo-item[data-id]')].map(e=>Number(e.dataset.id)).join(',')==='1,$detached,2'")
            drag(".todo-item[data-id='$detached'] .todo-item__text",".todo-item[data-id='1'] .todo-item__main",holdTarget=430)
            until("drag back into source with original merge","todos.length===2 && todos.find(t=>t.id===1).checklist.length===3 && todos.find(t=>t.id===1).checklist.some(x=>x.text==='待移动')",10000)
            // Old whole-card merge remains physical: single+single, single+checklist, checklist+checklist.
            for(mode in 0..2) {
                val a=if(mode==2) ",checklist:[{id:11,text:'甲',done:false}],checklistExpanded:false" else ""
                val b=if(mode>=1) ",checklist:[{id:21,text:'乙',done:false}],checklistExpanded:false" else ""
                setRows("[{id:1,text:'甲清单',category:'全部',createdAt:Date.now()+1000,status:'todo'$a},{id:2,text:'乙清单',category:'全部',createdAt:Date.now(),status:'todo'$b}]")
                drag(".todo-item[data-id='1'] .todo-item__text",".todo-item[data-id='2'] .todo-item__main",holdTarget=430)
                until("original merge mode $mode","todos.length===1 && todos[0].checklist.length===2 && !document.querySelector('.nexa-reorder-clone')",10000)
            }
            return "PASS: Android real WebView physical touch: checkbox, single-tap edit, stationary hold, real child proxy, direct list move, return to source cancel, natural gap standalone, drag back, order and persistent storage; original three whole-card merges."
        } finally { runner.runOnMainSync { activity.finish() } }
    }
}
