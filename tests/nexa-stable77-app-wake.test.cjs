const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),s=fs.readFileSync('ui/nexa-shell.js','utf8');
const k=fs.readFileSync('android/app/src/main/java/com/nexa/app/MainActivity.kt','utf8'),n=fs.readFileSync('android/app/src/main/java/com/nexa/app/AgentTwoFingerWake.kt','utf8');
const start=a.indexOf('function wakePairIntent'),end=a.indexOf('function installAppWake',start);
const pair=new Function(a.slice(start,end)+';return wakePairIntent')();
test('two-finger intent allows modest skew but not pinch or reverse',()=>{
 assert.equal(pair({dx:8,dy:56},{dx:12,dy:54}),true);
 assert.equal(pair({dx:55,dy:60},{dx:50,dy:60}),false);
 assert.equal(pair({dx:4,dy:85},{dx:2,dy:30}),false);
 assert.equal(pair({dx:30,dy:70},{dx:-30,dy:70}),false);
 assert.equal(pair({dx:0,dy:-80},{dx:0,dy:-80}),false);
});
test('native Activity owns confirmed pair only, browser fallback excludes native',()=>{
 assert.match(k,/override fun dispatchTouchEvent/);
 assert.match(k,/if \(agentWake\.observe\(event, resources\.displayMetrics\.density\)\)/);
 assert.match(k,/cancel\.action = android\.view\.MotionEvent\.ACTION_CANCEL/);
 assert.match(k,/ACTION_UP && agentWake\.canCommit && agentWakeEnabled/);
 assert.match(n,/dy>=52f && dy>drift\*1\.25f/);
 assert.match(a,/typeof window\.AndroidBridge\?\.setAgentWakeEnabled==='function'/);
 assert.doesNotMatch(a,/wakeEdgeCandidate|armEdge|nexa-agent-wake-target/);
 assert.doesNotMatch(c,/nexa-agent-wake|nexaWakeBreathe/);
});
test('shade is not a focusable button and home diamond has no background',()=>{
 assert.match(a,/const drawerShade=document\.createElement\('div'\)/);
 assert.match(a,/drawerShade\.addEventListener\('click',e=>\{e\.preventDefault\(\);e\.stopPropagation\(\);closeDrawer\(\);\}\)/);
 assert.match(c,/\.nexa-agent-history-shade:active\{outline:none!important/);
 assert.match(c,/\.nexa-home-actions \.nexa-agent-entry\{[^}]*background:transparent!important;box-shadow:none!important/);
 assert.match(s,/id="nexaAgentDiamondGradient"/);
 assert.match(c,/\.nexa-home-actions \.nexa-agent-entry svg\{width:25px;height:25px/);
 for(const p of ['nexa-agent.js','nexa.css','nexa-shell.js'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
 assert.doesNotThrow(()=>new Function(a));assert.doesNotThrow(()=>new Function(s));
});
