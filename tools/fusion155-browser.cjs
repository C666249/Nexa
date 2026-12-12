// Historical scenarios from Dot 89b036b, driven through the real 155 page. No provider access.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path');
const scenario='帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。';
const cases=['invented','short','full','rewrite','partial','reuse','shift','fromNow','ambiguity','cancel','late','lost','analysis','probe','repair'];
async function run(browser,mode){
 const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai',locale:'zh-CN',
  isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 const errors=[];
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https?:/,r=>r.abort());
 await page.clock.setFixedTime(new Date('2030-04-01T09:00:00+08:00'));
 await page.addInitScript(mode=>{
  const provider=['rewrite','full','probe','analysis','repair'].includes(mode)?'agnes':'deepseek';
  localStorage.setItem('todo_ai_provider',provider);localStorage.setItem('todo_ai_'+provider+'_key','offline-fixture');
  localStorage.setItem('todo_glass_onboarding_v1','skipped');
  const timing=['shift','fromNow','ambiguity','reuse'].includes(mode);
  if(!localStorage.getItem('todo_glass_data')){
   const rows=['完成明早两篇仔细阅读','完成三篇仔细阅读','完成今晚两篇仔细阅读'].slice(0,mode==='ambiguity'?3:2);
   localStorage.setItem('todo_glass_data',JSON.stringify(timing?rows.map((text,i)=>({id:11+i,text,status:'todo',category:'全部',createdAt:Date.now(),reminderAt:Date.parse('2030-04-02T09:00:00+08:00')})):[]));
  }
  const native=window.scheduled=JSON.parse(localStorage.getItem('mock_alarms')||'[]');
  window.AndroidBridge={
   scheduleTodoReminder(id,title,status,time){
    native.push({id:+id,time:+time});localStorage.setItem('mock_alarms',JSON.stringify(native));
    return mode==='partial'&&native.length===2?'失败: no ack':'ok';
   },
   verifyAgentReminder(id,time){return native.some(x=>x.id===+id&&x.time===+time);}
  };
  const wire=window.wire=[];
  window.fetch=async(url,init)=>{
   if(!url.endsWith('/chat/completions'))throw Error('blocked');
   const body=JSON.parse(init.body),n=wire.push(body),prev=body.messages.at(-1);
   const call=(name,args)=>({tool_calls:[{index:0,id:'request_'+n,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
   const tasks=[2,3,4].map(i=>({text:'精读 '+i,date:'2030-04-0'+i,time:'20:00',items:['复盘错因']}));
   let delta;
   if(mode==='probe')delta=n===1?call('probe_receipt',{}):{content:JSON.parse(prev.content).receipt};
   else if(mode==='analysis')delta=n===1?call('create_todo',{text:'未授权'}):{content:'**建议**：先读题。'};
   else if(mode==='invented')delta={content:'已经全部帮你办妥啦。'};
   else if(mode==='short')delta=n===1?call('schedule_todos',{tasks:tasks.slice(0,1)}):{content:'我都办好了。'};
   else if(timing){
    if(n===1||mode==='ambiguity'&&n===2)delta=call('search_todos',{query:n===1?'完成两篇仔细阅读':'完成明早两篇仔细阅读'});
    else if(n===2||mode==='ambiguity'&&n===3||mode==='reuse'&&n===3)delta=call('set_reminder',{id:11,time:n===3?'2小时后':'1小时后'});
    else delta={content:'已完成。'};
   }else if(mode==='rewrite'&&n===1)delta=call('search_notes',{query:'六级阅读'});
   else if(mode==='repair'&&n<=2)delta=n===1?call('wrong_tool',{}):call('schedule_todos',{tasks:[{...tasks[0],junk:true}]});
   else if(prev.tool_call_id&&JSON.parse(prev.content).verified)delta={content:'已为你创建 99 条待办。'};
   else delta=call('schedule_todos',{tasks,objective:{todos:3,reminders:3,days:3}});
   if(mode==='late'&&n===1)await new Promise(r=>window.release=r);
   const parts=delta.tool_calls?[{reasoning_content:'ephemeral-private'},delta,{}]:[delta];
   const chunks=parts.map((d,i)=>'data: '+JSON.stringify({choices:[{index:0,delta:d,finish_reason:i===parts.length-1?(delta.tool_calls?'tool_calls':'stop'):null}]})+'\n\n');
   return new Response(chunks.join('')+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
  };
 },mode);
 const inspect=()=>page.evaluate(()=>{
  const text=k=>localStorage.getItem(k)||'[]',history=text('nexa_agent_conversations_v1'),cards=JSON.parse(history)[0]?.rows.filter(r=>r.type==='work').map(r=>r.data)||[];
  return {rows:JSON.parse(text('todo_glass_data')),native:window.scheduled,requests:window.wire.length,
   versions:JSON.parse(text('nexa_agent_versions_v1')).length,leak:/ephemeral-private|offline-fixture/.test(history),
   receipts:cards.map(c=>c.receipts.length),phase:document.querySelector('.nx-plan')?.dataset.phase,goal:document.querySelector('.nx-plan')?.dataset.goal,
   heading:document.querySelector('.nx-plan .nx-title')?.textContent,last:[...document.querySelectorAll('.ai-chat__msg--ai .ai-chat__bubble')].at(-1)?.textContent,
   codes:window.wire.map(q=>q.messages.at(-1)).filter(m=>m.role==='tool').map(m=>JSON.parse(m.content).code||'ok')};
 });
 try{
  await page.goto(pathToFileURL(resolve('ui/todo.html')).href);
  await page.evaluate(()=>openAiChat());
  if(mode==='probe'){
   await page.evaluate(()=>NexaAgent.settings());
   await page.getByRole('button',{name:'测试连接',exact:true}).tap();
   await page.getByText(/双轮工具验证通过/).waitFor();
   const s=await inspect();assert.equal(s.requests,2);assert.equal(s.rows.length,0);
   assert.ok(await page.evaluate(()=>window.wire.every(q=>q.tools.length===1&&q.tools[0].function.name==='probe_receipt')));
   return {mode,requests:s.requests};
  }
  const timing=['shift','fromNow','ambiguity','reuse'].includes(mode);
  const input=timing?(mode==='fromNow'?'把完成两篇仔细阅读的提醒改为从现在开始1小时后':'把完成两篇仔细阅读的提醒延后1小时'):
   mode==='invented'?'帮我创建待办：复习英语':mode==='analysis'?'只分析这份计划，不要执行':scenario;
  await page.locator('#aiChatInput').fill(input);await page.locator('#aiChatSend').tap();
  if(mode==='late'){
   await page.waitForFunction(()=>!!window.release);
   await page.locator('#aiChatSend').tap();await page.evaluate(()=>window.release());
   await page.getByRole('button',{name:'打开对话历史'}).tap();await page.getByRole('button',{name:'新建对话'}).tap();
  }else if(!['invented','short','analysis'].includes(mode)){
   const confirm=page.getByRole('button',{name:'确认执行',exact:true});await confirm.waitFor();
   const before=await inspect();assert.equal(before.versions,0);assert.equal(before.native.length,0);assert.equal(before.phase,'waiting');
   assert.equal(before.rows.length,timing?(mode==='ambiguity'?3:2):0);
   const preview=await page.locator('.nexa-agent-choice-scroll').innerText();
   if(timing)assert.ok(preview.includes('完成明早两篇仔细阅读'));
   else assert.ok(preview.includes('3 条待办、3 条提醒')&&preview.includes('2030-04-04'));
   if(mode==='cancel'||mode==='ambiguity')await page.locator('.nexa-agent-confirm-actions').getByText('取消',{exact:true}).tap();
   else await confirm.tap();
  }
  await page.waitForFunction(()=>window.wire.length>0&&document.querySelector('#aiChatSend').dataset.mode!=='stop');
  const s=await inspect();assert.equal(s.leak,false);assert.deepEqual(errors,[]);
  if(['short','invented','analysis','late','cancel'].includes(mode)){
   assert.equal(s.rows.length,0);assert.equal(s.versions,0);assert.notEqual(s.phase,'done');assert.doesNotMatch(s.last||'',/办好|办妥|已完成/);
   if(mode==='short')assert.ok(s.codes.includes('coverage'));
   if(mode==='analysis')assert.ok(s.last.includes('建议'));
  }else if(timing){
   const target=Date.parse(mode==='fromNow'?'2030-04-01T10:00:00+08:00':mode==='ambiguity'?'2030-04-02T09:00:00+08:00':'2030-04-02T10:00:00+08:00');
   assert.equal(s.rows.find(t=>t.id===11).reminderAt,target);assert.equal(s.native.length,mode==='ambiguity'?0:1);
   assert.ok(s.rows.filter(x=>x.id!==11).every(t=>t.reminderAt===Date.parse('2030-04-02T09:00:00+08:00')));
   if(mode==='reuse')assert.ok(s.codes.includes('duplicate'));
  }else if(mode==='partial'){
   assert.equal(s.phase,'failed');assert.equal(s.rows.length,2);assert.equal(s.native.length,2);
   assert.deepEqual(s.receipts,[3]);assert.ok(s.heading.includes('部分完成'));
  }else{
   assert.equal(s.goal,'fulfilled');assert.equal(s.phase,'done');assert.equal(s.rows.length,3);assert.equal(s.versions,6);
   assert.deepEqual(s.receipts,[6]);assert.equal(new Set(s.native.map(x=>x.id)).size,3);
   for(const t of s.rows){
    const ts=Date.parse('2030-04-0'+t.text.at(-1)+'T20:00:00+08:00');
    assert.equal(t.createdAt,ts);assert.equal(t.reminderAt,ts);assert.equal(s.native.find(x=>x.id===t.id).time,ts);
   }
   assert.doesNotMatch(s.last,/99/);if(mode==='repair')assert.deepEqual(s.codes,['unknown_tool','unknown_parameter','ok']);
   if(mode==='rewrite')assert.equal(s.codes[0],'empty');
  }
  if(['lost','full','partial'].includes(mode)){
   if(mode==='lost')await page.evaluate(()=>{
    const k='nexa_agent_conversations_v1',v=JSON.parse(localStorage.getItem(k)),w=v[0].rows.find(x=>x.type==='work').data;
    const last=w.receipts.pop(),c=last.changes[0];
    w.inflight={operationId:w.id+'/5',effectId:last.effectId,name:last.name,index:5,args:{id:c.id},alarm:c.alarm};
    w.done.pop();w.phase='running';localStorage.setItem(k,JSON.stringify(v));
   });
   await page.reload();await page.evaluate(()=>openAiChat());
   await page.locator('.nx-plan').first().waitFor({state:'attached'});
   const after=await inspect();assert.equal(after.requests,0);assert.equal(after.rows.length,s.rows.length);assert.equal(after.native.length,s.native.length);
   assert.equal(after.phase,mode==='partial'?'paused':'done');
  }
  return {mode,requests:s.requests,todos:s.rows.length,alarms:s.native.length,receipts:s.receipts,phase:s.phase};
 }catch(e){console.error(mode,errors,await inspect());throw e;}
 finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{for(const mode of cases)console.log(JSON.stringify(await run(browser,mode)));}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
