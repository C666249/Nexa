const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs');
const C=require('../ui/nexa-agent-core.js'), W=require('../ui/nexa-agent-work.js');
const read=name=>fs.readFileSync('ui/'+name,'utf8');
const html=read('todo.html'), host=read('nexa-agent-host.js'), j=read('nexa-agent.js');
const piece=(src,start,end)=>{const i=src.indexOf(start),k=src.indexOf(end,i+1);a.ok(i>=0&&k>i,start);return src.slice(i,k)};
const build=(env,src)=>new Function(...Object.keys(env),src)(...Object.values(env));
const base=+new Date(2026,11,31,16,15,3), alarm=+new Date(2026,11,31,23,45);
const todo=(id,text,status='todo',reminderAt=alarm)=>({id,text,status,reminderAt,createdAt:base});
function app(todos, text, options={}){
 const calls=[], events=[], stored=new Map(), history=options.history||[];let now=base;
 const Clock=class extends Date{constructor(...xs){super(...(xs.length?xs:[now]))}static now(){return now}};
 const AndroidBridge={getAgentVisibleReminderIds:()=>JSON.stringify(options.ids||[]),
  scheduleTodoReminder:(id,title,state,at)=>{calls.push({id:+id,at:+at});return options.native||'ok'},
  verifyAgentReminder:(id,at)=>!options.unverified&&calls.some(c=>c.id===+id&&c.at===+at)};
 if(options.visible)AndroidBridge.getAgentVisibleReminders=()=>JSON.stringify(options.visible);
 const window={AndroidBridge},localStorage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)};
 const none=()=>{}, env={Date:Clock,window,AndroidBridge,localStorage,STORAGE_KEY:'tasks',todos,notes:[],noteTopics:[],NexaAgentCore:C,NexaAgentMemory:require('../ui/nexa-agent-memory.js'),
  nexaSurfaceState:()=>({}),updateCategories:none,updateCounts:none,renderCategoryBar:none,render:none,getDateKey:ts=>new Clock(ts).toDateString()};
 const parser=piece(html,'function aiReminderChineseNumber(','// ===== Regex Command Parser');
 const save=piece(html,'function saveTodos(','// ===== Notes Data Layer');
 const apply=piece(html,'function applyAiTodoReminder(', 'function aiReminderReport(');
 Object.assign(env,build(env,parser+save+apply+host+';return {parseReminderTimeSpec,parseReminderRegexCommand}'));
 const h=window.NexaAgentHost, runtime=C.createRuntime(h);
 Object.assign(env,{NexaAgentHost:h,NexaWork:W,runtime,memory:{allowsRecall:()=>true},generation:1,closed:false,history,turn:null,trace:none,readLabel:n=>n,statusText:none,beginTool:()=>none,showRead:none,
  recordResult:(n,r)=>events.push([n,r]),discardPreview:none,humanReply:s=>s,pendingOnly:()=>false,lastWriteReceipt:null,appendMemorySources:none,own:C.own,readOnly:C.readOnly,
  setBusy:none,bubble:(_,s)=>events.push(['reply',s]),memoryAnalysisPartial:()=>false,canAutoExecute:C.canAutoExecute,confirmPlan:p=>events.push(['confirm',p]),
  clarify:()=>events.push(['clarify']),request:async()=>C.parseReply(JSON.stringify(options.responses.shift())),pageContext:{},capturePageContext:()=>({}),performance,config:()=>({key:'fixture'})});
 const init=piece(j,' function startTurn(','\n function ');
 const context=piece(j,' function contextFor(','\n function ');
 const entry=piece(j,' async function loop(',' function switchProvider(');
 const reminder=piece(j,' function explicitReminderIntent(',' function runLocalReminder(');
 const testMode=build(env,init+context+entry+reminder+`
 function executeWrite(plan){
  const r=runtime.execute(plan);recordResult(plan.name,r);
  if(r.ok&&plan.name==='set_reminder') turn.reminderDone=true;
  return r.ok;
 }
 return {begin(text){history.push({role:'user',content:text});startTurn(text);turn.pageInfo=contextFor(text);return turn},loop};`);
 const turn=testMode.begin(text);
 return {runtime,h,calls,events,stored,todos,...env,...testMode,turn,advance:n=>now+=n,run:()=>testMode.loop({},1)};
}
const query=(query,status='all')=>({tool:'search_todos',args:{query,status}});
const remind=(id,time='1小时后')=>({tool:'set_reminder',args:{id,time}}),done={reply:'已完成'};
test('quantity evidence precedes substring and typo; normalized variants stay usable',()=>{
 for(const [title,query] of [['12篇阅读','2篇阅读'],['十二篇阅读','二篇阅读'],['读三篇','读两篇'],['做十道题','做一道题']])a.equal(C.searchScore(title,query),null);
 a.ok(C.searchScore('完成两篇仔细阅读','完成2篇仔细阅读'));
});
test('real model loop + local parser + saveTodos + bridge contract: delay from original crosses year, not from now',async()=>{
 const f=app([todo(1,'完成明早两篇仔细阅读'),todo(2,'完成三篇仔细阅读')],'把完成两篇仔细阅读的提醒延后1小时。',{responses:[query('不存在的词'),{clarify:{title:'确认',questions:[{id:'x',label:'任务',multiple:false,options:[{id:'a',label:'甲'},{id:'b',label:'乙'}]}]}},query('完成两篇仔细阅读'),remind(1),done]});
 await f.run();
 const next=+new Date(2027,0,1,0,45);
 a.deepEqual(f.calls,[{id:1,at:next}]);
 a.equal(JSON.parse(f.stored.get('tasks'))[0].reminderAt,next);a.equal(f.todos[1].reminderAt,alarm);
});
test('ambiguity persists after narrowed retry, while new turns cannot act on stale IDs',async()=>{
 const f=app([todo(1,'仔细阅读A'),todo(2,'仔细阅读B')],'把仔细阅读的提醒延后1小时',{responses:[query('仔细阅读'),query('仔细阅读A'),remind(1),done]});
 await f.run();a.equal(f.calls.length,0);a.ok(f.events.some(x=>x[0]==='confirm'));
 f.begin('设置英语提醒');a.throws(()=>f.runtime.prepare('set_reminder',remind(1).args));
});
test('rename between search and prepare invalidates candidate; new search explicitly rebinds it',()=>{
 const f=app([todo(1,'数学')],'给数学加个提醒');
 f.runtime.read('search_todos',{query:'数学'});f.todos[0].text='英语';
 a.throws(()=>f.runtime.prepare('set_reminder',remind(1).args),/变化|更改|变更/);
 f.runtime.read('search_todos',{query:'英语'});a.ok(f.runtime.prepare('set_reminder',remind(1).args).requiresConfirmation);
});
test('visible card closed while model or choice is pending cannot be treated as present',()=>{
 const ids=[1],f=app([todo(1,'阅读')],'把上面那个提醒延后1小时',{ids});
 const plan=f.runtime.prepare('set_reminder',remind(1).args);ids.length=0;
 a.throws(()=>f.runtime.execute(plan),/提醒|变化/);a.equal(f.calls.length,0);
});
test('duration from now uses request instant; delayed confirmation cannot drift or send twice',()=>{
 const f=app([todo(1,'英语')],'英语的提醒改为从现在开始一小时后');
 f.runtime.read('search_todos',{query:'英语'});f.advance(30*1000);
 const plan=f.runtime.prepare('set_reminder',remind(1,'明天09:00').args);
 f.advance(90*1000);
 const result=f.runtime.execute(plan);a.equal(result.ok,true);
 a.deepEqual(f.calls,[{id:1,at:base+3600000}]);a.throws(()=>f.runtime.prepare('set_reminder',remind(1,'60分钟后').args));
});
test('revised native bridge excludes stale timestamps, completed rows and duplicate IDs; wrong occurrence during confirmation rejected',()=>{
 const visible=[{id:1,status:'in-progress',reminderAt:alarm},{id:1,status:'in-progress',reminderAt:alarm},{id:2,status:'completed',reminderAt:alarm},{id:3,status:'todo',reminderAt:alarm-1}];
 const f=app([todo(1,'甲','in-progress'),todo(2,'乙','completed'),todo(3,'丙')],'刚才弹出的提醒推迟一小时',{visible});
 a.deepEqual(f.h.activeReminders().map(x=>x.id),[1]);
 const plan=f.runtime.prepare('set_reminder',remind(1).args);
 visible.splice(0,2,{id:1,status:'in-progress',reminderAt:alarm+1});
 a.throws(()=>f.runtime.execute(plan));a.equal(f.calls.length,0);
});
test('no original reminder: do not silently change base to now; unverified native readback cannot report success',()=>{
 const f=app([todo(1,'英语','todo',0)],'把英语提醒延后一小时');
 f.runtime.read('search_todos',{query:'英语'});a.throws(()=>f.runtime.prepare('set_reminder',remind(1).args),/原提醒/);
 const g=app([todo(1,'英语')],'把英语提醒提前一小时',{unverified:true});
 g.runtime.read('search_todos',{query:'英语'});const r=g.runtime.execute(g.runtime.prepare('set_reminder',remind(1).args));
 a.equal(g.calls[0].at,alarm-3600000);a.equal(r.ok,false);a.match(r.message,/未通过/);
});
test('follow-up only binds immediately preceding verified tool row; clock does not silently infer morning',()=>{
 const first=app([todo(1,'英语')],'读取英语');
 const receipt={role:'user',source:'tool',content:C.compactToolResult('set_reminder',{ok:true,rows:[first.h.resolveRecord('todo',1)]})};
 const history=[{role:'user',content:'设置英语提醒'},receipt,{role:'assistant',content:'已设置其他提醒'}];
 const g=app(first.todos,'再改到六点半',{history});
 a.equal(JSON.parse(g.turn.pageInfo).previousRecord.id,1);
 const args=g.runtime.reminderArgs(remind(1,'明天上午六点半').args);
 a.equal(g.parseReminderTimeSpec(args.time,base).status,'ambiguous');
 const stale=app([todo(1,'英语','todo',alarm+3600000)],'上一条提醒',{history:history.slice(0,3)});
 a.equal(stale.turn.pageInfo,'');
 const fake=app(first.todos,'刚才那个',{history:[{role:'user',content:receipt.content},{role:'assistant',content:receipt.content}]});
 a.equal(fake.turn.pageInfo,'');
});
test('Work semantic retry reads only changed queries, respects budget, cancellation and stale restored targets',async()=>{
 const f=app([todo(1,'圆桌论坛')],'查找研讨会再调整提醒');
 const args=query('研讨会').args,first=f.runtime.read('search_todos',args),seen=[];
 let calls=0;const r=await W.recoverSearch('search_todos',args,first,async ()=>++calls===1?args:query('圆桌论坛').args,x=>{seen.push(x.query);return f.runtime.read('search_todos',x)},()=>{});
 a.equal(calls,2);a.deepEqual(seen,['圆桌论坛']);a.equal(r.result.rows[0].id,1);
 a.equal(f.runtime.prepare('set_reminder',remind(1).args).requiresConfirmation,true);
 let active=true;await a.rejects(()=>W.recoverSearch('search_todos',args,first,async()=>{active=false;return args},()=>a.fail(),()=>{if(!active)throw Error('cancelled')}),/cancelled/);
 const saved=JSON.parse(C.compactToolResult('search_todos',r.result));f.begin('查找研讨会再调整提醒');
 f.todos[0].category='工作';f.runtime.remember(saved.result.rows,'search',saved.result.total);
 a.throws(()=>f.runtime.prepare('set_reminder',remind(1).args),/变化/);
});
test('clock parser rejects partial numerics and impossible dates, accepts calendar rollover aliases and 24-hour form',()=>{
 const f=app([],'时间');
 for(const s of ['0.5小时后','提前1小时后','1小时30分后','2027年2月29日08:00','明天上午18:00'])a.notEqual(f.parseReminderTimeSpec(s,base).status,'ok',s);
 for(const s of ['明早八点','2027-01-01 08:00','明天08:00'])a.equal(f.parseReminderTimeSpec(s,base).timestamp,+new Date(2027,0,1,8),s);
});
