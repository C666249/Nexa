package com.nexa.app

import android.content.Context
import android.util.AtomicFile
import org.json.JSONObject
import java.io.File

/** Independent private workspace; atomic writes preserve the previous revision on failure. */
class AgentMemoryStore(context: Context) {
    private val file = AtomicFile(File(context.filesDir, "nexa_agent_memory_v1.json"))
    private val names = listOf("AGENT.md","USER.md","MEMORY.md","CONTEXT.md","SKILLS.md")
    @Synchronized fun load(): String {
        return try {
            file.openRead().use { input -> input.readBytes().toString(Charsets.UTF_8) }
        } catch (e: java.io.FileNotFoundException) {
            if (!file.baseFile.exists()) "" else "{invalid"
        } catch (_: Exception) { "{invalid" }
    }
    @Synchronized fun save(raw: String): Boolean {
        if (raw.length > 160000) return false
        try {
            val data = JSONObject(raw)
            if (data.getInt("version") != 1) return false
            data.getBoolean("enabled"); data.getBoolean("suggest")
            val docs = data.getJSONObject("docs")
            for (name in names) if (docs.getString(name).length > 16000) return false
            if (data.getJSONArray("pending").length() > 80) return false
            val out = file.startWrite()
            try {
                out.write(raw.toByteArray(Charsets.UTF_8))
                file.finishWrite(out)
                return true
            } catch (_: Exception) {
                file.failWrite(out)
                return false
            }
        } catch (_: Exception) { return false }
    }
}
