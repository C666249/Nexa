const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../ui/nexa-agent-memory.js');
const C=require('../ui/nexa-agent-core.js');
const fs=require('node:fs'),js=fs.readFileSync('ui/nexa-agent.js','utf8');
function source(from,to){
 const start=js.indexOf(from),end=js.indexOf(to,start+1);
 assert.ok(start>=0&&end>start,'missing production segment: '+from);
 return js.slice(start,end);
}
function fixture(){
 let raw='';const changed=[];
 const db={load:()=>raw,save:x=>{raw=x;return true;},changed:(...args)=>changed.push(args)};
 return {m:M.createStore(db),changed,db,reopen:()=>M.createStore(db)};
}
// Exercise the same request, parse, loop, result compaction, memory handlers
// and Work outbound path as WebView. Substitute only the UI and network.
function harness(memory,history,turn,responses,rows=[]){
 const requests=[],answers=[],choices=[],no=()=>{};
 const env={...C,generation:1,closed:false,aborter:null,turn,history,memory,NexaAgentMemory:M,
  config:()=>({}),snapshotRows:()=>rows,currentPageInfo:()=>turn.pageInfo,saveSession:no,
  traceMemory:no,trace:no,requestProgress:no,requestTrace:no,finishRequestStage:no,lastWriteReceipt:null,
  pendingOnly:()=>false,discardPreview:no,beginTool:()=>no,memoryListPanel:no,setBusy:no,
  choiceForm:(form,confirm,cancel)=>choices.push({form,confirm,cancel}),
  bubble:(_,text)=>answers.push(text),humanReply:x=>x,
  NexaAgentClient:{request:async(_,opts)=>{
   requests.push(opts.messages);const next=responses.shift();
   if(!next)throw Error('unexpected model round');
   return {text:JSON.stringify(next)};
  }}};
 const body=source(' function recordResult(',' let lastWriteReceipt=null;')+
  source(' async function loop(',' function switchProvider(')+
  source(' function memoryAnalysisRead(',' // One stable card per workflow')+
  source(' async function workRequest(',' function verifyWork(');
 const methods=new Function(...Object.keys(env),body+
  ';return {loop,request,runMemoryCommand,authorizeMemoryAnalysis,workRequest};')(...Object.values(env));
 return {...methods,requests,answers,choices};
}
function start(history,text,extra={}){
 const inputMessage={role:'user',content:text};history.push(inputMessage);
 return {text,inputMessage,modelRound:0,success:0,reads:new Map(),writes:new Set(),stats:new Map(),...extra};
}
test('one-time grant: no local write/DOM/echo replay in the same session, after re-open, or in resumed Work',async()=>{
 const {m}=fixture();m.remember('USER.md','CANARY_BODY');m.remember('MEMORY.md','CANARY_OTHER');m.setting('enabled',false);
 const history=[{role:'user',memorySafe:true,content:'普通对话'},{role:'assistant',content:'{"reply":"安全上下文"}'},
  {role:'user',content:'user. md里加一句CANARY_LOCAL'}];
 const rows=[{type:'message',role:'ai',text:'CANARY_DOM'},{type:'message',role:'user',text:'下一条'}];
 const turn=start(history,'根据 USER.md 分析我的学习习惯',{memoryNeedsRead:true,memoryGrant:['USER.md'],pageInfo:'CANARY_PAGE'});
 const h=harness(m,history,turn,[
  {tool:'memory_manage',args:{action:'list'}},{reply:'目录不能当作事实'},
  {tool:'memory_read',args:{file:'MEMORY.md'}},{tool:'memory_read',args:{file:'USER.md'}},
  {tool:'memory_manage',args:{action:'add',file:'USER.md',text:'未授权改写'}},
  {reply:'CANARY_ECHO'}
 ],rows);
 await h.loop({},1);
 assert.deepEqual(h.answers,['CANARY_ECHO']);
 assert.equal(h.choices.length,0);
 assert.equal(h.requests.length,6);
 assert.doesNotMatch(JSON.stringify(h.requests.slice(0,4)),/CANARY_/);
 assert.doesNotMatch(JSON.stringify(h.requests),/CANARY_(?:LOCAL|DOM|PAGE|OTHER)|安全上下文/);
 assert.match(JSON.stringify(h.requests[4]),/CANARY_BODY/);
 assert.doesNotMatch(JSON.stringify(history),/CANARY_BODY/);
 assert.doesNotMatch(m.snapshot().docs['USER.md'],/未授权改写/);
 const archived=JSON.parse(JSON.stringify(C.boundedHistory(history)));
 for(const messages of [history,archived,archived.map(({memoryPrivate,...rest})=>rest)]){
  const t=start(messages,'换个话题');
  const h2=harness(m,messages,t,[{reply:'好的'}],rows);
  await h2.request({},1);
  assert.doesNotMatch(JSON.stringify(h2.requests),/CANARY_/);
  assert.match(JSON.stringify(h2.requests),/安全上下文/);
 }
 const workTurn={resumedWork:2,modelRound:0};
 const w=harness(m,[],workTurn,[{reply:'ok'}]);
 const data={results:[{reply:'CANARY_WORK'},{tool_result:'search_todos',result:{ok:true,rows:[{id:17}]}},{reply:'新材料'}]};
 await w.workRequest({text:'恢复原计划'},1,'总结',JSON.parse,data);
 assert.doesNotMatch(JSON.stringify(w.requests),/CANARY_/);
 assert.match(JSON.stringify(w.requests),/search_todos/);
 assert.match(JSON.stringify(w.requests),/新材料/);
 assert.equal(data.results[0].reply,'CANARY_WORK'); // local history untouched
});
test('unmarked legacy text is local while recall is off; newly clean follow-ups retain their context',async()=>{
 const {m}=fixture();m.setting('enabled',false);
 const history=C.historyFromRows([
  {type:'message',role:'user',text:'帮我分析一下'},
  {type:'message',role:'ai',text:'CANARY_WITHOUT_MARKERS'},
  {type:'text',text:'CANARY_SYNTHETIC'},
  {type:'search',data:{name:'search_todos',result:{ok:true,rows:[{kind:'todo',id:42}]}}}
 ]);
 const t=start(history,'讨论明天的考试');
 const h=harness(m,history,t,[{reply:'建议复习听力'}]);
 await h.loop({},1);
 assert.doesNotMatch(JSON.stringify(h.requests),/CANARY_/);
 const archived=JSON.parse(JSON.stringify(C.boundedHistory(history)));
 assert.equal(C.historicalKnownRows(archived)[0].id,42);
 const t2=start(archived,'继续刚才的话题');
 const h2=harness(m,archived,t2,[{reply:'好的'}]);await h2.request({},1);
 assert.doesNotMatch(JSON.stringify(h2.requests),/CANARY_/);
 assert.match(JSON.stringify(h2.requests),/建议复习听力/);
 assert.match(JSON.stringify(archived),/CANARY_WITHOUT_MARKERS/);
});
test('confirmation is single-use, requires real named sources, revoked recall blocks pending reads',async()=>{
 const {m}=fixture();m.setting('enabled',false);
 const history=[],turn=start(history,'比较 user. md 和 skills.md 中的学习习惯');
 const h=harness(m,history,turn,[]);h.authorizeMemoryAnalysis({},1);
 const c=h.choices[0];c.cancel();c.confirm([{selected:['allow']}]);assert.equal(h.requests.length,0);
 assert.equal(turn.memoryGrant,null);
 const evidence=M.createEvidence(m,0,['USER.md','SKILLS.md']);
 turn.memoryAnalysis=evidence;
 evidence.read('USER.md');assert.equal(M.hasEvidence(turn),false);
 evidence.read('SKILLS.md');assert.equal(M.hasEvidence(turn),true);
 assert.throws(()=>evidence.read('AGENT.md'));
 m.setting('enabled',true);
 const scoped=M.createEvidence(m,0,null,['USER.md']);scoped.read('USER.md');
 m.setting('enabled',false);assert.throws(()=>scoped.message(),/已关闭/);
});
test('storage acknowledgment alone is not success; stale writers and cached pages fail closed',()=>{
 const {m,changed,db,reopen}=fixture();
 m.remember('USER.md','original');
 const e=M.createEvidence(m);e.read('USER.md');
 const other=reopen();other.edit('USER.md','replaced');
 assert.throws(()=>m.edit('USER.md','stale'),/变化/);
 assert.throws(()=>e.message(),/变化/);
 assert.match(m.recall('reply').text,/replaced/);
 assert.doesNotMatch(m.recall('reply').text,/original/);
 const count=changed.length;db.save=()=>true;
 assert.throws(()=>m.edit('USER.md','not saved'),/回读/);
 assert.equal(changed.length,count);assert.equal(m.snapshot().docs['USER.md'],'replaced');
});
test('local CRUD and previous-line follow-up use real persisted content, no provider; reject stale confirmation',()=>{
 const {m,reopen}=fixture();m.setting('enabled',false);
 const h1=harness(m,[],{},[]);
 const a=M.command('user. md里加一句每段先回复 xuanhao 你好');h1.runMemoryCommand(a,1);
 const read=M.command('读取 USER.md。');h1.runMemoryCommand(read,1);
 assert.match(h1.answers.at(-1),/xuanhao 你好/);
 const t={};const h=harness(m,[],t,[]);
 h.runMemoryCommand(M.command('user. md里加一句先结论'),1);
 assert.equal(t.memoryAnchor.text,'先结论');
 t.previousMemory=t.memoryAnchor;
 h.runMemoryCommand(M.command('把刚刚那条记忆改为“先事实”'),1);
 h.choices[0].confirm([{selected:['0']}]);
 assert.equal(reopen().matches('先事实','USER.md').length,1);
 h.runMemoryCommand(M.command('把 user. md 里的“先事实”改成“先理由”'),1);
 m.remember('USER.md','并发改动');
 h.choices[1].confirm([{selected:['0']}]);
 assert.match(h.answers.at(-1),/变化/);assert.equal(reopen().matches('先理由').length,0);
 h.runMemoryCommand(M.command('删除 USER. md 里的“先事实”'),1);
 h.choices[2].confirm([{selected:['0']}]);
 assert.equal(reopen().matches('先事实').length,0);
 assert.equal(reopen().matches('并发改动').length,1);
 assert.equal(h.requests.length+h1.requests.length,0);
 assert.equal(M.analysisIntent('综合分析一下我最近的学习习惯。'),true);
 assert.equal(M.analysisIntent('你记住了我哪些习惯？'),false);
 assert.equal(M.command('把刚刚那条记忆改一下。').action,'follow');
});
test('Android ships the same production memory and history code',()=>{
 for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa-agent-core.js'])
  assert.deepEqual(fs.readFileSync('ui/'+p),fs.readFileSync('android/app/src/main/assets/'+p));
});
