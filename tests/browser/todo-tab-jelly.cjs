const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{for(const width of [320,390,430]){
  const page=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.setItem('nexa_guide_v2',JSON.stringify({intro:'skipped',tips:false,seen:{}}));});
  await page.goto('file://'+path.resolve('ui/todo.html'));
  await page.waitForFunction(()=>window.NexaShell&&document.querySelector('.tabs-wrap[data-nexa-jelly]'));
  await page.evaluate(()=>NexaShell.navigate('todo'));
  await page.waitForSelector('.tabs-wrap',{state:'visible'});
  const measure=()=>page.evaluate(()=>{let wrap=document.querySelector('.tabs-wrap'),r=wrap.getBoundingClientRect();return {active:document.querySelector('.tabs-wrap .tab.active').dataset.tab,selected:[...document.querySelectorAll('.tabs-wrap .tab[aria-checked=true]')].length,current:currentTab,wrap:[r.left,r.right],items:[...wrap.querySelectorAll('.tab')].map(t=>({x:t.getBoundingClientRect().left,right:t.getBoundingClientRect().right,w:t.getBoundingClientRect().width,h:t.getBoundingClientRect().height,scroll:t.scrollWidth,client:t.clientWidth}))}});
  let  initial=await measure();await page.locator('.tab[data-tab=pending]').tap();await page.waitForTimeout(75);
  let mid=await measure();await page.waitForTimeout(620);let end=await measure();
  assert.equal(end.current,'pending');assert.equal(end.selected,1);assert.equal(mid.active,'pending');assert.ok(mid.items[1].w>initial.items[1].w+1);
  assert.ok(end.items[1].w>end.items[2].w+5);assert.ok(end.items[0].w<initial.items[0].w-5);
  assert.ok(end.items[1].x<initial.items[1].x-1); // selected slot grows into the former selection
  for(const state of [initial,mid,end]){for(let j=0;j<4;j++){const i=state.items[j];assert.ok(i.x>=state.wrap[0]-1&&i.right<=state.wrap[1]+1,JSON.stringify(state));if(j)assert.ok(state.items[j-1].right<=i.x+1,JSON.stringify(state));assert.ok(i.scroll<=i.client+1,'overflow '+JSON.stringify(state));}}
  await page.locator('.tab[data-tab=completed]').tap();await page.waitForTimeout(35);
  await page.locator('.tab[data-tab=in-progress]').tap();await page.waitForTimeout(700);
  let fast=await measure();assert.equal(fast.active,'in-progress');assert.equal(fast.current,'in-progress');assert.equal(fast.selected,1);assert.ok(fast.items[2].w>fast.items[3].w+5);
  await page.locator('.tab[data-tab=in-progress]').focus();await page.keyboard.press('ArrowLeft');assert.equal((await measure()).current,'pending');
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.tab[data-tab=all]').tap();let reduced=await measure();assert.equal(reduced.current,'all');assert.ok(reduced.items[0].w>reduced.items[1].w+5);assert.ok(Math.abs(reduced.items[0].h-reduced.items[1].h)<1);
  await page.screenshot({path:'qa-artifacts/todo-jelly-'+width+'.png'});
  await page.evaluate(()=>openTodoCreateComposer('checklist'));
  await page.locator('#todoCreateTitle').waitFor({state:'visible'});
  let title=await page.locator('#todoCreateTitle').getAttribute('placeholder');
  assert.match(title,/^\d{1,2}\.\d{1,2}[早中晚]$/);
  assert.equal(await page.locator('#todoCreateTitle').inputValue(),'');
  await page.locator('#todoCreateItems').fill('QA 子项一\nQA 子项二');
  await page.screenshot({path:'qa-artifacts/todo-default-title-'+width+'.png'});
  await page.locator('#todoCreateSubmit').tap();
  await page.waitForFunction(t=>todos.some(x=>x.text===t&&x.checklist?.length===2),title);
  await page.waitForFunction(t=>JSON.parse(localStorage.getItem('todo_glass_data')).some(x=>x.text===t),title);
  await page.evaluate(()=>openTodoCreateComposer('checklist'));
  await page.locator('#todoCreateTitle').fill('QA 手动标题');await page.locator('#todoCreateItems').fill('QA 子项');
  await page.locator('#todoCreateSubmit').tap();await page.waitForFunction(()=>todos.some(x=>x.text==='QA 手动标题'));
  console.log(JSON.stringify({width,initial:initial.items.map(i=>Math.round(i.w)),mid:mid.items.map(i=>Math.round(i.w)),end:end.items.map(i=>Math.round(i.w)),fast:fast.items.map(i=>Math.round(i.w)),reduced:reduced.items.map(i=>Math.round(i.w)),errors}));
  await page.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
