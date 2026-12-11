const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),M=require('../ui/nexa-agent-memory.js'),Core=require('../ui/nexa-agent-core.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8');
function store(){let raw='';return M.createStore({load:()=>raw,save:x=>{raw=x;return true;}});}
test('complex analysis vs local overview; validated paging and permission',()=>{
 a.equal(M.analysisIntent('我现在记忆空间里有啥'),false);a.equal(M.analysisIntent('根据 USER.md 分析我的学习习惯'),true);
 a.deepEqual(Core.parseReply('{"tool":"memory_read","args":{"file":"USER.md"}}'),{tool:'memory_read',args:{file:'USER.md',offset:0}});
 a.throws(()=>Core.validate('memory_read',{file:'../../secret'}));a.throws(()=>Core.validate('memory_read',{file:'USER.md',offset:-1}));
 const m=store();m.remember('USER.md','晨间背英语');const e=M.createEvidence(m,0);a.equal(e.inventory().files.length,5);a.equal(e.message(),null);const r=e.read('USER.md');a.equal(r.ok,true);a.match(e.message().content,/晨间背英语/);a.equal(r.next_offset,null);a.equal(e.read('USER.md').ok,false);a.deepEqual(e.sources(),['USER.md']);a.equal(e.limited(),false);
 m.setting('enabled',false);a.throws(()=>e.read('MEMORY.md'));a.throws(()=>e.inventory());a.throws(()=>e.message());
});
test('real bounded evidence, sequential offsets, partial and raw text retained',()=>{
 const m=store();m.edit('USER.md',Array.from({length:220},(_,i)=>'第'+i+'条习惯：'+('学习复习'.repeat(10))).join('\n'));
 const e=M.createEvidence(m,6500);const r=e.read('USER.md');a.ok(r.next_offset>0);a.equal(e.read('USER.md',0).ok,false);const r2=e.read('USER.md',r.next_offset);a.equal(r2.ok,true);a.equal(e.remaining(),0);a.equal(e.limited(),true);
 a.equal(e.read('MEMORY.md').ok,false);const s=e.message().content,pages=JSON.parse(s.slice(s.indexOf('\n')+1));a.equal(pages.map(x=>x.content).join(''),m.snapshot().docs['USER.md'].slice(0,5500));a.equal(pages.reduce((n,p)=>n+p.content.length,0),5500);a.deepEqual(e.sources(),['USER.md']);
});
test('actual tool loop reads then requests analysis then appends real sources after reply',async()=>{
 const m=store();m.remember('USER.md','每天早上背英语');m.remember('SKILLS.md','错词第二天复习');
 const turn={memoryNeedsRead:true,memoryRecall:{text:'原始偏好'},success:0,stats:new Map(),reads:new Map(),writes:new Set()},history=[],events=[],captured=[];
 const responses=[{tool:'memory_read',args:{file:'USER.md',offset:0}},{tool:'memory_manage',args:{action:'read',file:'SKILLS.md'}},{reply:'**学习习惯**：每天早上背英语，次日复习错词。'}];
 const env={turn,history,memory:m,NexaAgentMemory:M,generation:1,closed:false,lastWriteReceipt:null,request:async()=>{captured.push(turn.memoryAnalysis?.message()?.content||'');return responses.shift();},setBusy:(on)=>events.push(['busy',on]),own:(o,k)=>Object.hasOwn(o,k),humanReply:s=>s,pendingOnly:()=>false,beginTool:()=>()=>{},recordResult:(n,r)=>events.push(['receipt',n,r]),discardPreview(){},bubble:(_,s)=>events.push(['reply',s]),memoryListPanel:(files,source)=>events.push(['sources',files,source]),trace(){}};
 const src=j.slice(j.indexOf(' async function loop('),j.indexOf(' function switchProvider('))+'\n'+j.slice(j.indexOf(' function memoryAnalysisRead('),j.indexOf(' function runMemoryCommand('));
 const loop=new Function(...Object.keys(env),src+';return loop;')(...Object.values(env));await loop({},1);
 a.equal(captured.length,3);a.match(captured[1],/每天早上背英语/);a.match(captured[2],/错词第二天复习/);
 const reply=events.findIndex(e=>e[0]==='reply'),sources=events.findIndex(e=>e[0]==='sources');a.ok(reply>=0&&sources>reply);a.deepEqual(events[sources],['sources',['USER.md','SKILLS.md'],true]);a.equal(events.filter(e=>e[0]==='receipt').length,2);a.ok(events.filter(e=>e[0]==='receipt').every(e=>!Object.hasOwn(e[2],'content')));
 a.match(j,/turn\?\.memoryAnalysis\?\.message\(\)/);a.match(j,/context.splice\(memoryMessage\?2:1,0,evidenceMessage\)/);
 for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa-agent-core.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});