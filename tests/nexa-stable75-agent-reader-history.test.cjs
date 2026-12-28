const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('reader uses sanitized prose and explicit file operations',()=>{
 assert.match(a,/NexaAgentRich\.preview\(readerBody,content\)/);
 assert.match(a,/fileIconButton\('preview','预览',\(\)=>openReader\(meta\)\)/);
 assert.match(a,/fileIconButton\('share','分享',\(\)=>fileAction\(meta,'share'\)\)/);
 assert.match(a,/fileIconButton\('save','下载',\(\)=>fileAction\(meta,'save'\)\)/);
 assert.match(a,/正文预览 · 导出后的分页、版式可能不同/);
 assert.match(a,/readerBody\.replaceChildren\(\)/);
 assert.doesNotThrow(()=>new Function(a));
});
test('history is local semantic data and does not reexecute writes',()=>{
 const s=a.slice(a.indexOf('function restoreRows'),a.indexOf('const drawerLayer'));
 assert.doesNotMatch(s,/runtime\.execute|innerHTML|createAgentFile/);
 assert.match(a,/HISTORY_KEY='nexa_agent_conversations_v1'/);
 assert.match(a,/MAX_SESSIONS=500/);
 assert.match(a,/executionLocked=\(\)=>busy\|\|!!pending\|\|fileCallbacks\.size>0/);assert.match(a,/if\(executionLocked\(\)\)\{openBrowse\(id,query\);return;\}/);
 assert.match(a,/dx>Math\.abs\(dy\)\*1\.35/);
 assert.match(a,/\.nexa-agent-page-viewport,\.ai-chat__suggestions/);
});
test('sheet resizes in place with bounded velocity and double-tap',()=>{
 const s=a.slice(a.indexOf('function availableHeight'),a.indexOf('let readerOpen'));
 assert.match(s,/now-lastGrabTap<320/);assert.match(s,/clamp\(v\*42,-32,32\)/);
 assert.match(s,/setSheetHeight\(target,false\)/);
 assert.doesNotMatch(s,/replaceChildren|innerHTML|location\.reload/);
 assert.match(c,/height:min\(var\(--agent-preferred-height,78vh\),var\(--ai-available-height\)\)/);
});
