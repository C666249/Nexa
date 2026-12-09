package com.nexa.app

import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.net.Uri
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.text.*
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.commonmark.node.*
import org.commonmark.node.Paragraph
import org.commonmark.parser.Parser
import org.commonmark.ext.gfm.strikethrough.Strikethrough
import org.commonmark.ext.gfm.strikethrough.StrikethroughExtension
import org.json.JSONArray
import kotlin.math.abs
import kotlin.math.roundToInt

/** Native Compose rendering, not a WebView HTML renderer. The host owns navigation. */
class AgentRichOverlay(context: Context, private val web: WebView) : FrameLayout(context) {
    private data class Slot(val view: ComposeView, val source: String, var scale: Double, var heightSent: Int = -1, var clipTop: Int = 0, var clipBottom: Int = 0)
    private val slots = linkedMapOf<Int, Slot>()
    private var startEvent: MotionEvent? = null
    private var forwarding = false
    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    init { isClickable = false; clipChildren = true; clipToPadding = true }
    // FrameLayout's default WRAP_CONTENT is capped by the viewport. Measure
    // each bounded message at its actual width and unconstrained document height.
    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        setMeasuredDimension(View.MeasureSpec.getSize(widthMeasureSpec), View.MeasureSpec.getSize(heightMeasureSpec))
        for (slot in slots.values) {
            val v=slot.view
            v.measure(View.MeasureSpec.makeMeasureSpec(v.layoutParams.width.coerceAtLeast(1), View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
        }
    }
    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        for (slot in slots.values) { val v=slot.view;v.layout(0,0,v.measuredWidth,v.measuredHeight) }
    }
    fun clear() { slots.values.forEach { it.view.disposeComposition(); removeView(it.view) }; slots.clear() }
    private fun notifyHeight(id: Int, slot: Slot) {
        val h = slot.view.height
        if (h <= 0) return
        slot.view.clipBounds = Rect(0, slot.clipTop.coerceIn(0,h), slot.view.width, slot.clipBottom.coerceIn(slot.clipTop.coerceIn(0,h),h))
        if (h != slot.heightSent) {
            slot.heightSent = h
            web.evaluateJavascript("window.__nexaRichMeasured && window.__nexaRichMeasured(${id},${h/slot.scale});", null)
        }
    }
    fun update(payload: String) {
        val array = try { JSONArray(payload) } catch (_: Exception) { return }
        val keep = mutableSetOf<Int>()
        for (i in 0 until minOf(array.length(),12)) {
            val item = array.optJSONObject(i) ?: continue
            val id = item.optInt("id"); val raw = item.optString("text")
            val scale = item.optDouble("scale",1.0).coerceIn(0.5,8.0)
            fun px(key: String) = (item.optDouble(key,0.0)*scale).roundToInt()
            val w = px("width").coerceIn(1,maxOf(1,width))
            if (id <= 0 || raw.length > 12000) continue
            keep.add(id)
            var slot = slots[id]
            if (slot == null || slot.source != raw) {
                if (slot != null) { slot.view.disposeComposition(); removeView(slot.view) }
                val view = ComposeView(context)
                view.setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindow)
                val created = Slot(view,raw,scale)
                slots[id] = created; slot = created
                view.setContent { AgentMarkdown(raw, { url ->
                    val uri = Uri.parse(url)
                    if (uri.scheme == "http" || uri.scheme == "https") try { context.startActivity(Intent(Intent.ACTION_VIEW,uri)) } catch (_: Exception) {}
                }, { web.evaluateJavascript("window.__nexaRichMenu && window.__nexaRichMenu($id);",null) }) }
                view.addOnLayoutChangeListener { _,_,_,_,_,_,_,_,_ -> notifyHeight(id,created) }
                addView(view,LayoutParams(w,LayoutParams.WRAP_CONTENT))
            }
            val current = slot ?: continue
            current.scale = scale; current.clipTop = px("clipTop"); current.clipBottom = px("clipBottom")
            val v = current.view; val lp = v.layoutParams as LayoutParams
            if (lp.width != w) { lp.width=w; current.heightSent=-1;v.layoutParams=lp }
            v.translationX=px("x").toFloat();v.translationY=px("y").toFloat()
            notifyHeight(id,current)
        }
        for (id in slots.keys.toList()) if (id !in keep) { val s=slots.remove(id)!!;s.view.disposeComposition();removeView(s.view) }
    }
    // Hand vertical drags back to the existing WebView scroll owner; horizontal
    // code-block scrolling and real link taps remain native.
    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        when(event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val inVisibleSlot=slots.values.any { s ->
                    val v=s.view;val x=event.x-v.translationX;val y=event.y-v.translationY
                    x>=0 && x<v.width && y>=s.clipTop && y<minOf(s.clipBottom,v.height)
                }
                if(!inVisibleSlot)return false
                startEvent?.recycle();startEvent=MotionEvent.obtain(event);forwarding=false
                val handled=super.dispatchTouchEvent(event);if(!handled){startEvent?.recycle();startEvent=null};return handled }
            MotionEvent.ACTION_MOVE -> {
                val start=startEvent
                if (!forwarding && start!=null && abs(event.y-start.y)>slop && abs(event.y-start.y)>abs(event.x-start.x)) {
                    val cancel=MotionEvent.obtain(event);cancel.action=MotionEvent.ACTION_CANCEL;super.dispatchTouchEvent(cancel);cancel.recycle()
                    web.dispatchTouchEvent(start);forwarding=true
                }
                return if(forwarding) web.dispatchTouchEvent(event) else super.dispatchTouchEvent(event)
            }
            MotionEvent.ACTION_UP,MotionEvent.ACTION_CANCEL -> {
                val handled=if(forwarding)web.dispatchTouchEvent(event) else super.dispatchTouchEvent(event)
                startEvent?.recycle();startEvent=null;forwarding=false;return handled
            }
        }
        return if(forwarding)web.dispatchTouchEvent(event) else super.dispatchTouchEvent(event)
    }
}
private val markdownParser=Parser.builder().extensions(listOf(StrikethroughExtension.create())).build()
private val ink=Color(0xff514659)
private val muted=Color(0xff776b80)
private val soft=Color(0xffeee8f2)
private fun children(node: Node): List<Node> {val out=mutableListOf<Node>();var n:Node?=node.firstChild;while(n!=null){out.add(n);n=n.next};return out}
private fun safeLink(raw:String):String?=try{val u=Uri.parse(raw);if(u.scheme=="http"||u.scheme=="https")raw else null}catch(_:Exception){null}
private fun AnnotatedString.Builder.inline(node:Node,onLink:(String)->Unit) {
    when(node){
        is Text -> append(node.literal)
        is SoftLineBreak -> append(" ")
        is HardLineBreak -> append("\n")
        is StrongEmphasis -> withStyle(SpanStyle(fontWeight=FontWeight.Bold)){children(node).forEach{inline(it,onLink)}}
        is Emphasis -> withStyle(SpanStyle(fontStyle=FontStyle.Italic)){children(node).forEach{inline(it,onLink)}}
        is Strikethrough -> withStyle(SpanStyle(textDecoration=TextDecoration.LineThrough)){children(node).forEach{inline(it,onLink)}}
        is Code -> withStyle(SpanStyle(fontFamily=FontFamily.Monospace,background=soft)){append(node.literal)}
        is Link -> {
            val url=safeLink(node.destination)
            if(url==null)children(node).forEach{inline(it,onLink)}
            else { pushLink(LinkAnnotation.Url(url,TextLinkStyles(style=SpanStyle(color=Color(0xff77628e),textDecoration=TextDecoration.Underline)),LinkInteractionListener{onLink(url)}));children(node).forEach{inline(it,onLink)};pop() }
        }
        is HtmlInline -> append(node.literal) // literal text, never executable markup
        else -> children(node).forEach{inline(it,onLink)}
    }
}
@Composable fun AgentMarkdown(source:String,onLink:(String)->Unit,onHold:()->Unit={}) {
    val doc=remember(source){markdownParser.parse(source)}
    Column(Modifier.fillMaxWidth().pointerInput(source){detectTapGestures(onLongPress={onHold()})},verticalArrangement=Arrangement.spacedBy(7.dp)) {
        children(doc).forEach{MarkdownBlock(it,onLink)}
    }
}
@Composable private fun MarkdownBlock(node:Node,onLink:(String)->Unit) {
    when(node){
        is Heading -> {val size=(22-node.level*1.5f).coerceAtLeast(14f);BasicText(buildAnnotatedString{children(node).forEach{inline(it,onLink)}},style=TextStyle(color=ink,fontSize=size.sp,lineHeight=(size+6).sp,fontWeight=FontWeight.Bold))}
        is Paragraph -> BasicText(buildAnnotatedString{children(node).forEach{inline(it,onLink)}},style=TextStyle(color=ink,fontSize=14.sp,lineHeight=22.sp))
        is BulletList,is OrderedList -> Column(verticalArrangement=Arrangement.spacedBy(5.dp)){
            val start=(node as? OrderedList)?.markerStartNumber?:1
            children(node).forEachIndexed{index,item->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(7.dp)){
                BasicText(if(node is OrderedList)"${start+index}." else "•",style=TextStyle(color=ink,fontSize=14.sp,lineHeight=22.sp))
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)){children(item).forEach{MarkdownBlock(it,onLink)}}
            }}
        }
        is BlockQuote -> Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
            Box(Modifier.width(3.dp).height(25.dp).background(Color(0xffc6bbc8)))
            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(5.dp)){children(node).forEach{MarkdownBlock(it,onLink)}}
        }
        is FencedCodeBlock,is IndentedCodeBlock -> {
            val code=if(node is FencedCodeBlock)node.literal else (node as IndentedCodeBlock).literal
            Box(Modifier.fillMaxWidth().background(soft).padding(8.dp).horizontalScroll(rememberScrollState())){BasicText(code.trimEnd(),style=TextStyle(color=ink,fontFamily=FontFamily.Monospace,fontSize=12.sp,lineHeight=18.sp),softWrap=false)}
        }
        is ThematicBreak -> Box(Modifier.fillMaxWidth().height(1.dp).background(Color(0xffdcd3df)))
        is HtmlBlock -> BasicText(node.literal,style=TextStyle(color=muted,fontSize=13.sp))
        else -> Column(verticalArrangement=Arrangement.spacedBy(5.dp)){children(node).forEach{MarkdownBlock(it,onLink)}}
    }
}
