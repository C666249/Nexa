const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),a=require('node:assert/strict');
const {chromium}=require(process.env.NEXA_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.NEXA_TEST_OUTPUT||path.join(root,'dev-logs','todo-lab');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=decodeURIComponent((req.url||'').split('?')[0].slice(1));if(!/^[\w.-]+$/.test(name)){res.writeHead(404).end();return;}const file=path.join(root,'ui',name);if(!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(fs.readFileSync(file));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.NEXA_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const report=[],errors=[];
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route('https://**',r=>r.abort());const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   if(localStorage.getItem('todo_acceptance_seed'))return;
   const now=Date.now();localStorage.setItem('todo_glass_onboarding_v1','skipped');
   localStorage.setItem('todo_glass_data',JSON.stringify([{id:101,text:'买牛奶',status:'todo',createdAt:now,category:'生活',reminderAt:now+3600000},{id:102,text:'买面包',status:'todo',createdAt:now-1000,category:'生活',reminderAt:now+7200000},{id:103,text:'旅行清单',status:'in-progress',createdAt:now-2000,category:'生活',checklistExpanded:true,checklist:[{id:201,text:'充电线',done:false},{id:202,text:'身份证',done:true}]}]));
   localStorage.setItem('todo_glass_history',JSON.stringify(['牛奶','旅行']));
   localStorage.setItem('nexa_space_v1',JSON.stringify({version:1,nodes:[{id:'test',title:'出门采购',parent:null}],assignments:{'todo:101':['test'],'todo:102':[]},favorites:{'todo:101':true},legacy:{}}));
   localStorage.setItem('todo_acceptance_seed','1');
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/todo.html');
  await page.locator('#nexaNav [data-nexa-route="todo"]').click();await page.waitForTimeout(600);
  async function fillSearch(value){
   const button=page.locator('#nexa-search-morph');
   if(await button.getAttribute('aria-expanded')!=='true')await button.tap();
   await page.locator('.pdv-ready #search-input').fill(value);
  }
  await fillSearch('牛奶');await page.locator('#search-input').press('Enter');await page.waitForTimeout(900);
  a.equal(await page.evaluate(()=>handleBackPress()),'todo-search');a.equal(await page.locator('#search-input').inputValue(),'');a.equal(await page.evaluate(()=>NexaShell.page),'todo');
  await fillSearch('旅行');await page.locator('#search-clear').click();await page.waitForTimeout(900);
  a.equal(await page.locator('#searchHistory').getAttribute('aria-hidden'),'true');a.equal(await page.evaluate(()=>document.activeElement.id),'');
  await fillSearch('旅行');a.equal(await page.evaluate(()=>handleBackPress()),'search-history');a.equal(await page.evaluate(()=>handleBackPress()),'todo-search');a.equal(await page.evaluate(()=>NexaShell.page),'todo');
  await fillSearch('牛奶');await page.locator('#nexaNav [data-nexa-route="todo"]').click();a.equal(await page.locator('#search-input').inputValue(),'');
  await fillSearch('牛奶');await page.locator('#nexaNav [data-nexa-route="home"]').click();await page.waitForTimeout(550);await page.locator('#nexaNav [data-nexa-route="todo"]').click();await page.waitForTimeout(550);a.equal(await page.locator('#search-input').inputValue(),'');report.push('搜索返回、× 收起历史、重复点击 Todo 和切换页面清理搜索：通过');
  const child=page.locator('[data-sub-id="201"] .todo-subitem__text');await child.click();a.equal(await child.getAttribute('contenteditable'),'true');
  await child.fill('备用充电线');await child.press('Enter');a.equal(await page.evaluate(()=>todos.find(x=>x.id===103).checklist[0].done),false);
  await page.locator('[data-sub-id="201"] .todo-subcheck').click();await page.waitForTimeout(500);a.equal(await page.evaluate(()=>todos.find(x=>x.id===103).checklist[0].done),true);
  await page.locator('[data-sub-id="202"] .todo-subitem__text').click();await page.locator('[data-sub-id="202"] .todo-subitem__text').fill('身份证原件');a.equal(await page.evaluate(()=>handleBackPress()),'todo-edit');a.equal(await page.evaluate(()=>todos.find(x=>x.id===103).checklist[1].done),true);report.push('子项点文字编辑、Enter / Back 保存、复选框完成、编辑已完成子项：通过');
  await page.evaluate(()=>{window.AndroidBridge={syncTodoSnapshot:value=>window.__snapshot=JSON.parse(value)};});
  const source=page.locator('.todo-item[data-id="101"] .todo-item__text'),target=page.locator('.todo-item[data-id="102"]');
  const sb=await source.boundingBox(),tb=await target.boundingBox();await page.mouse.move(sb.x+20,sb.y+sb.height/2);await page.mouse.down();await page.waitForTimeout(650);await page.mouse.move(tb.x+tb.width/2,tb.y+tb.height/2,{steps:6});await page.waitForTimeout(350);
  a.equal(await target.evaluate(el=>el.classList.contains('nexa-merge-armed')),true);
  a.ok(await page.locator('.nexa-reorder-clone').evaluate(el=>Number(getComputedStyle(el).opacity)>.5));
  a.ok(Math.abs((await page.locator('.nexa-reorder-clone').boundingBox()).y-tb.y)<40);
  await page.screenshot({path:path.join(out,'merge-ready.png')});await page.mouse.up();await page.waitForTimeout(200);
  let merged=await page.evaluate(()=>todos.find(x=>x.text==='新清单'));a.equal(merged.checklist.length,2);a.equal(await page.evaluate(()=>todos.length),2);
  a.equal(await page.evaluate(id=>NexaWorkspace.isFavorite('todo',id),merged.id),true);a.equal(await page.evaluate(id=>NexaWorkspace.model.assignments['todo:'+id].includes('test'),merged.id),true);
  a.deepEqual(await page.evaluate(()=>window.__snapshot.filter(x=>x.reminderAt).map(x=>x.id).sort()),[101,102]);
  await page.screenshot({path:path.join(out,'merged.png')});
  await page.evaluate(()=>{const t=todos.find(x=>x.text==='新清单');t.checklist.find(x=>x.id===101).text='买低脂牛奶';});
  await page.locator('#toast-undo').click();a.equal(await page.evaluate(()=>todos.length),3);a.equal(await page.evaluate(()=>todos.find(x=>x.id===101).text),'买低脂牛奶');report.push('鼠标长按拖曳合并、提醒/收藏/标签继承、撤销且保留子项新编辑：通过');
  const cdp=await context.newCDPSession(page);
  async function touchDrag(cancel=false){const s=await source.boundingBox(),t=await target.boundingBox(),x=s.x+25,y=s.y+s.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await page.waitForTimeout(650);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:t.x+t.width/2,y:t.y+t.height/2}]});await page.waitForTimeout(350);a.equal(await target.evaluate(el=>el.classList.contains('nexa-merge-armed')),true);await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await page.waitForTimeout(160);}
  await touchDrag(true);a.equal(await page.evaluate(()=>todos.length),3);a.equal(await page.locator('.nexa-reorder-clone').count(),0);report.push('真实触摸链 touchcancel 取消合并并清理拖曳状态：通过');
  await page.emulateMedia({reducedMotion:'reduce'});await touchDrag();a.equal(await page.evaluate(()=>todos.length),2);merged=await page.evaluate(()=>todos.find(x=>x.text==='新清单'));await page.reload();await page.locator('#nexaNav [data-nexa-route="todo"]').click();await page.waitForTimeout(200);a.equal(await page.evaluate(()=>todos.find(x=>x.text==='新清单').checklist[0].reminderAt>0),true);a.equal(await page.evaluate(()=>todos.find(x=>x.id===103).checklist[1].text),'身份证原件');report.push('减少动态效果下触摸合并、重载后子项编辑和原提醒保留：通过');
  await page.evaluate(()=>{window.AndroidBridge={getTodoMutations:()=>JSON.stringify([{id:101,type:'status',status:'completed'}]),ackTodoMutations:()=>{},syncTodoSnapshot:()=>{}};window.__pullNativeTodoMutations();});
  a.equal(await page.evaluate(()=>NexaTodo.findRecord(todos,101).record.done),true);a.equal(await page.evaluate(()=>NexaTodo.findRecord(todos,101).parent.status),'in-progress');
  await page.locator('#nexaNav [data-nexa-route="home"]').click();await page.evaluate(()=>window.__focusTodoFromNative(101));await page.waitForTimeout(250);a.equal(await page.evaluate(()=>NexaShell.page),'todo');a.equal(await page.evaluate(()=>NexaTodo.findRecord(todos,101).parent.checklistExpanded),true);report.push('合并后的原提醒 ID 能更新对应子项，并从首页定位到其父清单：通过');
  await page.evaluate(()=>{
   const task=(id,day,text,extra={})=>{
    const date=new Date();date.setDate(date.getDate()+day);date.setHours(12,0,0,0);
    return {id,text,createdAt:+date,status:'todo',category:'生活',...extra};
   };
   todos=[task(301,-7,'一周前的重要待办',{reminderAt:Date.now()+86400000}),task(302,-6,'来源清单',{checklist:[{id:501,text:'子项 A',done:false}]}),task(303,-6,'目标清单',{checklist:[{id:502,text:'子项 B',done:true}]}),task(304,0,'今天原有待办'),task(305,-6,'后续加入'),...Array.from({length:13},(_,i)=>task(400+i,-1,'测试 '+i))];
   saveTodos();render();
  });
  const row=id=>page.locator(`.todo-item[data-id="${id}"]`);
  const center=async(locator)=>{const b=await locator.boundingBox();return {x:b.x+b.width*.55,y:b.y+b.height/2};};
  const touch=async(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  const reveal=async(id)=>{await row(id).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await page.waitForTimeout(150);};
  const original=await page.evaluate(()=>todos.find(t=>t.id===301));
  await reveal(301);
  const start=await center(row(301).locator('.todo-item__text'));
  const beforeScroll=await page.evaluate(()=>scrollY);
  await touch('touchStart',start);await page.waitForTimeout(450);
  await touch('touchMove',{x:start.x,y:start.y-55});
  await touch('touchMove',{x:45,y:62});await page.waitForTimeout(500);
  a.ok(await page.evaluate(()=>scrollY)<beforeScroll-50,'continuous edge scroll');
  await touch('touchMove',await center(page.locator('.nexa-todo-drop-today')));await page.waitForTimeout(100);
  a.equal(await page.locator('.nexa-todo-drop-today.active').count(),1);
  await page.screenshot({path:path.join(out,'move-to-today.png')});
  await touch('touchEnd');await page.waitForTimeout(450);
  const moved=await page.evaluate(()=>todos.find(t=>t.id===301));
  a.equal(moved.createdAt,original.createdAt);a.equal(moved.reminderAt,original.reminderAt);
  a.equal(moved.scheduledDate,await page.locator('#todo-list').getAttribute('data-today-date'));
  const todayOrder=await page.evaluate(()=>({saved:todoOrderMap(),visible:[...todoListEl.querySelectorAll('.todo-item')].slice(0,3).map(e=>[e.dataset.id,e.dataset.dateKey,e.dataset.statusGroup])}));
  a.equal(await page.locator('#todo-list .todo-item').first().getAttribute('data-id'),'301',JSON.stringify(todayOrder));
  await page.reload();await page.locator('#nexaNav [data-nexa-route="todo"]').click();await page.waitForTimeout(350);
  a.equal(await page.locator('#todo-list .todo-item').first().getAttribute('data-id'),'301');
  report.push('触摸跨周拖动、持续滚动、置顶、重载和保留原提醒：通过');
  async function dropOn(from,to){
   await reveal(from);
   const s=await center(row(from).locator('.todo-item__text')),t=await center(row(to).locator('.todo-item__main'));
   await touch('touchStart',s);await page.waitForTimeout(430);
   await touch('touchMove',t);await page.waitForTimeout(360);
   a.equal(await row(to).evaluate(el=>el.classList.contains('nexa-merge-armed')),true,`${from} -> ${to}`);
   await touch('touchEnd');await page.waitForTimeout(240);
  }
  await dropOn(302,303);
  a.deepEqual(await page.evaluate(()=>todos.find(t=>t.id===303).checklist.map(x=>x.id)),[502,501]);
  await dropOn(305,303);
  a.deepEqual(await page.evaluate(()=>todos.find(t=>t.id===303).checklist.map(x=>x.id)),[502,501,305]);
  await page.locator('#toast-undo').click();
  a.deepEqual(await page.evaluate(()=>todos.find(t=>t.id===303).checklist.map(x=>x.id)),[502,501]);
  report.push('清单合并清单、追加单项、撤销再次合并：通过');
  for(const width of [320,768]){await page.setViewportSize({width,height:844});a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}report.push('320 / 390 / 768px 布局无横向溢出：通过');
  a.deepEqual(errors,[]);report.push('浏览器未捕获脚本错误');
  fs.writeFileSync(path.join(out,'acceptance.txt'),report.join('\n')+'\n');console.log(report.join('\n'));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
