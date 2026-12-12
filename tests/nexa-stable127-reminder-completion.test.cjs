const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),Core=require('../ui/nexa-agent-core.js'),Client=require('../ui/nexa-agent-client.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),css=fs.readFileSync('ui/nexa.css','utf8');
test('reminder ID normalization and control-envelope rejection preserve runtime guards',()=>{
 const cmd={tool:'set_reminder',args:{id:'17967279653598',time:'今天中午十二点'}},expected={tool:'set_reminder',args:{id:17967279653598,time:'今天中午十二点'}};
 a.deepEqual(Core.parseReply(JSON.stringify(cmd)),expected);a.deepEqual(Core.parseReply(JSON.stringify({reply:JSON.stringify(cmd)})),expected);a.deepEqual(Core.parseReply(JSON.stringify(JSON.stringify(cmd))),expected);
 a.throws(()=>Core.validate('set_reminder',{id:'1e3',time:'中午十二点'}));a.throws(()=>Core.validate('set_reminder',{id:'9999999999999999',time:'中午十二点'}));
 a.throws(()=>Core.createRuntime({}).prepare('set_reminder',expected.args));a.throws(()=>Core.parseReply(JSON.stringify({reply:'{"tool":"delete_todo","args":{"id":1}}'})));
 a.equal(Client.displayReply(JSON.stringify(JSON.stringify(cmd))),null);a.equal(Client.displayReply('"{"tool": "set_reminder", "args":'),null);a.equal(Client.replyPrefix(JSON.stringify({reply:JSON.stringify(cmd)})),'');
});
test('local reminder executes create then set with actual receipt, reuses existing, and never creates on invalid time',()=>{
 const src=j.slice(j.indexOf(' function explicitReminderIntent('),j.indexOf(' function send(fromButton=false)'));
 function fixture(existing=[],valid=true,success=true){
  const calls=[],replies=[],turn={lastCreatedTodo:null};let next=42;
  const runtime={read:()=>({ok:true,rows:existing,next_offset:null}),prepare:(name,args)=>({name,args}),resolveRecord:(kind,id)=>existing.find(x=>x.id===id)||{kind:'todo',id,title:'打印准考证'}};
  const env={turn,runtime,generation:1,closed:false,parseReminderRegexCommand:s=>s.startsWith('提醒我')?{action:'addTodo',text:'打印准考证',reminderTime:'今天中午十二点'}:null,parseReminderTimeSpec:()=>({status:valid?'ok':'past',message:'时间已过'}),setBusy(){},beginTool:()=>()=>{},bubble:(_,s)=>replies.push(s),executeWrite:(plan)=>{calls.push(plan);if(plan.name==='create_todo')turn.lastCreatedTodo={kind:'todo',id:next,title:plan.args.text};return plan.name==='create_todo'||success;}};
  return {calls,replies,...new Function(...Object.keys(env),src+';return {localReminderIntent,runLocalReminder};')(...Object.values(env))};
 }
 const f=fixture(),intent=f.localReminderIntent('提醒我中午12点打印准考证',[]);f.runLocalReminder(intent,1);a.deepEqual(f.calls.map(x=>x.name),['create_todo','set_reminder']);a.equal(f.calls[1].args.id,42);
 const row={kind:'todo',id:88,title:'打印准考证',detail:'未完成'},g=fixture([row]);g.runLocalReminder(intent,1);a.deepEqual(g.calls.map(x=>x.name),['set_reminder']);a.equal(g.calls[0].args.id,88);
 const k=fixture([],false);k.runLocalReminder(intent,1);a.equal(k.calls.length,0);a.match(k.replies[0],/时间已过/);
 const fail=fixture([],true,false);fail.runLocalReminder(intent,1);a.match(fail.replies[0],/未确认设置成功/);
 const h=fixture([row]),resume=h.localReminderIntent('继续设置提醒吧',[{role:'user',content:'提醒我中午12点打印准考证'},{role:'user',source:'tool',content:JSON.stringify({tool_result:'create_todo',result:{ok:true,rows:[row]}})}]);a.equal(resume.action,'resumeReminder');h.runLocalReminder(resume,1);a.deepEqual(h.calls.map(x=>x.name),['set_reminder']);a.equal(h.calls[0].args.id,88);
 a.equal(h.localReminderIntent('不要提醒我中午12点打印准考证',[]),null);a.match(j,/turn\?\.reminderRequired&&!turn.reminderDone/);a.match(j,/if\(localOnly\)\{runLocalReminder\(localReminder,token\);return;\}/);a.match(j,/const localOnly=localReminder&&!constraints.anchor&&!text.includes\('确认'\)&&!constraints.onlyRead/);a.match(css,/button.nexa-agent-memory-entry:active\{background:transparent!important;box-shadow:none!important/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa-agent-client.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
test('real Nexa time parser recognizes the reported noon command and refuses expired time',()=>{
 const html=fs.readFileSync('ui/todo.html','utf8'),from=html.indexOf('function aiReminderChineseNumber('),to=html.indexOf('// ===== Regex Command Parser',from);
 a.ok(from>=0&&to>from);
 const FixedDate=class extends Date{constructor(...args){super(...(args.length?args:[FixedDate.now()]));}static now(){return new Date(2026,11,11,7,0,0).getTime();}};
 const f=new Function('Date',html.slice(from,to)+';return {parseReminderRegexCommand,parseReminderTimeSpec};')(FixedDate);
 const r=f.parseReminderRegexCommand('提醒我中午12点打准考证');a.equal(r.action,'addTodo');a.equal(r.text,'打准考证');a.equal(r.reminderTime,'中午12点');a.equal(new Date(r.reminderAt).getHours(),12);
 a.equal(f.parseReminderTimeSpec('今天中午十二点',new Date(2026,11,11,13,0).getTime()).status,'past');
});
