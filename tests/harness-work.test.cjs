const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const C=require('../ui/nexa-agent-core.js'),W=require('../ui/nexa-agent-work.js');
const N=require('../ui/nexa-agent-native.js'),client=require('../ui/nexa-agent-client.js');
const src=n=>fs.readFileSync('ui/'+n,'utf8');
const html=src('todo.html'),parser=html.slice(html.indexOf('function aiReminderChineseNumber'),html.indexOf('function parseReminderRegexCommand'));
const parse=new Function(parser+';return parseReminderTimeSpec')();
const todoGoal='帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。';
const batch=()=>({tasks:[1,2,3].map(i=>({date:'2099-04-0'+i,time:'20:00',text:'阅读练习 '+i,items:['复盘文章 '+i]}))});
function response(name,args){
 return Response.json({choices:[{finish_reason:args?'tool_calls':'stop',message:args?{content:null,tool_calls:[{id:'id_'+name,type:'function',function:{name,arguments:JSON.stringify(args)}}]}:{content:name}}]});
}
function fixture(steps,options={}){
 const todos=options.todos||[],db=new Map(),alarms=new Map(),cards=[],wire=[],consent=[],records=[];
 const storage={setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)||null};
 const saveTodos=()=>storage.setItem('todos',JSON.stringify(todos));saveTodos();
 const verifyAlarm=(id,ts)=>alarms.get(+id)===+ts;
 const win={AndroidBridge:{verifyAgentReminder:verifyAlarm}};
 const hostEnv={window:win,NexaAgentCore:C,todos,notes:[],noteTopics:[],saveTodos,prependNewTodoOrder(){},getDateKey:t=>new Date(t).toDateString(),parseReminderTimeSpec:parse,
  applyAiTodoReminder(t,ts){t.reminderAt=ts;saveTodos();if(alarms.size+1!==options.failAt)alarms.set(t.id,ts);return {ok:true,saved:true,nativeResult:'ok',label:'已调度'};}};
 new Function(...Object.keys(hostEnv),src('nexa-agent-host.js'))(...Object.values(hostEnv));
 const verEnv={...hostEnv,globalThis:win,localStorage:storage,STORAGE_KEY:'todos',NOTE_DOCS_KEY:'notes',NOTE_TOPICS_KEY:'topics',RECYCLE_KEY:'bin'};
 new Function(...Object.keys(verEnv),src('nexa-agent-versions.js'))(...Object.values(verEnv));
 const versions=win.NexaVersions.create(()=>{}),runtime=C.createRuntime(win.NexaAgentHost);
 const io={runtime,parse,verifyAlarm,versions:win.NexaVersions,now:()=>Date.now(),active:()=>true,
  execute:p=>versions.write(p,()=>runtime.execute(p)),duplicate:(text,ts)=>todos.some(t=>t.text===text&&new Date(t.createdAt).toDateString()===new Date(ts).toDateString()),
  confirm:async(w,summary)=>{consent.push(summary);if(options.confirm)await options.confirm(todos,w,summary);},
  checkpoint:w=>{if(!cards.includes(w))cards.push(w);return options.save!==false;},
  record:(name,r)=>records.push([name,r]),yieldUI:async()=>{},
  cfg:client.nativeProfile({name:'agnes',key:'fixture'}),goal:options.goal||todoGoal,
  messages:[{role:'user',content:options.goal||todoGoal}],requireAlarm:options.requireAlarm??true,
  signal:options.signal,fetcher:async(_,init)=>{wire.push(JSON.parse(init.body));a.ok(steps.length,'unexpected request');return response(...steps.shift());}};
 return {io,todos,alarms,cards,wire,records,consent,db,run:()=>N.run(io)};
}
test('optional empty lookup → dynamic plan → one preview → three actual Host records and three bridge checks',async()=>{
 const f=fixture([['search_notes',{query:'练习'}],['schedule_todos',batch()],['全部搞定！']],{confirm:(todos,w,summary)=>{
  a.equal(todos.length,0);a.equal(w.phase,'waiting');a.equal(w.done.length,0);
  for(const t of batch().tasks){a.ok(summary.includes(t.text));a.ok(summary.includes(t.date));a.ok(summary.includes(t.time));a.ok(summary.includes(t.items[0]));}
 }});
 const r=await f.run();
 a.equal(r.state,'verified');a.equal(f.consent.length,1);a.equal(f.cards[0].done.length,3);
 a.equal(f.cards[0].receipts.length,6);a.ok(W.validateSaved(f.cards[0]));
 a.equal(JSON.parse(f.wire[1].messages.at(-1).content).code,'empty');
 a.equal(JSON.parse(f.wire[2].messages.at(-1).content).rows.length,3);
 a.equal(f.todos.length,3);a.equal(f.alarms.size,3);a.deepEqual(JSON.parse(f.db.get('todos')),f.todos);
 for(const t of f.todos){
  const i=Number(t.text.at(-1)),ts=+new Date('2099-04-0'+i+'T20:00:00');
  a.equal(t.createdAt,ts);a.equal(t.reminderAt,ts);a.equal(f.alarms.get(t.id),ts);
 }
 a.ok(!r.text.includes('全部搞定'));a.equal(f.records[0][0],'search_notes');
 a.deepEqual(f.records.slice(1).map(x=>x[0]),Array(3).fill(['create_todo','set_reminder']).flat());
});
test('new goal, bad plan and false prose can be corrected before confirmation',async()=>{
 const wrong=batch();delete wrong.tasks[1].time;
 const f=fixture([['已创建全部待办并设置提醒。'],['schedule_todos',wrong],['schedule_todos',batch()],['ok']],{goal:'安排三次出门拍摄并提醒我'});
 const r=await f.run();a.equal(r.state,'verified');a.equal(f.consent.length,1);
 a.equal(JSON.parse(f.wire[2].messages.at(-1).content).code,'required');
});
test('ordinary prose survives, repeated unsupported success claims never become receipts',async()=>{
 const f=fixture([['## 方案\n建议分段练习。']],{goal:'如何训练阅读？',requireAlarm:false});
 a.equal((await f.run()).text,'## 方案\n建议分段练习。');
 const liar=fixture(Array(3).fill(['已创建三条待办，已设好提醒。']),{goal:'请创建待办',requireAlarm:false});
 const r=await liar.run();a.equal(r.state,'unverified');a.equal(liar.todos.length,0);a.equal(liar.cards.length,0);
});
test('cancel during preview, failed checkpoint and stale cancellation token all block writes',async()=>{
 for(const opts of [{confirm(){throw Object.assign(Error('取消'),{cancelled:true});}},{save:false},{}]){
  const controller=new AbortController();
  const f=fixture([['schedule_todos',batch()]],{signal:controller.signal,confirm:()=>controller.abort(),...opts});
  const r=await f.run();a.notEqual(r.state,'verified');a.equal(f.todos.length,0);
 }
});
test('missing native evidence produces partial result, no replay, no later jobs',async()=>{
 const f=fixture([['schedule_todos',batch()]],{failAt:2});
 const r=await f.run();a.equal(r.state,'partial');a.equal(f.todos.length,2);a.equal(f.alarms.size,1);
 a.equal(f.cards[0].done.length,1);a.equal(f.cards[0].phase,'failed');a.ok(f.cards[0].inflight);
 const restored=JSON.parse(JSON.stringify(f.cards[0]));a.ok(W.validateSaved(restored));a.equal(N.reconcile(restored,f.io),'unknown');a.equal(f.todos.length,2);
});
test('interrupted write with no receipt is quarantined; completed plan is rechecked on restore',async()=>{
 const f=fixture([['schedule_todos',batch()]]),execute=f.io.execute;
 f.io.execute=p=>{execute(p);throw Error('lost acknowledgement');};
 a.equal((await f.run()).state,'unknown');a.equal(f.todos.length,1);a.equal(N.reconcile(f.cards[0],f.io),'unknown');
 const complete=fixture([['schedule_todos',batch()],['ok']]);await complete.run();
 a.equal(N.reconcile(complete.cards[0],complete.io),'verified');complete.alarms.clear();
 a.equal(N.reconcile(complete.cards[0],complete.io),'unknown');a.equal(complete.todos.length,3);
});
test('ambiguous candidate needs explicit review and a concurrent change invalidates the approved target',async()=>{
 const todos=[{id:1,text:'完成明早两篇仔细阅读',status:'todo'},{id:2,text:'完成今晚两篇仔细阅读',status:'todo'}];
 const f=fixture([['search_todos',{query:'完成两篇仔细阅读'}],['rename_todo',{id:1,text:'错改'}]],{todos,goal:'更改一条待办',requireAlarm:false,
  confirm:(rows,w,summary)=>{a.ok(summary.includes(rows[0].text));rows[0].text='已变更';}});
 const r=await f.run();a.notEqual(r.state,'verified');a.equal(f.consent.length,1);a.equal(todos[0].text,'已变更');a.equal(todos[1].text,'完成今晚两篇仔细阅读');
});
test('relative rescheduling binds to the requested clock and approved absolute minute',async()=>{
 const now=+new Date('2099-03-30T08:00:00'),original=now+86400000;
 for(const [base,ts] of [['original',original],['now',now]]){
  const todos=[{id:1,text:'出门',status:'todo',reminderAt:original}];
  const f=fixture([['search_todos',{query:'出门'}],['shift_reminder',{id:1,base,minutes:60}],['ok']],{todos,goal:'调整出门提醒'});
  f.io.now=()=>now;
  const r=await f.run();a.equal(r.state,'verified');a.equal(f.alarms.get(1),ts+3600000);
 }
});
test('app entry binds native loop before fixed Work; native cards cannot resume through the legacy executor',()=>{
 a.ok(html.indexOf('src="agent-harness.js"')>0);
 a.ok(html.indexOf('src="nexa-agent-native.js"')<html.indexOf('src="nexa-agent.js"'));
 const ui=src('nexa-agent.js'),send=ui.slice(ui.indexOf(' function send(fromButton=false)'));
 a.match(send,/runNative\(cfg,token/);a.ok(send.indexOf('runNative(cfg,token')<send.indexOf('launchWork(NexaWork.make'));
 a.match(ui,/resume.hidden=!!w.native/);a.match(ui,/NexaNative.reconcile/);
});
