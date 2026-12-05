const {chromium}=require(process.env.NEXA_PLAYWRIGHT||'playwright');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../ui');
const output=path.resolve(process.env.NEXA_TEST_OUTPUT||'dist/lab/lab4-browser');
fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{
 const name=(req.url||'').slice(1).split('?')[0];
 if(!/^[\w.-]+$/.test(name)||!fs.existsSync(path.join(root,name)))return res.writeHead(404).end();
 res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html; charset=utf-8');
 res.end(fs.readFileSync(path.join(root,name)));
});

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.NEXA_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await context.route('https://**',route=>route.abort());
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(6500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   if(localStorage.getItem('lab4-fixture'))return;
   localStorage.setItem('lab4-fixture','1');
   localStorage.setItem('todo_glass_onboarding_v1','skipped');
   localStorage.setItem('todo_glass_note_schema_version','2');
   const now=Date.now(),todos=Array.from({length:42},(_,i)=>({id:100+i,text:`项目测试 ${i} 的完整描述，需要能够阅读换行。`,status:'todo',category:'测试',createdAt:now-i}));
   todos[1].checklist=[{id:501,text:'核对附件',done:false},{id:502,text:'审批',done:false}];
   localStorage.setItem('todo_glass_data',JSON.stringify(todos));
   localStorage.setItem('todo_glass_note_docs_v2',JSON.stringify([{id:301,title:'共享标题',content:'<p>'+('铺垫正文。'.repeat(55))+'远处命中词在正文末尾。</p>',createdAt:now,updatedAt:now,topicId:null}]));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/todo.html`);
  const tab=name=>page.locator(`#nexaNav [data-nexa-route="${name}"]`);
  await tab('todo').tap();await page.waitForTimeout(470);
  await page.locator('[data-tab="pending"]').tap();
  const first=page.locator('#todo-list [data-id="100"] .checkbox');
  await page.waitForTimeout(300);
  const box=await first.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.touchscreen.tap(x,y);await page.waitForTimeout(220);
  assert.equal(await first.count(),1);
  assert.equal(await page.evaluate(()=>todos.find(t=>t.id===100).status),'in-progress');
  assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-id]')?.dataset.id,[x,y]),'100');
  await page.touchscreen.tap(x,y);await page.waitForTimeout(550);
  assert.equal(await page.evaluate(()=>todos.find(t=>t.id===100).status),'completed');
  assert.equal(await first.count(),0);
  console.log('PASS 未完成筛选可在原位连点两次完成');

  await tab('space').tap();await page.waitForTimeout(450);
  await page.locator('#nexaSpace [data-nx-space-view="library"]').first().tap();await page.waitForTimeout(425);
  const input=page.locator('#nexaLibrarySearch');
  await input.fill('项目测试');
  assert.ok(await page.locator('#nexaLibraryResults .nexa-library-row').count());
  assert.equal(await page.locator('[data-nx-library-status]').count(),0);
  await page.locator('[data-nx-kind="todo"]').tap();
  const checklist=page.locator('[data-library-todo="101"]');
  await checklist.locator('[data-nx-library-expand]').tap();
  await checklist.locator('[data-nx-library-child="501"]').tap();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('todo_glass_data')).find(t=>t.id===101).checklist[0].done),true);
  await input.blur();
  for (const y of [180,108,115,102,90,95]){
   await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);await page.waitForTimeout(90);
   const geometry=await page.evaluate(()=>({y:scrollY,max:document.scrollingElement.scrollHeight-innerHeight,route:NexaShell.page}));
   assert.equal(await page.locator('.nexa-space-page-head.is-compact').count(),1,JSON.stringify({target:y,...geometry}));
  }
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(140);
  assert.equal(await page.locator('.nexa-space-page-head.is-compact').count(),0);
  await page.screenshot({path:path.join(output,'library-todo.png')});
  const newcomer=page.locator('[data-library-todo="126"]');
  await newcomer.evaluate(el=>{
   const bottom=document.getElementById('nexaNav').getBoundingClientRect().top;
   window.scrollTo({top:scrollY+el.getBoundingClientRect().top-(bottom-32),behavior:'instant'});
  });
  await page.waitForTimeout(130);
  const partial=await newcomer.locator('.todo-item__inner').evaluate(el=>Number(getComputedStyle(el).opacity));
  assert.ok(partial>0&&partial<.8,`lower-third entry progress is ${partial}`);
  await page.evaluate(()=>scrollBy({top:300,behavior:'instant'}));await page.waitForTimeout(120);
  assert.equal(await newcomer.locator('.todo-item__inner').evaluate(el=>Number(getComputedStyle(el).opacity)),1);
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  console.log('PASS 内容库预览与详细结果、清单原地操作和顶栏滞回');

  await input.fill('远处命中词');await page.locator('[data-nx-kind="note"]').tap();
  const note=page.locator('#nexaLibraryResults [data-nx-open="note:301"]');
  await note.waitFor();
  assert.match(await note.innerText(),/笔记 · 正文[\s\S]*远处命中词/);
  await input.blur();await note.tap();
  const ghost=page.locator('.nexa-note-flight-title');
  await ghost.waitFor();assert.equal(await ghost.textContent(),'共享标题');
  assert.equal(await page.locator('#todo-list').isVisible(),false,'Space remains behind the expanding editor');
  assert.equal(await page.locator('#nexaSpace').isVisible(),true);
  assert.equal(await page.locator('#categoryBar').isVisible(),false);
  assert.equal(await page.locator('#noteEditorTitle').evaluate(el=>getComputedStyle(el).visibility),'hidden');
  await page.screenshot({path:path.join(output,'note-flight.png')});
  await ghost.waitFor({state:'detached'});
  assert.equal(await page.locator('#noteEditorTitle').inputValue(),'共享标题');
  await page.evaluate(()=>handleBackPress());
  assert.equal(await page.evaluate(()=>NexaShell.page),'space');
  assert.equal(await input.inputValue(),'远处命中词');
  assert.equal(await page.locator('[data-nx-kind="note"]').getAttribute('aria-pressed'),'true');
  await page.emulateMedia({reducedMotion:'reduce'});await note.tap();
  assert.equal(await ghost.count(),0);assert.equal(await page.locator('#noteEditorTitle').inputValue(),'共享标题');
  console.log('PASS 全文搜索片段、共享标题交接、返回与减少动态效果');
  assert.deepEqual(errors,[]);
 } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
