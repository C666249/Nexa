const {test}=require('node:test'), A=require('node:assert/strict');
const {mkdtemp,readFile,writeFile,rename,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os'),{join}=require('node:path');
const W=require('./chat-wire'), R=require('./runtime');
const call=(id,name,args)=>({id,type:'function',function:{name,arguments:JSON.stringify(args)}});
const answer=(...calls)=>({role:'assistant',content:null,tool_calls:calls});
const text=content=>({role:'assistant',content});
function fakeProvider(transcript, profile=W.profiles.agnes) {
  const requests=[]; let i=0;
  return {requests,ask:opts=>W.ask({...opts,endpoint:'https://fixture.invalid/v1/chat/completions',key:'fixture',model:'fixture',profile,
    fetcher:async (_url,init)=>{
      const p=JSON.parse(init.body);requests.push(p);
      const next=transcript[i++]; if(!next) throw Error('fixture_exhausted');
      if(next.http)return new Response('',{status:next.http});
      const result={choices:[{index:0,message:next,finish_reason:next.tool_calls?'tool_calls':'stop'}]};
      return Response.json(result);
    }})};
}
async function fixture(t) {
  const dir=await mkdtemp(join(tmpdir(),'dot-harness-'));
  t.after(async()=>rm(dir,{recursive:true,force:true}));
  function store(name) {
    const path=join(dir,name+'.json');
    return {
      async read(){try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw e;}},
      async put(key,value){const db=await this.read();db[key]=value;await writeFile(path+'.new',JSON.stringify(db));await rename(path+'.new',path);}
    };
  }
  const journalDB=store('journal'), todos=store('todos'), alarms=store('mock-native-alarms');
  const journal={get:async(task,id)=>(await journalDB.read())[task+':'+id],
    set:(task,id,r)=>journalDB.put(task+':'+id,r)};
  const executions=[]; const faults=new Set();
  const fields={id:{type:'string'},title:{type:'string'},at:{type:'integer'},day:{type:'string'}};
  const tools=R.registry([
    {name:'find_notes',kind:'read',fields:{query:{type:'string'}},run:async()=>({items:[]})},
    {name:'find_todos',kind:'read',fields:{query:{type:'string'}},run:async({query})=>({items:Object.values(await todos.read()).filter(x=>x.title.includes(query))})},
    {name:'create_todo',kind:'write',fields:{id:fields.id,title:fields.title,day:fields.day},
      run:async(args)=>{executions.push('create:'+args.id);const current=(await todos.read())[args.id];if(current&&(current.title!==args.title||current.day!==args.day))throw Error('conflict');
        await todos.put(args.id,args);if(faults.has('after_create'))throw Error('lost ack');return {ok:true};},
      verify:async(args)=>{const record=(await todos.read())[args.id];return {verified:Object.entries(args).every(([k,v])=>record?.[k]===v)&&!faults.has('readback_down')};}},
    {name:'set_reminder',kind:'write',fields:{id:fields.id,at:fields.at},
      run:async(args)=>{executions.push('remind:'+args.id);if(!(await todos.read())[args.id])throw Error('missing record');
        await alarms.put(args.id,{...args,schedulerAck:!faults.has(args.id)});if(faults.has(args.id))throw Error('no ack');
        return {ok:true};},
      verify:async(args)=>{const alarm=(await alarms.read())[args.id];return {verified:alarm?.at===args.at&&alarm.schedulerAck};}}
  ]);
  const base=Date.UTC(2026,11,13,12);
  const effects=['精读','计时','复盘'].flatMap((s,i)=>{
    const id='fixture-todo-'+i,a='create-'+i;
    return [{id:a,tool:'create_todo',args:{id,title:s,day:'2026-12-'+(13+i)}},{id:'alarm-'+i,tool:'set_reminder',args:{id,at:base+i*86400000},after:[a]}];
  });
  const task={id:'training-3',mode:'action',text:'帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。',
    effects,allowed:['find_notes','find_todos','create_todo','set_reminder']};
  const run=(t,ask,extra={})=>R.run({task:t,tools,journal,ask,...extra});
  async function approve(task) {
    const x=await run(task,()=>A.fail('pre-consent request'));
    A.equal(x.status,'waiting_confirmation');
    return {...task,approvedScope:x.scope};
  }
  return {journal,dir,todos,alarms,run,approve,task,effects,executions,faults};
}
test('empty optional read + bad name/type + dependency deferral + three durable todos and three scheduler fixture receipts',async t=>{
  const f=await fixture(t), task=await f.approve(f.task);
  A.deepEqual(await f.todos.read(),{});
  const [a,b,c,d,e,g]=f.effects;
  const P=fakeProvider([
    answer(call('notes0','find_notes',{query:'六级'})),
    answer(call('bad0','invented_tool',{}),call('bad1','create_todo',{id:1,title:a.args.title}),call('early','set_reminder',b.args)),
    answer(call('a',a.tool,a.args),call('b',b.tool,b.args)),
    answer(call('c',c.tool,c.args),call('d',d.tool,d.args),call('e',e.tool,e.args),call('g',g.tool,g.args))
  ]);
  const events=[], result=await f.run(task,P.ask,{emit:e=>events.push(e)});
  A.equal(result.status,'verified_complete');
  A.equal(P.requests.length,4);
  const tools=P.requests[2].messages.filter(x=>x.role==='tool');
  A.equal(tools.find(x=>x.tool_call_id==='notes0').content,'{"items":[]}');
  A.equal(JSON.parse(tools.find(x=>x.tool_call_id==='bad0').content).code,'unavailable_tool');
  A.equal(JSON.parse(tools.find(x=>x.tool_call_id==='bad1').content).code,'invalid_type');
  A.equal(JSON.parse(tools.find(x=>x.tool_call_id==='early').content).code,'dependency_pending');
  A.deepEqual(Object.values(await f.todos.read()).map(x=>x.day),['2026-12-13','2026-12-14','2026-12-15']); A.equal(Object.keys(await f.alarms.read()).length,3);
  A.ok(result.goals.every(g=>g.state==='verified'));
  A.equal(events.filter(x=>x.type==='effect'&&x.state==='verified').length,6);
});
test('no tools, three false successes and no write: never green',async t=>{
 const f=await fixture(t);const task=await f.approve(f.task);
 const P=fakeProvider(Array.from({length:3},()=>text('三个待办和提醒都创建好了')));
 const x=await f.run(task,P.ask,{turns:3});A.equal(x.status,'incomplete');A.equal(x.text,undefined);A.equal(f.executions.length,0);
});
test('approval binds exact proposal; altered effect and changed dependencies return to confirmation',async t=>{
 const f=await fixture(t), task=await f.approve(f.task);
 for(const effects of [[{...f.effects[0],args:{...f.effects[0].args,title:'已被改动'}},...f.effects.slice(1)],
  [f.effects[0],{...f.effects[1],after:[]},...f.effects.slice(2)]]){
   const x=await f.run({...task,effects},()=>A.fail('unapproved'));
   A.equal(x.status,'waiting_confirmation');
 }
 A.deepEqual(await f.todos.read(),{});
});
test('partial, not verified: matching native record without scheduler acknowledgement',async t=>{
 const f=await fixture(t);const task=await f.approve(f.task);f.faults.add('fixture-todo-0');
 const calls=f.effects.map(g=>call(g.id,g.tool,g.args));
 const P=fakeProvider([answer(...calls),answer(call('retry','set_reminder',f.effects[1].args))]);
 const x=await f.run(task,P.ask,{turns:2});A.equal(x.status,'partial');
 A.equal(x.goals.find(g=>g.id==='alarm-0').state,'unknown');
 A.equal(f.executions.filter(s=>s==='remind:fixture-todo-0').length,1);
 A.equal((await f.alarms.read())['fixture-todo-0'].schedulerAck,false);
});
test('interrupted effect with lost ack: next run reconciles disk by stable ID, never creates twice',async t=>{
 const f=await fixture(t);const [g]=f.effects;
 const task=await f.approve({...f.task,effects:[g]});
 f.faults.add('readback_down');f.faults.add('after_create');
 const P=fakeProvider([answer(call('one',g.tool,g.args))]);
 A.equal((await f.run(task,P.ask,{turns:1})).status,'unverified');
 A.equal(Object.keys(await f.todos.read()).length,1);
 f.faults.delete('readback_down');
 const x=await f.run(task,()=>A.fail('should reconcile without model'));
 A.equal(x.status,'verified_complete'); A.equal(f.executions.length,1);
});
test('late model response after user cancellation cannot cause local write',async t=>{
 const f=await fixture(t);const task=await f.approve(f.task); const g=f.effects[0];
 const ctl=new AbortController();let release, entered;const ready=new Promise(r=>{entered=r;});
 const run=f.run(task,()=>new Promise(r=>{release=r;entered();}),{signal:ctl.signal});
 await ready;ctl.abort();const result=await run;
 release(answer(call('late',g.tool,g.args)));await new Promise(r=>setTimeout(r,5));
 A.equal(result.status,'cancelled');A.equal(f.executions.length,0);
});
test('plain chat uses normal Markdown; no write tool may receive approval from conversation text',async t=>{
 const f=await fixture(t);
 const P=fakeProvider([text('**自然回复**\n\n第一步：复盘。')]);
 const q={id:'talk',mode:'chat',text:'怎么学习？',effects:[],allowed:['find_notes']};
 const x=await f.run(q,P.ask);
 A.equal(x.status,'answered');A.equal(x.text,'**自然回复**\n\n第一步：复盘。');
 A.deepEqual(P.requests[0].tools.map(x=>x.function.name),['find_notes']);
});
test('one 5xx retry, no 429 retry, total wait deadline even if provider ignores signal',async t=>{
 const f=await fixture(t); const q={id:'talk',mode:'chat',text:'?',effects:[],allowed:[]};
 const p=fakeProvider([{http:503},text('好了')]);A.equal((await f.run(q,p.ask)).status,'answered'); A.equal(p.requests.length,2);
 const limited=fakeProvider([{http:429}]);A.equal((await f.run(q,limited.ask)).reason,'rate_limit'); A.equal(limited.requests.length,1);
 A.equal((await f.run(q,()=>new Promise(()=>{}),{ttl:20})).reason,'model_deadline');
});
test('no journal checkpoint before write: do not touch durable state',async t=>{
 const f=await fixture(t);const g=f.effects[0];const task=await f.approve({...f.task,effects:[g]});
 const p=fakeProvider([answer(call('one',g.tool,g.args))]);
 const x=await f.run(task,p.ask,{journal:{get:async()=>null,set:async()=>{throw Error('disk full');}}});
 A.equal(x.reason,'runtime_or_journal_failure');A.equal(f.executions.length,0);
});

test('identical blocked turn with regenerated call IDs stops before consuming full model budget',async t=>{
 const f=await fixture(t), task=await f.approve(f.task);
 const P=fakeProvider([answer(call('a1','same_wrong_tool',{})),answer(call('a2','same_wrong_tool',{}))]);
 const x=await f.run(task,P.ask);
 A.equal(x.reason,'no_progress');A.equal(P.requests.length,2);A.equal(f.executions.length,0);
});
