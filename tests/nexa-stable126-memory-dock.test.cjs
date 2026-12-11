const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),M=require('../ui/nexa-agent-memory.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('new conversation retrieves durable preferences and exact request excerpt; disabled memory excludes it',()=>{
 let raw='';const adapter={load:()=>raw,save:v=>{raw=v;return true;}};const first=M.createStore(adapter);first.remember('USER.md','以后背英语按紧急程度排序');first.remember('MEMORY.md','Lunaxy 的代号是晨星');const next=M.createStore(adapter);
 const found=next.recall('请制定背英语计划，Lunaxy 项目如何安排？'),message=M.contextMessage(found);a.match(found.text,/背英语按紧急程度排序/);a.match(found.text,/Lunaxy 的代号是晨星/);a.ok(message.content.endsWith(found.text));a.equal(message.role,'user');
 a.match(j,/memory.recall\(turn.text\)/);a.match(j,/traceMemory\(found\)/);a.match(j,/memoryText:found.text/);a.match(j,/contextMessage\(turn\?\.memoryRecall\);if\(memoryMessage\)context.splice\(1,0,memoryMessage\)/);a.match(j,/messages:\[\.\.\.context,\.\.\.repair\]/);a.match(j,/text.textContent=item.memoryText/);a.match(j,/memoryText:typeof x.memoryText/);
 next.setting('enabled',false);a.equal(M.contextMessage(next.recall('Lunaxy')),null);
});
test('single anchored trace and independently docked confirmation cards',()=>{
 const parent={children:[],append(p){p.parent?.remove(p);this.children.push(p);p.parent=this;},remove(p){this.children=this.children.filter(x=>x!==p);}},dock={...parent,children:[],hidden:true},messages={...parent,children:[]};
 const p={classList:{add(){},remove(){}}};let sync=0;
 const h=new Function('choiceDock','messages','syncLatestButton','scroll','let dockedChoice=null;'+j.slice(j.indexOf(' function dockChoice('),j.indexOf(' const latestButton='))+';return {dockChoice,releaseChoice};')(dock,messages,()=>sync++,()=>{});
 messages.append(p);h.dockChoice(p);a.equal(dock.children[0],p);a.equal(messages.children.length,0);a.equal(dock.hidden,false);h.releaseChoice(p);a.equal(messages.children[0],p);a.equal(dock.children.length,0);a.equal(dock.hidden,true);a.equal(sync,2);
 a.match(j,/inputRow.before\(choiceDock\)/);a.match(j,/sync\(true\);dockChoice\(p\)/);a.match(j,/setBusy\(true,'等待你的确认'\);dockChoice\(p\)/);a.match(j,/releaseChoice\(p\);saveSession\(\);return true/);a.doesNotMatch(j,/d.parentNode===messages&&d!==messages.lastElementChild/);a.match(j,/d.append\(s,body\);messages.append\(d\)/);a.match(c,/nexa-agent-trace\[data-live=true\] .nexa-trace-header .nexa-agent-green-grid i\{animation:nexaTraceGridWave/);a.match(c,/nexa-trace-header \.nexa-agent-green-grid i\{background:#269b61/);a.match(c,/choice-dock\{[^}]*max-height:46%;overflow:hidden/);a.match(c,/choice-scroll\{[^}]*overflow:auto/);a.match(c,/choice-dock \.nexa-agent-confirm-actions\{position:static;flex:0 0 auto;background:transparent/);
 for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
test('actual ordinary-chat request function receives saved cross-session memory, exact audit, and disabled-mode exclusion',async()=>{
 let raw='';const adapter={load:()=>raw,save:s=>{raw=s;return true;}};M.createStore(adapter).remember('USER.md','以后回答先给结论，再给过程');
 const memory=M.createStore(adapter),captured=[],audits=[];
 const source=j.slice(j.indexOf(' async function request(cfg,token)'),j.indexOf(' let lastWriteReceipt=null;'));
 async function run(text){
  const inputMessage={role:'user',content:text},turn={text,inputMessage,memoryRecall:null,modelRound:0,stats:new Map()};
  const env={generation:1,closed:false,aborter:null,turn,history:[inputMessage],memory,NexaAgentMemory:M,boundedHistory:x=>x,boundedContext:(_,x)=>x,snapshotRows:()=>[],systemPrompt:()=> 'fixture system',traceMemory:x=>audits.push(x.text),trace(){},requestProgress(){},requestTrace(){},finishRequestStage(){},NexaAgentClient:{request:async(_,o)=>{captured.push(o.messages);return {text:'{"reply":"测试回复"}'};}},parseReply:JSON.parse,importWriteRequiresSelection:()=>false,pendingOnly:()=>false,discardPreview(){},lastWriteReceipt:null,AbortController:class{constructor(){this.signal={aborted:false};}}};
  const request=new Function(...Object.keys(env),source+';return request;')(...Object.values(env));
  a.deepEqual(await request({name:'agnes',model:'fixture'},1),{reply:'测试回复'});
 }
 await run('怎么提高阅读效率？');a.equal(captured[0].length,3);a.match(captured[0][1].content,/以后回答先给结论，再给过程/);a.ok(captured[0][1].content.endsWith(audits[0]));a.equal(captured[0][2].content,'怎么提高阅读效率？');
 memory.setting('enabled',false);await run('怎么提高阅读效率？');a.equal(captured[1].length,2);a.equal(audits.length,1);a.doesNotMatch(JSON.stringify(captured[1]),/以后回答先给结论/);
});
