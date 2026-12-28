const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
try{for(const mode of ['confirm','cancel','stop']){
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'Asia/Shanghai'});page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2030-04-01T09:00:00+08:00'));
await page.addInitScript(mode=>{localStorage.setItem('todo_glass_onboarding_v1','skipped');localStorage.setItem('todo_ai_provider','deepseek');localStorage.setItem('todo_ai_deepseek_key','fixture-key');localStorage.setItem('todo_ai_agnes_key','fixture-only');localStorage.setItem('todo_glass_data','[]');localStorage.setItem('nexa_agent_conversations_v1',JSON.stringify([{id:'old_A',title:'旧会话',updated:Date.now()-5000,rows:[{type:'message',role:'user',text:'旧题'},{type:'message',role:'ai',text:'旧回答'}],draft:''}]));window.wire=[];window.scheduled=[];window.AndroidBridge={scheduleTodoReminder(id,title,status,time){scheduled.push({id:+id,time:+time});return 'ok'},verifyAgentReminder(id,time){return scheduled.some(x=>x.id===+id&&x.time===+time)}};
window.fetch=async(url,init)=>{if(!url.endsWith('/chat/completions'))throw Error('blocked');const n=wire.push({url,body:JSON.parse(init.body)});if(mode==='stop'&&n===1)await new Promise(r=>window.release=r);const tasks=[2,3,4].map(i=>({text:'精读 '+i,date:'2030-04-0'+i,time:'20:00',items:['复盘错因']}));const delta=n===1?{tool_calls:[{index:0,id:'proposal_1',type:'function',function:{name:'schedule_todos',arguments:JSON.stringify({tasks,objective:{todos:3,reminders:3,days:3}})}}]}:{content:'真实结果核验。'};return new Response('data: '+JSON.stringify({choices:[{index:0,delta,finish_reason:delta.tool_calls?'tool_calls':'stop'}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});};},mode);
await page.goto(pathToFileURL(resolve('ui/todo.html')).href);await page.evaluate(()=>openAiChat());
const history=async()=>page.getByRole('button',{name:'打开对话历史'}).tap();
await history();await page.getByRole('button',{name:'新建对话'}).tap();
await page.locator('#aiChatInput').fill('帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。');await page.locator('#aiChatSend').tap();
const inspect=()=>page.evaluate(()=>({todos:JSON.parse(localStorage.getItem('todo_glass_data')||'[]'),versions:JSON.parse(localStorage.getItem('nexa_agent_versions_v1')||'[]'),alarms:scheduled,wire,archive:JSON.parse(localStorage.getItem('nexa_agent_conversations_v1')||'[]')}));
if(mode==='stop'){await page.waitForFunction(()=>!!window.release);}else{await page.getByRole('button',{name:'确认执行',exact:true}).waitFor();}
assert.equal((await inspect()).todos.length,0);
await history();await page.getByRole('button',{name:'旧会话',exact:true}).tap();assert.equal(await page.locator('#aiChatSend').isVisible(),false);assert.equal(await page.getByRole('button',{name:'确认执行',exact:true}).count(),0);
await page.locator('#aiProviderBtn').tap();await page.getByText('下一轮生效',{exact:false}).waitFor();
assert.equal((await inspect()).wire.length,1);assert.equal((await inspect()).todos.length,0);
await page.getByRole('button',{name:'返回正在处理的会话'}).tap();
if(mode==='stop'){await page.locator('#aiChatSend').tap();await page.evaluate(()=>window.release());}
else if(mode==='cancel')await page.locator('.nexa-agent-confirm-actions').getByText('取消',{exact:true}).tap();
else await page.getByRole('button',{name:'确认执行',exact:true}).tap();
await page.waitForFunction(()=>document.querySelector('#aiChatSend').dataset.mode!=='stop');await page.waitForTimeout(300);
const result=await inspect();assert.equal(result.todos.length,mode==='confirm'?3:0);assert.equal(result.alarms.length,mode==='confirm'?3:0);assert.ok(result.wire.every(w=>w.url.includes('deepseek')));assert.ok(!result.archive.find(s=>s.id==='old_A').rows.some(r=>r.type==='work'||r.type==='receipt'));assert.deepEqual(errors,[]);console.log('PASS '+mode+' with ownership, isolated tool approval and fixed provider');await page.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
