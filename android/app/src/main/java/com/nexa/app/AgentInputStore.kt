package com.nexa.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import android.util.AtomicFile
import android.util.Base64
import android.util.Xml
import org.json.JSONArray
import org.json.JSONObject
import org.xmlpull.v1.XmlPullParser
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.util.zip.ZipFile

/** Explicitly picked files only. Bounded local parsing; never upload or execute here. */
internal class AgentInputStore(private val context: Context) {
    private val maxFile = 24L * 1024 * 1024
    private fun readBounded(input: InputStream, max: Int): ByteArray {
        val out = ByteArrayOutputStream()
        val buf = ByteArray(8192)
        while (true) {
            val n = input.read(buf)
            if (n < 0) break
            require(out.size() + n <= max) { "文件或解压正文过大" }
            out.write(buf, 0, n)
        }
        return out.toByteArray()
    }
    private fun image(bitmap: Bitmap): String {
        val out = ByteArrayOutputStream()
        require(bitmap.compress(Bitmap.CompressFormat.JPEG, 82, out)) { "图片编码失败" }
        require(out.size() <= 2_000_000) { "图片太大，请裁剪后重试" }
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
    fun page(file: File, index: Int, maxSide: Int = 1600): JSONObject {
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
            PdfRenderer(fd).use { pdf ->
                require(index in 0 until pdf.pageCount) { "页码无效" }
                pdf.openPage(index).use { p ->
                    val scale = maxSide.toFloat() / maxOf(p.width, p.height).coerceAtLeast(1)
                    val b = Bitmap.createBitmap((p.width * scale).toInt().coerceAtLeast(1), (p.height * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
                    try {
                        b.eraseColor(Color.WHITE)
                        p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        return JSONObject().put("ok",true).put("page",index).put("pages",pdf.pageCount).put("url",image(b))
                    } finally { b.recycle() }
                }
            }
        }
    }
    private fun xmlText(bytes: ByteArray): String {
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, true)
        parser.setInput(bytes.inputStream(), "UTF-8")
        val out = StringBuilder()
        var capture = false
        while (parser.eventType != XmlPullParser.END_DOCUMENT && out.length < 48000) {
            when(parser.eventType) {
                XmlPullParser.START_TAG -> if (parser.name == "t") capture = true
                XmlPullParser.TEXT -> if (capture) out.append(parser.text)
                XmlPullParser.END_TAG -> { if(parser.name=="t") capture=false; if(parser.name in listOf("p","tr")) out.append('\n') }
                XmlPullParser.DOCDECL -> error("不支持带外部实体的文档")
            }
            parser.next()
        }
        return out.toString().take(48000)
    }
    private fun office(file: File, ext: String): String {
        ZipFile(file).use { z ->
            val names = if(ext=="docx") listOf("word/document.xml") else z.entries().asSequence().map{it.name}.filter{it.matches(Regex("ppt/slides/slide[0-9]+\\.xml"))}.sortedBy{it.substringAfter("slide").substringBefore(".").toIntOrNull() ?: 0}.take(80).toList()
            val result=StringBuilder()
            for (name in names) {
                val e=z.getEntry(name)?:continue
                val content=z.getInputStream(e).use{xmlText(readBounded(it,2_000_000))}
                if(ext=="pptx")result.append("\n[").append(name.substringAfterLast('/')).append("]\n")
                result.append(content).append('\n')
                if(result.length>=48000)break
            }
            return result.toString().take(48000).trim()
        }
    }
    fun read(uri: Uri): JSONObject {
        val resolver=context.contentResolver
        val name=resolver.query(uri,arrayOf(OpenableColumns.DISPLAY_NAME),null,null,null)?.use{if(it.moveToFirst())it.getString(0) else null}?.take(180) ?: "附件"
        val mime=resolver.getType(uri).orEmpty()
        val ext=name.substringAfterLast('.', "").lowercase()
        val f=File.createTempFile("agent_pick_", ".tmp", context.cacheDir)
        try {
            resolver.openInputStream(uri)?.use { src ->
                f.outputStream().use { dst ->
                    val buf=ByteArray(8192); var size=0L
                    while(true){val n=src.read(buf);if(n<0)break;size+=n;require(size<=maxFile){"单个附件不能超过24 MB"};dst.write(buf,0,n)}
                }
            } ?: error("无法读取附件")
            val obj=JSONObject().put("ok",true).put("name",name).put("size",f.length())
            if(mime.startsWith("image/") || ext in listOf("jpg","jpeg","png","webp","gif","heic")){
                val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeFile(f.path,bounds)
                require(bounds.outWidth>0&&bounds.outHeight>0){"无法解码图片"}
                var sample=1;while(maxOf(bounds.outWidth,bounds.outHeight)/sample>2000)sample*=2
                val b=BitmapFactory.decodeFile(f.path,BitmapFactory.Options().apply{inSampleSize=sample})?:error("无法解码图片")
                try{return obj.put("images",JSONArray().put(image(b))).put("note","静态图像，已适度压缩")}finally{b.recycle()}
            }
            if(ext=="pdf"||mime=="application/pdf"){
                val first=page(f,0);val total=first.getInt("pages");val images=JSONArray().put(first.getString("url"))
                for(i in 1 until minOf(total,3))images.put(page(f,i).getString("url"))
                return obj.put("images",images).put("note","PDF 页面图像：前 "+minOf(total,3)+" / "+total+" 页；超出部分未发送")
            }
            val text=when(ext){
                "docx","pptx"->office(f,ext)
                "txt","md","csv","json","log","xml","html","htm","js","kt","py","java","css"->f.inputStream().use{readBounded(it,1_000_000).toString(Charsets.UTF_8)}
                else->error("该格式暂未支持；请转为 PDF、DOCX、PPTX 或文本")
            }
            require(text.isNotBlank()){"没有提取到可读正文"}
            return obj.put("text",text.take(48000)).put("note",if(ext=="docx"||ext=="pptx")"本地提取正文，不含图表及完整排版，最多48000字符" else if(text.length>48000)"正文仅前48000字符" else "本地文本")
        } finally {f.delete()}
    }
}

/** Atomic private history snapshot; legacy WebView storage is retained for migration fallback. */
internal class AgentHistoryStore(context: Context, name: String = "agent_history_v2.json") {
    private val file=AtomicFile(File(context.filesDir,name))
    @Synchronized fun load(): String = try { val bytes=file.readFully();require(bytes.size<=24_000_000);String(bytes,Charsets.UTF_8) } catch (_:java.io.FileNotFoundException) { if(file.baseFile.exists()||File(file.baseFile.path+".bak").exists()) "!" else "" } catch (_:Exception) { "!" }
    @Synchronized fun save(raw: String): Boolean {
        val bytes=raw.toByteArray(Charsets.UTF_8)
        if(bytes.size>24_000_000)return false
        try { JSONArray(raw) } catch(_:Exception){return false}
        val stream=try{file.startWrite()}catch(_:Exception){return false}
        return try {stream.write(bytes);file.finishWrite(stream);true}catch(_:Exception){file.failWrite(stream);false}
    }
}
