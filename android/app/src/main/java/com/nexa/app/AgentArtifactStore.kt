package com.nexa.app

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.Base64
import org.commonmark.node.*
import org.commonmark.parser.Parser
import org.commonmark.renderer.html.HtmlRenderer
import org.commonmark.ext.gfm.strikethrough.StrikethroughExtension
import org.json.JSONObject
import org.json.JSONTokener
import java.io.File
import java.util.UUID
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** Local artifact factory. No Python, external server, or executable model code. */
class AgentArtifactStore(context: Context) {
    private val root = File(context.filesDir,"agent_exports")
    private val types = mapOf("docx" to "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pdf" to "application/pdf", "html" to "text/html", "md" to "text/markdown", "json" to "application/json",
        "txt" to "text/plain", "csv" to "text/csv", "png" to "image/png")
    private val parser = Parser.builder().extensions(listOf(StrikethroughExtension.create())).build()
    fun mime(file:File)=types[file.extension] ?: "application/octet-stream"
    private fun safeTitle(s:String):String=s.take(100).map{if(it.code<32||it in "\\/:*?\"<>|"||it.code==127)'_' else it}.joinToString("").trim().trim('.').ifBlank{"Nexa报告"}
    fun lookup(id:String):File? {
        if(!id.matches(Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")))return null
        val folder=File(root,id);val file=folder.listFiles()?.singleOrNull()?:return null
        return file.takeIf{it.isFile&&it.canonicalFile.parentFile==folder.canonicalFile&&folder.canonicalFile.parentFile==root.canonicalFile&&types.containsKey(it.extension)}
    }
    @Synchronized fun create(payload:String):JSONObject {
        require(payload.length<=3_000_000){"文件请求过大"}
        val spec=JSONObject(payload);val format=spec.getString("format");require(types.containsKey(format)){"不支持的格式"}
        val original=safeTitle(spec.getString("title"));val title=original.removeSuffix("."+format).ifBlank{"Nexa报告"};val content=spec.getString("content")
        require(content.isNotBlank()&&content.length<=(when(format){"png"->2_800_000;"csv"->200_000;else->24000})){"内容为空或超限"}
        root.mkdirs()
        require((root.listFiles()?.size?:0)<200&&root.walkTopDown().filter{it.isFile}.sumOf{it.length()}<100L*1024*1024){"导出目录已达到容量上限"}
        val id=UUID.randomUUID().toString();val dir=File(root,id);require(dir.mkdir()){"无法创建文件夹"};val file=File(dir,title+"."+format)
        try {
            when(format){
                "docx"->docx(file,content)
                "pdf"->pdf(file,content)
                "html"->{
                    val body=HtmlRenderer.builder().extensions(listOf(StrikethroughExtension.create())).escapeHtml(true).sanitizeUrls(true).build().render(parser.parse(content))
                    file.writeText("<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; base-uri 'none'; form-action 'none'\"><title>"+xml(title)+"</title><style>body{font:16px/1.7 system-ui,sans-serif;max-width:760px;padding:28px;margin:auto;color:#292631}pre{white-space:pre-wrap;background:#f2eef4;padding:12px}blockquote{border-left:3px solid #b8a5c6;padding-left:12px;color:#655374}a{color:#695782}</style><body>"+body+"</body></html>")
                }
                "json"->{val tok=JSONTokener(content);val value=tok.nextValue();require(value is JSONObject||value is org.json.JSONArray){"JSON 必须是对象或数组"};require(tok.nextClean()=='\u0000'){"JSON 内容无效"};file.writeText(if(value is JSONObject)value.toString(2) else (value as org.json.JSONArray).toString(2))}
                "csv"->file.writeText("\uFEFF"+content)
                "png"->{val bytes=Base64.decode(content,Base64.DEFAULT);require(bytes.size in 8..2_100_000&&bytes.copyOfRange(0,8).contentEquals(byteArrayOf(-119,80,78,71,13,10,26,10))){"PNG 数据无效"};val opts=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(bytes,0,bytes.size,opts);require(opts.outWidth>0&&opts.outHeight>0&&opts.outWidth.toLong()*opts.outHeight<=4_000_000){"PNG 尺寸无效"};file.writeBytes(bytes)}
                else->file.writeText(content)
            }
            require(file.length()>0){"文件内容为空"}
            return JSONObject().put("ok",true).put("id",id).put("name",file.name).put("format",format).put("size",file.length())
        }catch(e:Exception){dir.deleteRecursively();throw e}
    }
    private data class Run(val text:String,val bold:Boolean=false,val italic:Boolean=false,val strike:Boolean=false,val code:Boolean=false)
    private data class Para(val runs:List<Run>,val level:Int=0,val code:Boolean=false)
    private fun children(node:Node):List<Node>{val a=mutableListOf<Node>();var n:Node?=node.firstChild;while(n!=null){a.add(n);n=n.next};return a}
    private fun inline(node:Node,b:Boolean=false,i:Boolean=false,s:Boolean=false):List<Run> = when(node){
        is Text->listOf(Run(node.literal,b,i,s))
        is Code->listOf(Run(node.literal,b,i,s,true))
        is SoftLineBreak,is HardLineBreak->listOf(Run(" ",b,i,s))
        is StrongEmphasis->children(node).flatMap{inline(it,true,i,s)}
        is Emphasis->children(node).flatMap{inline(it,b,true,s)}
        is org.commonmark.ext.gfm.strikethrough.Strikethrough->children(node).flatMap{inline(it,b,i,true)}
        is Link->children(node).flatMap{inline(it,b,i,s)}+Run(" ("+node.destination+")",b,i,s)
        is HtmlInline->listOf(Run(node.literal,b,i,s))
        else->children(node).flatMap{inline(it,b,i,s)}
    }
    private fun paragraphs(source:String):List<Para>{
        val out=mutableListOf<Para>()
        fun walk(node:Node,prefix:String=""){
            when(node){
                is Heading->out.add(Para(listOf(Run(prefix))+children(node).flatMap{inline(it,true)},node.level))
                is Paragraph->out.add(Para(listOf(Run(prefix))+children(node).flatMap{inline(it)}))
                is BulletList,is OrderedList->{val start=(node as? OrderedList)?.markerStartNumber?:1;children(node).forEachIndexed{idx,item->children(item).forEachIndexed{j,ch->walk(ch,prefix+if(j==0){if(node is OrderedList)(start+idx).toString()+". " else "• "}else "  ")}}}
                is BlockQuote->children(node).forEach{walk(it,prefix+"│ ")}
                is FencedCodeBlock,is IndentedCodeBlock->{val raw=if(node is FencedCodeBlock)node.literal else (node as IndentedCodeBlock).literal;raw.trimEnd().split('\n').forEach{out.add(Para(listOf(Run(it,code=true)),code=true))}}
                is ThematicBreak->out.add(Para(listOf(Run("────────────"))))
                is HtmlBlock->out.add(Para(listOf(Run(node.literal))))
                else->children(node).forEach{walk(it,prefix)}
            }
        }
        walk(parser.parse(source));return out.ifEmpty{listOf(Para(listOf(Run(source))))}
    }
    private fun xml(s:String):String=buildString{for(c in s){if(c.code<32&&c!='\n'&&c!='\t'&&c!='\r')continue;append(when(c){'&'->"&amp;";'<'->"&lt;";'>'->"&gt;";'"'->"&quot;";else->c.toString()})}}
    private fun docx(file:File,source:String){
        val body=paragraphs(source).joinToString(""){p->
            val size=if(p.level>0) (38-p.level*3).coerceAtLeast(24) else if(p.code)20 else 23
            "<w:p><w:pPr><w:spacing w:after=\"100\" w:line=\"320\" w:lineRule=\"auto\"/>"+(if(p.level>0)"<w:outlineLvl w:val=\""+(p.level-1)+"\"/>" else "")+"</w:pPr>"+p.runs.joinToString(""){r->
                "<w:r><w:rPr><w:rFonts w:ascii=\""+(if(r.code)"Consolas" else "Calibri")+"\" w:eastAsia=\"Microsoft YaHei\"/><w:sz w:val=\""+size+"\"/>"+(if(r.bold||p.level>0)"<w:b/>" else "")+(if(r.italic)"<w:i/>" else "")+(if(r.strike)"<w:strike/>" else "")+"</w:rPr>"+r.text.split('\n').joinToString("<w:br/>"){"<w:t xml:space=\"preserve\">"+xml(it)+"</w:t>"}+"</w:r>"
            }+"</w:p>"
        }
        val doc="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>"+body+"<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1134\" w:right=\"1134\" w:bottom=\"1134\" w:left=\"1134\" w:header=\"0\" w:footer=\"0\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>"
        ZipOutputStream(file.outputStream()).use{zip->
            fun entry(name:String,data:String){zip.putNextEntry(ZipEntry(name));zip.write(data.toByteArray(Charsets.UTF_8));zip.closeEntry()}
            entry("[Content_Types].xml","<?xml version=\"1.0\" encoding=\"UTF-8\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/></Types>")
            entry("_rels/.rels","<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>")
            entry("word/document.xml",doc)
        }
    }
    private fun pdf(file:File,source:String){
        val doc=PdfDocument();val w=595;val h=842;val margin=42;var number=1;var page=doc.startPage(PdfDocument.PageInfo.Builder(w,h,number).create());var y=margin
        try{
            for(p in paragraphs(source)){
                val paint=TextPaint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply{color=Color.rgb(42,38,47);textSize=if(p.level>0)(21-p.level).coerceAtLeast(14).toFloat() else if(p.code)10f else 12f;typeface=if(p.code)Typeface.MONOSPACE else Typeface.create(Typeface.DEFAULT,if(p.level>0)Typeface.BOLD else Typeface.NORMAL)}
                val text=p.runs.joinToString(""){it.text}.ifEmpty{" "}
                val layout=StaticLayout.Builder.obtain(text,0,text.length,paint,w-margin*2).setAlignment(Layout.Alignment.ALIGN_NORMAL).setLineSpacing(3f,1f).setIncludePad(false).build()
                var line=0
                while(line<layout.lineCount){
                    if(y+layout.getLineBottom(line)-layout.getLineTop(line)>h-margin){doc.finishPage(page);page=doc.startPage(PdfDocument.PageInfo.Builder(w,h,++number).create());y=margin}
                    val first=line;val top=layout.getLineTop(first)
                    while(line<layout.lineCount&&y+layout.getLineBottom(line)-top<=h-margin)line++
                    if(line==first)line++
                    val height=layout.getLineBottom(line-1)-top;val canvas=page.canvas;canvas.save();canvas.clipRect(margin,y,w-margin,y+height);canvas.translate(margin.toFloat(),(y-top).toFloat());layout.draw(canvas);canvas.restore();y+=height+7
                }
            }
            doc.finishPage(page);file.outputStream().use{doc.writeTo(it)}
        }finally{doc.close()}
    }
}
