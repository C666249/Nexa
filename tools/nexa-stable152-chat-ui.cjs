// Optional Playwright smoke test, separate from the dependency-free Node suite.
// CHROMIUM_PATH=/path/to/chrome node tools/nexa-stable152-chat-ui.cjs
// Optional argument: compare the same synthetic archive in an older ui/ folder.
// No real profiles, requests to model providers, or Android alarms are used.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ui=path.resolve(__dirname,'../ui');

async function exercise(browser,source,turns,baseline=false) {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.setDefaultTimeout(4500);
 const errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),file=path.join(source,path.basename(u.pathname));
  if(u.origin!=='http://nexa.test'){external.push(u.origin);return route.abort();}
  if(!/\.(?:html|js|css)$/.test(file)||!fs.existsSync(file))return route.abort();
  return route.fulfill({path:file});
 });
 await page.addInitScript(n=>{
  localStorage.setItem('todo_glass_onboarding_v1','skipped');
  const rows=Array.from({length:n},(_,i)=>[
   {type:'message',role:'user',text:'这是我的第 '+i+' 个问题，帮我查找待办'},
   {type:'trace',elapsed:i*.123,items:Array.from({length:8},(_,k)=>({kind:'tool',state:k===7?'running':k===6?'failure':'success',toolId:'search_todos',label:'检索待办 '+i+'-'+k,ms:110}))},
   {type:'message',role:'ai',text:'**第 '+i+' 次**\n\n你还有两件事没有做完。'}]).flat();
  localStorage.setItem('nexa_agent_conversations_v1',JSON.stringify([{id:'a',updated:Date.now(),title:'会话',rows}]));
 },turns);
 await page.goto('http://nexa.test/todo.html');
 await page.evaluate(()=>openAiChat());
 await page.waitForTimeout(700);
 const messages=page.locator('#aiChatMessages'),input=page.locator('#aiChatInput');
 const counts=await messages.evaluate(m=>({
  elements:m.querySelectorAll('*').length,svg:m.querySelectorAll('svg').length,
  traces:m.querySelectorAll('details.nexa-agent-trace').length,entries:m.querySelectorAll('.nexa-agent-trace-entry').length
 }));
 console.log({baseline,turns,...counts});
 assert.equal(counts.traces,turns);
 assert.equal(await messages.locator('.nexa-rich-body strong').count(),turns);
 assert.deepEqual(errors,[]);
 if(baseline){await page.close();return counts;}
 assert.equal(counts.entries,0);
 const focused=()=>input.evaluate(i=>i===document.activeElement);
 const plus=page.locator('.nexa-agent-plus');
 assert.equal(await focused(),false);await plus.tap();assert.equal(await focused(),false);
 assert.equal(await plus.getAttribute('aria-expanded'),'true');await plus.tap();
 for(const [n,h] of [[1,38],[3,80],[5,124],[6,124],[1,38]]){
  await input.fill(Array(n).fill('学问').join('\n'));await page.waitForTimeout(320);
  const dims=await input.evaluate(i=>[i.clientHeight,getComputedStyle(i).overflowY,i.scrollHeight>i.clientHeight]);
  assert.deepEqual(dims,[h,n>5?'auto':'hidden',n>5]);
 }
 await plus.tap();assert.equal(await focused(),true);await plus.tap();
 // Exercise the production JS callback with synthetic native insets, not an IME.
 const insets=await page.evaluate(async()=>{
  const result=[],modal=document.querySelector('#aiChatModal'),input=document.querySelector('#aiChatInput');
  for(const path of [[0,90,180,270],[270,180,90,0]]){
   __onAiNativeImeAnimation('start',path[0]);
   for(const px of path){__onAiNativeImeAnimation('progress',px);await new Promise(requestAnimationFrame);}
   __onAiNativeImeAnimation('end',path.at(-1));await new Promise(requestAnimationFrame);
   result.push([modal.style.getPropertyValue('--ai-ime-space'),modal.classList.contains('agent-ime-tracking'),input===document.activeElement]);
  }
  return result;
 });
 assert.deepEqual(insets,[['270px',false,true],['0px',false,true]]);
 await input.blur();await page.waitForTimeout(360);
 if(turns>1){
  const latest=page.locator('.nexa-agent-latest');
  await messages.evaluate(m=>{m.dispatchEvent(new WheelEvent('wheel',{deltaY:-500}));m.scrollTop-=500;});
  await page.waitForSelector('.nexa-agent-latest[data-visible=true]');await page.waitForTimeout(375);
  const x=await latest.evaluate(b=>b.getBoundingClientRect().x);
  await latest.tap();await page.waitForTimeout(100);
  assert.equal(await latest.evaluate(b=>b.getBoundingClientRect().x),x);
  await page.waitForFunction(()=>{const m=document.querySelector('#aiChatMessages');return !m.classList.contains('agent-latest-landing')&&m.scrollHeight-m.scrollTop-m.clientHeight<1;});
  assert.equal(await focused(),false);assert.equal(await latest.getAttribute('data-visible'),'false');
 }
 const last=messages.locator('details.nexa-agent-trace').last(),header=last.locator('summary');
 const position=()=>header.evaluate(h=>[h.getBoundingClientRect().top,document.getElementById('aiChatMessages').scrollTop]);
 const anchor=await position();
 await header.tap();await page.waitForTimeout(680);
 assert.equal(await last.evaluate(d=>d.open),true);
 assert.equal(await messages.locator('.nexa-agent-trace-entry').count(),8);
 assert.equal(await last.locator('.nexa-agent-trace-entry').last().getAttribute('data-state'),'unknown');
 if(turns>1)assert.deepEqual(await position(),anchor);
 await header.tap();await page.waitForTimeout(95);await header.tap();await page.waitForTimeout(680);
 assert.equal(await last.evaluate(d=>d.open),true);
 assert.equal(await last.locator('.nexa-agent-trace-entry').count(),8);
 await header.tap();await page.waitForTimeout(680);
 assert.equal(await last.evaluate(d=>d.open),false);
 if(turns>1)assert.deepEqual(await position(),anchor);
 await input.fill('我的记忆空间有啥？');await page.locator('#aiChatSend').tap();
 await page.waitForSelector('#aiChatMessages .nexa-agent-memory-list');
 await page.waitForTimeout(1250);
 assert.equal(await messages.locator('.nx-plan').count(),0);
 assert.equal(await messages.locator('details.nexa-agent-trace').count(),turns+1);
 const userFile=messages.locator('.nexa-agent-memory-list button').filter({hasText:'USER.md'});
 await userFile.tap();await page.waitForSelector('.nexa-agent-reader.is-open');
 await page.evaluate(()=>NexaAgent.back());
 assert.equal(await page.locator('.nexa-agent-reader.is-open,.nexa-agent-history-layer.is-open').count(),0);
 const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('nexa_agent_conversations_v1'))[0].rows.filter(r=>r.type==='trace').map(r=>r.items.length));
 assert.deepEqual(rows.slice(0,turns),Array(turns).fill(8));
 // Real client decoder, preview scheduling and final rich rendering; only the
 // HTTP boundary is synthetic. Feed multiple complete SSE frames in one chunk.
 if(turns===1){
  const answer='**流式复核🙂**\n\n'+('正文。'.repeat(1500))+'\n\n**末尾也在。**';
  await page.evaluate(reply=>{
   localStorage.setItem('todo_ai_agnes_key','offline-fixture');
   const encode=new TextEncoder(),raw=JSON.stringify({reply}),packet=content=>'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n';
   window.fetch=async()=>new Response(new ReadableStream({start(controller){
    let initial='';for(let i=0;i<4200;i+=60)initial+=packet(raw.slice(i,i+60));
    controller.enqueue(encode.encode(initial));
    window.finishFixture=()=>{
     controller.enqueue(encode.encode(packet(raw.slice(4200))+'data: [DONE]\n\n'));controller.close();
    };
   }}),{headers:{'Content-Type':'text/event-stream'}});
  },answer);
  await input.fill('给我一个排版示例');await page.locator('#aiChatSend').tap();
  await page.waitForSelector('.agent-stream-preview strong');
  assert.equal(await messages.locator('.agent-stream-preview strong').first().textContent(),'流式复核🙂');
  await page.evaluate(()=>window.finishFixture());
  await page.waitForSelector('.agent-stream-preview',{state:'detached'});
  const lastReply=messages.locator('.ai-chat__msg--ai .ai-chat__bubble').last();
  assert.equal(await lastReply.getAttribute('data-raw'),answer);
  assert.deepEqual(await lastReply.locator('strong').allTextContents(),['流式复核🙂','末尾也在。']);
  await page.waitForTimeout(240);assert.equal(await messages.locator('.agent-stream-preview').count(),0);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 await page.close();return counts;
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  console.log('Chromium',browser.version());
  const old=process.argv[2]&&await exercise(browser,path.resolve(process.argv[2]),64,true);
  const next=await exercise(browser,ui,64);if(old)assert.ok(next.elements<old.elements);
  await exercise(browser,ui,1);
  console.log('PASS: short/long chat, focus, simulated IME, latest landing, reversible trace, local memory, back route and synthetic SSE');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
