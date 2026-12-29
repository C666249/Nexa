const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
try{for(const [width,reducedMotion] of [[320,'no-preference'],[390,'no-preference'],[1280,'no-preference'],[390,'reduce']]){
 const mobile=width<500,page=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,reducedMotion});
 page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('todo_glass_onboarding_v1','skipped');localStorage.setItem('todo_ai_provider','agnes');localStorage.setItem('todo_ai_deepseek_key','fixture-only')});
 await page.goto(pathToFileURL(resolve('ui/todo.html')).href);await page.evaluate(()=>openAiChat());await page.waitForTimeout(700);
 const button=page.locator('#aiProviderBtn'),cube=page.locator('.nexa-provider-cube'),tap=()=>mobile?button.tap():button.click();
 const matrix=()=>cube.evaluate(e=>{const m=new DOMMatrixReadOnly(getComputedStyle(e).transform);return {x:m.m41,y:m.m42,m11:m.m11,m22:m.m22,m23:m.m23}});
 const state=async(id)=>{assert.equal(await button.getAttribute('data-provider'),id);assert.equal(await page.evaluate(()=>localStorage.getItem('todo_ai_provider')),id);assert.equal(await button.textContent(),id==='agnes'?'Agnes':'DeepSeek')};
 const start=await button.boundingBox();await state('agnes');assert.ok(Math.abs((await matrix()).m22-1)<.01);
 await tap();await state('deepseek');
 if(reducedMotion==='reduce')assert.ok(Math.abs((await matrix()).m23+1)<.01);else{
  await page.waitForTimeout(70);const m=await matrix();assert.ok(m.m22>0&&m.m22<.999&&m.m23<-.02&&m.m23>-.999&&Math.abs(m.m11-1)<.01&&Math.abs(m.x)<.01&&Math.abs(m.y)<.01,JSON.stringify(m));
  await page.screenshot({path:'/tmp/nexa172-'+width+'-turn.png'});
 }
 await page.waitForTimeout(380);assert.ok(Math.abs((await matrix()).m23+1)<.01);
 const end=await button.boundingBox();for(const k of ['x','y','width','height'])assert.ok(Math.abs(start[k]-end[k])<1,JSON.stringify({start,end}));
 await tap();await page.waitForTimeout(35);await tap();await page.waitForTimeout(340);await state('deepseek');assert.ok(Math.abs((await matrix()).m23+1)<.01);
 await button.focus();await button.press('Enter');await page.waitForTimeout(340);await state('agnes');
 const p=await button.boundingBox();await page.mouse.move(p.x+p.width/2,p.y+p.height/2);await page.mouse.down();await page.waitForTimeout(600);await page.mouse.up();
 await page.waitForSelector('.nexa-agent-config-layer.is-open');await state('agnes');
 assert.equal(errors.length,0,errors.join('\n'));await page.close();console.log('PASS',width,reducedMotion,'vertical 3D, stable geometry, rapid reverse, keyboard and long hold');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
