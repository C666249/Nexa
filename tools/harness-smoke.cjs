// Optional browser integration. Use an isolated browser context, no real keys or Android data.
const {chromium}=require('playwright');
const a=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const goal='帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。';
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:412,height:915},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.route(/^https?:/,route=>route.abort());
  await page.addInitScript(()=>{
   localStorage.setItem('todo_ai_agnes_key','fixture');
   localStorage.setItem('todo_ai_provider','agnes');
   const alarms=window.testAlarms={},requests=window.testRequests=[];
   window.AndroidBridge={
    scheduleTodoReminder(id,title,status,time){alarms[id]=time;return 'ok';},
    verifyAgentReminder(id,time){return alarms[id]===time;}
   };
   window.fetch=async(url,init)=>{
    if(!String(url).endsWith('/chat/completions'))throw Error('offline fixture');
    const request=JSON.parse(init.body);requests.push(request);
    const last=request.messages.at(-1);
    const call=(name,args)=>({content:null,tool_calls:[{id:'id_'+name,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
    const message=last.content==='怎么练听力？'?{content:'建议从听写开始。'}:
     last.role!=='tool'?call('search_notes',{query:'无资料'}):
     last.tool_call_id==='id_search_notes'?call('schedule_todos',{tasks:[1,2,3].map(i=>{
      const d=new Date();d.setDate(d.getDate()+i);
      return {date:[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),time:'20:00',text:'浏览器阅读练习 '+i,items:['分析错因']};
     })}):{content:'模型的未核验宣称'};
    return Response.json({choices:[{message,finish_reason:message.tool_calls?'tool_calls':'stop'}]});
   };
  });
  await page.goto(pathToFileURL(path.resolve('ui/todo.html')).href);
  const send=async text=>{
   await page.locator('#aiChatInput').fill(text);
   await page.locator('#aiChatInput').press('Control+Enter');
  };
  const read=()=>page.evaluate(()=>({rows:JSON.parse(localStorage.getItem('todo_glass_data')||'[]').filter(t=>t.text.startsWith('浏览器阅读练习')),alarms:window.testAlarms,requests:window.testRequests.length,text:document.querySelector('#aiChatMessages').innerText.slice(-750)}));
  try{
   await page.evaluate(()=>window.openAiChat());
   await send('怎么练听力？');
   await page.getByText('建议从听写开始。',{exact:false}).first().waitFor();
   await send(goal);
   const confirm=page.getByRole('button',{name:'确认执行',exact:true});
   await confirm.waitFor();
   const preview=await read();a.equal(preview.rows.length,0);a.equal(Object.keys(preview.alarms).length,0);
   await page.locator('.nexa-agent-confirm-actions').getByText('取消',{exact:true}).last().click();
   await confirm.waitFor({state:'hidden'});a.equal((await read()).rows.length,0);
   await send(goal);await confirm.waitFor();a.equal((await read()).rows.length,0);
   await confirm.click();
   await page.waitForFunction(()=>document.querySelector('#aiChatMessages').innerText.includes('已核验 3 条待办、3 条原生提醒'));
   const r=await read();a.equal(r.rows.length,3);a.equal(Object.keys(r.alarms).length,3);
   for(const t of r.rows){a.equal(Number(r.alarms[t.id]),t.reminderAt);a.equal(new Date(t.reminderAt).getHours(),20);}
   a.ok(!r.text.includes('模型的未核验宣称'));
   a.equal(await page.evaluate(()=>window.testRequests.at(-1).messages.at(-1).tool_call_id),'id_schedule_todos');
   await page.reload();await page.evaluate(()=>window.openAiChat());
   a.equal((await read()).rows.length,3);a.equal((await read()).requests,0);
   a.deepEqual(errors,[]);
   console.log('PASS isolated Chromium: chat, empty lookup, reject, approve, 3 stored todos, 3 simulated alarms, no replay on reload');
  }catch(e){console.error({errors,state:await read()});throw e;}
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
