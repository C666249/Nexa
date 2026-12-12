'use strict';
// DOT | Nexa 153 and historical 154: replay through the actual Web UI.
// Run from a Git checkout containing both release objects. Playwright is test-only.
// No user profile, service calls or Android alarms. The HTTP wire and native bridge are fixtures.
// The Nexa page, provider decoder, Work loop, approvals, localStorage and journal are production code.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const base='c3a9dc371bd8ec593c9db4d6177c0582260be165',historical='365134fefd1f4e3b5d549550d7ae7cd2ef32994a';
const goal='帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。';
// A passing test means that the historical behavior, including its defects, reproduced.
// short: insufficient slots; reuse: every alarm incorrectly reuses the first ID.
// partial: the bridge records a timestamp, then fails to acknowledge the second alarm.
// rewrite: return plain prose for a retry of an optional empty lookup.
// shift/fromNow/ambiguity: same model time, original-vs-now and narrowing probes.
const assets=new Map();
function file(sha,path){
  const name=sha+':ui/'+path;
  if(!assets.has(name))assets.set(name,execFileSync('git',['show',name],{maxBuffer:8*1024*1024}));
  return assets.get(name);
}
async function run(browser,sha,mode){
  const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai',
    locale:'zh-CN',isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://dot-fixture.test'||!/^\/[\w.-]+\.(css|js|html)$/.test(u.pathname))return route.abort();
    const ext=u.pathname.split('.').pop(),contentType=({html:'text/html',js:'text/javascript',css:'text/css'})[ext]+'; charset=utf-8';
    return route.fulfill({body:file(sha,u.pathname.slice(1)),contentType});
  });
  await page.clock.setFixedTime(new Date('2030-04-01T09:00:00+08:00'));
  await page.addInitScript(mode=>{
    localStorage.setItem('todo_glass_onboarding_v1','skipped');
    localStorage.setItem('todo_ai_provider','deepseek');
    localStorage.setItem('todo_ai_deepseek_key','offline-fixture');
    const events=window.events=[],native=window.native={};
    const target=Date.parse('2030-04-02T09:00:00+08:00');
    if(['shift','fromNow','ambiguity'].includes(mode)){
      const seed=[{id:11,text:'完成明早两篇仔细阅读',status:'todo',category:'全部',createdAt:Date.now(),reminderAt:target},
                  {id:12,text:'完成三篇仔细阅读',status:'todo',category:'全部',createdAt:Date.now(),reminderAt:target}];
      if(mode==='ambiguity')seed.push({id:13,text:'完成今晚两篇仔细阅读',status:'todo',category:'全部',createdAt:Date.now(),reminderAt:target});
      localStorage.setItem('todo_glass_data',JSON.stringify(seed));
    }
    window.AndroidBridge={
      scheduleTodoReminder(id,text,status,time){
        native[id]=time;
        if(mode==='partial'&&Object.keys(native).length===2)return '失败: fixture';
        return 'ok';
      },
      verifyAgentReminder(id,time){return native[id]===time;}
    };
    const steps=[{tool:'compose',purpose:'制定三日训练计划'}];
    if(mode==='rewrite')steps.unshift({tool:'search_notes',purpose:'可选参考资料'});
    for(let i=1;i<=(mode==='short'?1:3);i++){
      steps.push({tool:'create_todo',purpose:'创建训练'+i},{tool:'set_reminder',purpose:'设置第'+i+'条提醒'});
    }
    let created=0;
    window.fetch=async(url,init)=>{
      const body=JSON.parse(init.body),p=body.messages[0].content;
      const todos=JSON.parse(localStorage.getItem('todo_glass_data')||'[]');
      let value;
      if(['shift','fromNow','ambiguity'].includes(mode)){
        if(!events.length){events.push('lookup');value={tool:'search_todos',args:{query:'完成两篇仔细阅读'}};}
        else if(mode==='ambiguity'&&events.length===1){events.push('narrow');value={tool:'search_todos',args:{query:'完成明早两篇仔细阅读'}};}
        else if(!events.includes('clock')){events.push('clock');value={tool:'set_reminder',args:{id:11,time:'1小时后'}};}
        else{events.push('reply');value={reply:'操作完成。'};}
      }
      else if(mode==='invented'){events.push('reply');value={reply:'已为你创建待办「复习英语」。'};}
      else if(p.includes(NexaWork.protocol)){events.push('plan');value={title:'三天阅读',steps};}
      else if(p.includes('仅为当前检索')){events.push('rewrite');value='没有参考笔记，可以直接制定计划。';}
      else if(p.includes('生成一个 search_notes')){events.push('search');value={tool:'search_notes',args:{query:'六级阅读'}};}
      else if(p.includes('只完成当前步骤的分析')){events.push('compose');value={reply:'第一天精读，第二天计时，第三天复盘。'};}
      else if(p.includes('生成一个 create_todo')){events.push('proposal');created++;value={tool:'create_todo',args:{text:'六级阅读第'+created+'天'}};}
      else if(p.includes('生成一个 set_reminder')){
        events.push('remind');const id=todos.find(t=>t.text==='六级阅读第'+(mode==='reuse'?1:created)+'天').id;
        value={tool:'set_reminder',args:{id,time:'2030年4月'+(1+created)+'日20:00'}};
      }else throw Error('Unexpected provider request');
      const text=typeof value==='string'?value:JSON.stringify(value);
      const sse=JSON.stringify({choices:[{index:0,delta:{content:text},finish_reason:'stop'}]});
      return new Response('data: '+sse+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
    };
  },mode);
  try{
    await page.goto('http://dot-fixture.test/todo.html');
    await page.evaluate(()=>openAiChat());
    const timing=['shift','fromNow','ambiguity'].includes(mode);
    await page.locator('#aiChatInput').fill(timing?(mode==='fromNow'?'把完成两篇仔细阅读的提醒改为从现在开始1小时后':'把完成两篇仔细阅读的提醒延后1小时'):mode==='invented'?'帮我创建待办：复习英语':goal);
    await page.locator('#aiChatSend').tap();
    const approvals=[];let cancelledPanel=false;
    if(timing){
      await page.waitForFunction(()=>window.events.includes('reply')||document.querySelector('.nexa-agent-confirm-actions button')||(!document.querySelector('#aiProviderBtn').disabled));
      if(await page.locator('.nexa-agent-confirm-actions button').count()){cancelledPanel=true;await page.locator('.nexa-agent-confirm-actions button').first().tap();}
    }else if(mode==='invented'){
      await page.waitForFunction(()=>document.querySelector('#aiChatMessages').innerText.includes('已为你创建待办'));
    }else{
      for(let i=0;i<=6;i++){
        await page.waitForFunction(()=>['done','failed','waiting'].includes(document.querySelector('.nx-plan')?.dataset.phase));
        const phase=await page.locator('.nx-plan').getAttribute('data-phase');
        if(phase!=='waiting')break;
        const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('todo_glass_data')||'[]').length);
        if(!approvals.length)assert.equal(before,0);
        const confirm=page.getByRole('button',{name:'确认执行',exact:true});
        if(mode==='rewrite'){cancelledPanel=true;await page.locator('.nexa-agent-confirm-actions button').first().tap();break;}
        await confirm.tap();approvals.push(before);
      }
    }
    const result=await page.evaluate(()=>{
      const records=JSON.parse(localStorage.getItem('todo_glass_data')||'[]');
      const work=JSON.parse(localStorage.getItem('nexa_agent_conversations_v1')||'[]')[0]?.rows.find(x=>x.type==='work')?.data;
      return {events:window.events,times:records.filter(t=>Number(window.native[t.id])===t.reminderAt).map(t=>aiReminderFormatDateTime(t.reminderAt)).sort(),clock:records.find(t=>t.id===11)?aiReminderFormatDateTime(records.find(t=>t.id===11).reminderAt):undefined,nonTarget:records.filter(t=>[12,13].includes(t.id)).map(t=>aiReminderFormatDateTime(t.reminderAt)),phase:document.querySelector('.nx-plan')?.dataset.phase,
        heading:document.querySelector('.nx-plan .nx-title')?.textContent,
        displayed:document.querySelector('.nx-plan .nx-count b')?.textContent,
        last:[...document.querySelectorAll('#aiChatMessages .ai-chat__msg--ai .ai-chat__bubble')].slice(1).at(-1)?.textContent.trim(),
        todos:records.length,hostAlarmRecords:Object.keys(window.native).length,workReceipts:work?.receipts.length,
        todayCreatedCount:records.filter(t=>new Date(t.createdAt).getDate()===1).length,
        matches:records.filter(t=>Number(window.native[t.id])===t.reminderAt).length};
    });
    assert.deepEqual(errors,[]);
    if(mode==='invented'){assert.equal(result.todos,0);assert.match(result.last,/已为你创建/);}
    if(mode==='short'){assert.equal(result.heading,'已完成三天阅读');assert.equal(result.displayed,'4 / 4');assert.equal(result.phase,'done');assert.equal(result.matches,1);assert.equal(result.todos,1);assert.equal(result.workReceipts,2);}
    if(mode==='full'){assert.equal(approvals.length,6);assert.deepEqual(result.times,['2030-04-02 20:00','2030-04-03 20:00','2030-04-04 20:00']);assert.equal(result.todayCreatedCount,3);assert.equal(result.phase,'done');assert.equal(result.matches,3);assert.equal(result.todos,3);assert.equal(result.workReceipts,6);}
    if(mode==='reuse'){assert.equal(result.todos,sha===base?3:2);assert.equal(result.matches,1);assert.equal(result.phase,sha===base?'done':'failed');}
    if(mode==='partial'){assert.equal(result.phase,'failed');assert.equal(result.matches,2);assert.equal(result.workReceipts,3);}
    if(mode==='rewrite'){assert.equal(result.phase,sha===base?'paused':'failed');assert.equal(result.todos,0);}
    if(mode==='rewrite')assert.equal(cancelledPanel,sha===base);
    if(timing){
      assert.equal(result.todos,mode==='ambiguity'?3:2);
      assert.ok(result.nonTarget.every(t=>t==='2030-04-02 09:00'));
      assert.equal(result.clock,sha===base?'2030-04-01 10:00':mode==='shift'?'2030-04-02 10:00':'2030-04-02 09:00');
      assert.equal(cancelledPanel,mode==='ambiguity'&&sha===historical);
      if(mode==='fromNow'){assert.deepEqual(result.events,[]);if(sha===historical)assert.match(result.last,/暂不支持/);}
    }
    return {version:sha===base?153:154,mode,approvals:approvals.length,cancelledPanel,...result};
  }catch(e){console.error({mode,sha,errors,text:await page.locator('#aiChatModal').innerText(),events:await page.evaluate(()=>window.events)});throw e;}
  finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const cases=[];
  for(const sha of [base,historical])for(const mode of ['invented','short','full','rewrite','partial','reuse','shift','fromNow','ambiguity'])cases.push(await run(browser,sha,mode));
  console.log(JSON.stringify({researcher:'Dot',fixture:'offline SSE + mock bridge; browser localStorage',browser:browser.version(),base,historical,cases},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
