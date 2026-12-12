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
 const io={runtime,parse,verifyAlarm,versions:win.NexaVersions,now:()=>+new Date('2099-03-31T09:00:00'),active:()=>true,
  execute:p=>versions.write(p,()=>runtime.execute(p)),journal:()=>versions.list(),duplicate:(text,ts)=>todos.some(t=>t.text===text&&new Date(t.createdAt).toDateString()===new Date(ts).toDateString()),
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
 a.equal((await f.run()).state,'unknown');a.equal(f.todos.length,1);a.equal(N.reconcile(f.cards[0],{...f.io,journal:()=>[]}),'unknown');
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
test('no evidence for bare completion; factual advice mentioning a prior write stays ordinary prose',async()=>{
 const r=await fixture(Array(3).fill(['已完成。'])).run();
 a.equal(r.state,'unverified');a.equal(r.count,0);
 const text='如果已经创建待办，可以在详情页查看。';
 a.equal((await fixture([[text]],{goal:'如何核对？',requireAlarm:false}).run()).text,text);
});
test('reject a stale preview before creating even one orphan task',async()=>{
 const f=fixture([['schedule_todos',batch()]],{confirm(){f.io.now=()=>+new Date('2099-04-01T20:01:00');}});
 const r=await f.run();a.equal(f.todos.length,0);a.equal(r.state,'failed');
});
test('lost final acknowledgement reconciles only an exact independent journal entry and correct native schedule',async()=>{
 const one={tasks:batch().tasks.slice(0,1)},f=fixture([['schedule_todos',one]],{goal:'创建一条待办并设置提醒'}),exec=f.io.execute;
 f.io.execute=plan=>{const r=exec(plan);if(plan.name==='set_reminder')throw Error('lost');return r;};
 a.equal((await f.run()).state,'partial');const saved=JSON.stringify(f.cards[0]);
 const original=f.io.journal(),read=entries=>N.reconcile(JSON.parse(saved),{...f.io,journal:()=>entries});
 a.equal(read([]),'unknown');a.equal(read(original.map(e=>({...e,operationId:'wrong'}))),'unknown');
 a.equal(read([...original,...original]),'unknown');a.equal(read(original.map(e=>({...e,undone:true}))),'unknown');
 const restored=JSON.parse(saved);a.equal(N.reconcile(restored,f.io),'verified');a.equal(restored.receipts.length,2);a.equal(restored.done.length,1);
 a.equal(N.reconcile(restored,f.io),'verified');a.equal(f.todos.length,1);
 f.alarms.clear();a.equal(read(original),'unknown');
});
test('write result for a different target cannot be counted',async()=>{
 const rows=[{id:1,text:'任务 A',status:'todo'},{id:2,text:'任务 B',status:'todo'}];
 const f=fixture([['search_todos',{}],['rename_todo',{id:1,text:'改名'}]],{todos:rows,goal:'把任务 A 改名',requireAlarm:false});
 f.io.execute=()=>({ok:true,rows:[{kind:'todo',id:2,title:'任务 B'}]});
 a.equal((await f.run()).state,'unknown');a.equal(f.cards[0].done.length,0);
});
test('display wrapper is inert and a read-only status summary is not a mutation',async()=>{
 const answer=await fixture([['{"reply":"普通答复"}']],{goal:'如何安排？',requireAlarm:false}).run();
 a.equal(answer.text,'普通答复');
 const stat=fixture([['todo_stats',{}],['已完成的待办有 0 条。']],{goal:'查看待办统计',requireAlarm:false});
 a.equal((await stat.run()).text,'已完成的待办有 0 条。');
});
test('unknown execution claims after failed mutations remain partial; no automatic replay',async()=>{
 const f=fixture([['create_todo',{text:'写报告'}],['rename_todo',{id:999,text:'改名'}],['已完成。'],['已完成。'],['已完成。']],{goal:'创建待办并改名',requireAlarm:false});
 const r=await f.run();a.equal(r.state,'partial');a.equal(r.count,1);a.equal(f.todos.length,1);
 a.equal(JSON.parse(f.wire[2].messages.at(-1).content).code,'not_found');
});
test('invalid target yields a new lookup instead of writing to a stale id',async()=>{
 const f=fixture([['rename_todo',{id:404,text:'误改'}],['search_todos',{query:'旧标题'}],['rename_todo',{id:2,text:'新标题'}],['ok']],{goal:'重命名待办',requireAlarm:false,todos:[{id:2,text:'旧标题',status:'todo'}]});
 const r=await f.run();a.equal(r.state,'verified');a.equal(f.todos[0].text,'新标题');a.equal(f.consent.length,1);
 a.equal(JSON.parse(f.wire[1].messages.at(-1).content).code,'not_found');
});
test('155: a short proposal cannot reach consent; corrected distinct dates, reminders and receipt IDs cover the goal',async()=>{
 const single={tasks:batch().tasks.slice(0,1)},wrongDay=batch(),wrongTime=batch();
 wrongDay.tasks[2].date=wrongDay.tasks[1].date;wrongTime.tasks[0].time='21:00';
 const f=fixture([['schedule_todos',single],['schedule_todos',wrongDay],['schedule_todos',wrongTime],['schedule_todos',batch()],['ok']]);
 const result=await f.run();a.equal(f.consent.length,1);a.equal(f.todos.length,3);
 for(const request of f.wire.slice(1,4))a.equal(JSON.parse(request.messages.at(-1).content).code,'coverage');
 a.equal(result.goalState,'fulfilled');a.equal(f.cards[0].goalState,'fulfilled');
 const card=JSON.parse(JSON.stringify(f.cards[0]));card.receipts[3]=card.receipts[1];a.equal(N.reconcile(card,f.io),'unknown');
});
test('155: non-study quantities and a subset cannot turn into success',async()=>{
 for(const goal of ['未来五天每天创建一个独立待办，晚上八点提醒。','创建 4 条待办，各自设置提醒','请帮我添加两项任务并提醒']){
  const f=fixture([['schedule_todos',batch()],['都弄好了'],['都弄好了'],['都弄好了']],{goal});
  const result=await f.run();a.equal(f.consent.length,0);a.equal(f.todos.length,0);a.notEqual(result.goalState,'fulfilled');
 }
});
test('155: no write capability in pure analysis and no bare claim on action goals',async()=>{
 const f=fixture([['create_todo',{text:'偷写'}],['这是建议。']],{goal:'只分析这份计划，不要执行',requireAlarm:false});
 await f.run();a.equal(f.todos.length,0);a.equal(f.consent.length,0);
 a.ok(!f.wire[0].tools.some(t=>t.function.name==='create_todo'));
 const r=await fixture(Array(3).fill(['三个待办和提醒都创建好了'])).run();
 a.equal(r.state,'unverified');a.doesNotMatch(r.text,/创建好了/);
});
test('155: a mutation of the saved proposal during approval fails closed',async()=>{
 const f=fixture([['schedule_todos',batch()]],{confirm(rows,w){w.scope.effects[0].args.text='变更';}});
 const r=await f.run();a.equal(r.state,'failed');a.match(r.text,/授权范围/);a.equal(f.todos.length,0);
});
test('155: repeated writes to a reminder ID never move the same alarm twice',async()=>{
 const initial=+new Date('2099-04-21T07:00:00'),todos=[{id:1,text:'晨跑',status:'todo',reminderAt:initial}];
 const f=fixture([['search_todos',{}],['shift_reminder',{id:1,base:'original',minutes:60}],['shift_reminder',{id:1,base:'original',minutes:60}],['好了'],['好了'],['好了']],{todos,goal:'把晨跑的原提醒延后一小时'});
 await f.run();a.equal(f.alarms.get(1),initial+3600000);a.equal(f.consent.length,1);
});
test('155: the original clock wins over a provider proposing an inconsistent base',async()=>{
 const now=+new Date('2099-03-21T07:00:00'),initial=now+86400000;
 for(const original of [true,false]){
  const todos=[{id:1,text:'晨跑',status:'todo',reminderAt:initial}];
  const f=fixture([['search_todos',{}],['set_reminder',{id:1,time:'1小时后'}],['ok']],{todos,goal:original?'把晨跑的提醒延后1小时':'把晨跑的提醒改为从现在开始1小时后'});
  f.io.now=()=>now;await f.run();a.equal(f.alarms.get(1),(original?initial:now)+3600000);
 }
});
test('155: expiry during approval cannot trigger even a first write',async()=>{
 let tick=0;
 const f=fixture([['schedule_todos',batch()]],{confirm(){tick=1001;}});
 f.io.limits={clock:()=>tick,ttl:1000};await f.run();a.equal(f.todos.length,0);
});
test('155: totals do not multiply twice and an unrelated week cannot satisfy a near-term request',async()=>{
 const goal='未来三天创建3条待办，每天一条，晚上8点提醒我';
 const shifted=batch();for(const t of shifted.tasks)t.date=t.date.replace('-04-','-05-');
 const f=fixture([['schedule_todos',shifted],['schedule_todos',batch()],['好']],{goal});
 const r=await f.run();a.equal(r.goalState,'fulfilled');a.equal(f.consent.length,1);
 a.equal(JSON.parse(f.wire[1].messages.at(-1).content).code,'coverage');
 a.ok(f.todos.every(t=>new Date(t.createdAt).getMonth()===3));
});
test('155: a proposal cannot add another task to a completed explicit schedule',async()=>{
 const f=fixture([['schedule_todos',batch()],['create_todo',{text:'额外事项'}],['还需要另建吗？']],{requireAlarm:false});
 await f.run();a.equal(f.consent.length,1);a.equal(f.todos.length,3);
});


test('native structured choices continue the same task and do not authorize mutation',async()=>{
 const form={title:'请选择范围',questions:[{id:'scope',label:'选哪些',multiple:false,options:[{id:'all',label:'全部'},{id:'one',label:'一项'}]}]};
 const f=fixture([['需要我选择哪一项？'],['ask_user',form],['schedule_todos',batch()],['已完成']],{});
 let chosen=0,seen=[];
 f.io.choose=async q=>{a.equal(f.todos.length,0);a.equal(f.consent.length,0);chosen++;return [{id:q.questions[0].id,selected:['all']}];};
 f.io.choiceReceipt=x=>seen.push(x);
 const r=await f.run();a.equal(r.state,'verified');a.equal(chosen,1);a.equal(f.consent.length,1);a.equal(f.todos.length,3);
 a.equal(f.wire[2].messages.at(-1).role,'tool');a.deepEqual(JSON.parse(f.wire[2].messages.at(-1).content).answers[0].labels,['全部']);a.equal(seen.length,1);
});
test('cancelling native choice terminates without a subsequent request or mutation',async()=>{
 const form={title:'请选择',questions:[{id:'q',label:'范围',multiple:false,options:[{id:'a',label:'全部'},{id:'b',label:'一项'}]}]};
 const f=fixture([['ask_user',form]],{});f.io.choose=async()=>{throw Object.assign(Error('取消'),{cancelled:true});};
 const r=await f.run();a.equal(r.state,'cancelled');a.equal(f.wire.length,1);a.equal(f.todos.length,0);
});
test('free-input question is explicit and never authorizes writes',async()=>{
 const f=fixture([['ask_text',{question:'请告诉我新的标题。'}]],{goal:'修改待办标题',requireAlarm:false});f.io.choose=async()=>{throw Error('must not show choice');};
 const r=await f.run();a.equal(r.state,'answer');a.equal(r.text,'请告诉我新的标题。');a.equal(f.todos.length,0);
});
test('a human decision pauses only the existing request time budget',async()=>{
 const H=require('../ui/agent-harness');let now=0;const b=H.budget({ttl:10,maxRequests:1,clock:()=>now});
 b.charge(1);await b.waitUser(async()=>{now=1000;});a.equal(b.remaining(),10);a.throws(()=>b.charge(1),{code:'budget'});
});

test('158 plan display carries the full title and date/time independently of the bounded legacy label',async()=>{
 const proposal=batch();proposal.tasks[0].text='完整阅读练习：'+'精读长难句与总结生词'.repeat(15);
 const f=fixture([['schedule_todos',proposal],['已完成']]);
 const r=await f.run();a.equal(r.state,'verified');a.equal(f.cards[0].steps[0].display.text,proposal.tasks[0].text);
 a.equal(f.cards[0].steps[0].display.date,'2099-04-01');a.equal(f.cards[0].steps[0].display.time,'20:00');
 a.ok(f.cards[0].steps[0].label.length<=100);
});

test('161 native ordinary choice is semantic, uses same tool and returns selection in same turn',async()=>{
 const form={title:'选择处理方式',questions:[{id:'q',label:'希望采用哪种方式',multiple:false,options:[{id:'a',label:'手动修改'},{id:'b',label:'重新整理'}]}]};
 const f=fixture([['我可以手动修改或重新整理。告诉我选 1 还是 2。'],['ask_user',form],['好的，提供重新整理后的建议。']],{goal:'给我两个方案',requireAlarm:false});
 f.io.choose=async()=>[{id:'q',selected:['b']}];
 const r=await f.run();a.equal(r.state,'answer');a.match(r.text,/建议/);
 a.equal(f.wire[2].messages.at(-1).tool_call_id,'id_ask_user');a.equal(f.todos.length,0);
 a.equal(f.consent.length,0);
});
test('161 attachment image is actual user multimodal part; ordinary text needs no JSON and no write tools',async()=>{
 const f=fixture([['图片中有一条阅读练习。']],{goal:'请分析这些附件',requireAlarm:false});
 f.io.importMode=true;f.io.canImport=true;
 const image='data:image/jpeg;base64,'+'A'.repeat(160000);
 f.io.messages=[{role:'user',content:[{type:'text',text:'请分析这些附件'},{type:'image_url',image_url:{url:image}}]}];
 const r=await f.run();a.equal(r.state,'answer');a.match(r.text,/阅读练习/);
 a.equal(f.wire[0].messages.at(-1).content[1].image_url.url,image);
 a.ok(!f.wire[0].tools.some(t=>t.function.name==='create_todo'||t.function.name==='schedule_todos'));
 a.equal(f.todos.length,0);
});
test('161 image write is validated native preview, not direct mutation; both providers use same schema',async()=>{
 const proposal={title:'选择要写入的事项',candidates:[{id:'a',tool:'create_todo',args:{text:'阅读练习',category:'全部'},recommended:true},{id:'b',tool:'create_note',args:{title:'笔记',content:'内容',topic_id:null},recommended:false}]};
 for(const name of ['agnes','deepseek']){
  const f=fixture([['select_import_items',proposal]],{goal:'将图片内容新建待办',requireAlarm:false});
  f.io.cfg=client.nativeProfile({name,key:'fixture'});f.io.importMode=true;f.io.canImport=true;
  const r=await f.run();a.equal(r.state,'import_preview');a.equal(r.proposal.candidates.length,2);
  a.equal(f.todos.length,0);a.equal(f.consent.length,0);
  a.ok(f.wire[0].tools.some(t=>t.function.name==='select_import_items'));
  a.ok(!f.wire[0].tools.some(t=>t.function.name==='create_todo'));
 }
});
test('161 pure read-only attachment never exposes import/write tool',async()=>{
 const f=fixture([['这是图片说明。']],{goal:'只分析图片，不要写入',requireAlarm:false});
 f.io.importMode=true;f.io.canImport=true;await f.run();
 a.ok(!f.wire[0].tools.some(t=>['select_import_items','create_todo'].includes(t.function.name)));
});

test('162 ordinary attachment analysis cannot expose import candidates even if provider attempts to call them',async()=>{
 for(const name of ['agnes','deepseek']){
  const proposal={title:'候选',candidates:[{id:'a',tool:'create_todo',args:{text:'未经要求的写入'},recommended:true}]};
  const f=fixture([['select_import_items',proposal],['这张图片是学习资料。']],{goal:'请分析这些附件',requireAlarm:false});
  f.io.cfg=client.nativeProfile({name,key:'fixture'});f.io.importMode=true;f.io.canImport=true;
  const r=await f.run();a.equal(r.state,'answer');a.equal(f.todos.length,0);a.equal(f.consent.length,0);
  a.ok(!f.wire[0].tools.some(t=>t.function.name==='select_import_items'));
  a.equal(JSON.parse(f.wire[1].messages.at(-1).content).code,'unknown_tool');
 }
});
test('162 attachment reminder candidate needs a real observed target before preview',async()=>{
 const p={title:'选择提醒',candidates:[{id:'a',tool:'set_reminder',args:{id:42,time:'2099年4月1日20:00'},recommended:true}]};
 const f=fixture([['select_import_items',p],['search_todos',{query:'晨跑'}],['select_import_items',p]],{goal:'根据图片设置待办提醒',todos:[{id:42,text:'晨跑',status:'todo'}],requireAlarm:false});
 f.io.importMode=true;f.io.canImport=true;
 const r=await f.run();a.equal(r.state,'import_preview');a.equal(r.proposal.candidates[0].args.id,42);
 a.equal(JSON.parse(f.wire[1].messages.at(-1).content).code,'not_found');a.equal(f.alarms.size,0);
});
