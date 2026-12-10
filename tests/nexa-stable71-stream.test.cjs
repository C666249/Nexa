const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),C=require('../ui/nexa-agent-client.js'),O=require('../ui/nexa-agent-output.js');
test('reply prefix never exposes tool arguments and decodes partial escapes',()=>{
 a.equal(C.replyPrefix('{"reply":"你好\\n世界'), '你好\n世界');a.equal(C.replyPrefix('{"reply":"中文\\u4e'), '中文');a.equal(C.replyPrefix('{"tool":"search_notes","args":{"reply":"secret"}}'),'');a.equal(C.replyPrefix('{"reply":"\\ud83d'),'');
});
test('real UTF8 SSE split across packets yields content only',async()=>{
 const source='data: '+JSON.stringify({choices:[{delta:{reasoning_content:'hidden'}}]})+'\r\n\r\ndata: '+JSON.stringify({choices:[{delta:{content:'{"reply":"你好"}}'}}]})+'\n\ndata: [DONE]\n\n';
 const bytes=new TextEncoder().encode(source),parts=[];for(let i=0;i<bytes.length;i+=3)parts.push(bytes.slice(i,i+3));let pos=0,seen=[];
 const reader={read:async()=>pos<parts.length?{done:false,value:parts[pos++]}:{done:true},cancel:async()=>{}};
 const result=await C.decodeStream({body:{getReader:()=>reader}},{onDelta:x=>seen.push(x)},()=>{});
 a.equal(result,'{"reply":"你好"}}');a.equal(seen.length,1);a.ok(!result.includes('hidden'));
});
test('local shortcut, green nine-cell activity loader and IME single owner are wired',()=>{
 a.deepEqual(O.statsIntent('统计笔记使用'),{period:'today'});
 const j=fs.readFileSync('ui/nexa-agent.js','utf8'),r=fs.readFileSync('ui/nexa-agent-rich.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8'),k=fs.readFileSync('android/app/src/main/java/com/nexa/app/MainActivity.kt','utf8');
 a.match(j,/stream:true/);a.match(j,/grid\.className='fmv-agent-grid nexa-agent-green-grid'/);a.match(j,/dot\.style\.setProperty\('--step',String\(i\)\)/);a.match(j,/statusNode=d\.querySelector\('summary'\)/);a.match(j,/pendingOnly\(v.reply\)/);a.match(r,/imeMoving/);a.match(h,/NexaAgentRich\?\.imeStart/);a.match(k,/agentRich\.visibility = android\.view\.View\.INVISIBLE/);
});
