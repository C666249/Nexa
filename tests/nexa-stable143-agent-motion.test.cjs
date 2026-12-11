const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),h=fs.readFileSync('ui/todo.html','utf8');
test('manual trace curtain never schedules follow, even on finish or reduced motion',()=>{
 const source=j.slice(j.indexOf(' function animateTrace('),j.indexOf(' // Semantic artwork'));
 const traceMotion=new WeakMap(),frames=[],calls=[],animations=[];
 const make=()=>({animate:(f,o)=>{const x={f,o,cancel(){}};animations.push(x);return x;}});
 const body=Object.assign(make(),{children:[make(),make()],getBoundingClientRect:()=>({height:80})});
 const d={open:false,lastElementChild:body,querySelector:()=>({}),isConnected:true};
 let reduced=false;
 const f=new Function('traceMotion','setDisclosureTarget','reduceMotion','getComputedStyle','requestAnimationFrame','scroll',source+';return animateTrace')(traceMotion,()=>{},()=>reduced,()=>({opacity:1,transform:'none'}),cb=>frames.push(cb),()=>calls.push('scroll'));
 f(d,true,true);a.equal(frames.length,0);animations.at(-1).onfinish();a.equal(d.open,true);a.equal(calls.length,0);
 f(d,false,true);animations.at(-1).onfinish();a.equal(d.open,false);a.equal(calls.length,0);
 reduced=true;f(d,true,true);a.equal(d.open,true);a.equal(calls.length,0);
 a.match(j,/holdTracePosition\(\);animateTrace\(d,!\(traceMotion.get\(d\)\?\.target\?\?d.open\),true\)/);
 a.match(j,/function holdTracePosition\(\)\{latestEpoch\+\+;cancelLatestMotion\(\);follow=false/);
});
test('touch jump claims single tap and ignores compatibility click; stationary opacity transition',()=>{
 a.match(j,/latestButton.addEventListener\('touchstart',e=>\{e.preventDefault\(\);e.stopPropagation\(\)/);
 a.match(j,/latestButton.addEventListener\('touchend',e=>\{e.preventDefault\(\);e.stopPropagation\(\)/);
 a.match(j,/latestButton.onclick=e=>\{e.preventDefault\(\);e.stopPropagation\(\);if\(!latestVisible\|\|closed\|\|\(e.detail!==0&&performance.now\(\)<latestTouchUntil\)\)return;smoothLatest\(\)/);
 const exit=c.match(/\.ai-chat-modal\.nexa-agent \.nexa-agent-progress-dock \.nexa-agent-latest\{opacity:0;[^}]+\}/)[0];
 const enter=c.match(/\.nexa-agent-latest\[data-visible=true\]\{[^}]+\}/)[0];
 for(const x of [exit,enter]){a.match(x,/transform:none!important/);a.doesNotMatch(x,/transition:[^;]*transform/);}
 a.match(exit,/left:calc\(50% - 24px\)/);a.match(j,/remaining\*\(-Math.expm1\(-dt\/65\)\)/);
});
test('native IME pins once, ignores clock-only mutation and reuses fixed canvas dimensions',()=>{
 a.match(h,/var pinned=aiNativeAnimating\?aiImePinned:/);a.match(h,/if\(!aiNativeAnimating\)window.NexaAgentRich\?\.schedule/);
 a.match(h,/aiImePinned=!!\(aiChatIsOpen\(\)&&msgs/);
 a.match(j,/records.every\(r=>.*closest\('\.nexa-agent-status-time'\)/);
 a.match(j,/if\(jumpCanvasDpr!==dpr\)/);
 a.match(j,/if\(latestSyncFrame\|\|modal.classList.contains\('agent-ime-tracking'\)\)return/);
 for(const p of ['nexa-agent.js','nexa.css','todo.html'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});