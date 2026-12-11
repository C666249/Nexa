const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('curtain uses natural-height non-shrinking rows, not compressible grid tracks',()=>{
 a.match(c,/\.nexa-agent-trace-body\{border:0;[^}]*display:flex;flex-direction:column;align-items:stretch/);
 a.match(c,/\.nexa-agent-trace-body>\.nexa-agent-trace-entry\{flex:0 0 auto;height:auto;max-height:none/);
 a.match(c,/\.nexa-agent-trace-entry>\.nexa-trace-label\{display:block;min-width:0;height:auto/);
 a.match(j,/previous\?\.cancel\(\);d.open=true;\s*const targetHeight=Math.ceil\(body.getBoundingClientRect\(\).height\)/);
 a.match(j,/ordered=opening\?rows:rows.slice\(\).reverse\(\)/);
 a.match(j,/clipPath:opening\?'inset\(0\)':'inset\(0 0 100% 0\)'/);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
test('opening follows row order and closing reverses it; interrupted motion samples current state',()=>{
 const source=j.slice(j.indexOf(' function animateTrace('),j.indexOf(' // Semantic artwork'));
 const traceMotion=new WeakMap(),events=[],animations=[];
 const make=(id)=>({id,animate:(frames,opt)=>{events.push(id);const a={frames,opt,cancel(){this.cancelled=true}};animations.push(a);return a;}});
 const body=Object.assign(make('body'),{children:[make('memory'),make('wrapped'),make('next')],getBoundingClientRect:()=>({height:142.4})});
 const d={open:false,lastElementChild:body,querySelector:()=>({}),isConnected:true};
 const f=new Function('traceMotion','setDisclosureTarget','reduceMotion','getComputedStyle','requestAnimationFrame','scroll',source+';return animateTrace')(traceMotion,()=>{},()=>false,()=>({opacity:.6,transform:'none'}),()=>{},()=>{});
 f(d,true);a.deepEqual(events,['memory','wrapped','next','body']);a.equal(animations.at(-1).frames[1].height,'143px');a.equal(animations[0].opt.delay,0);
 events.length=0;f(d,false);a.deepEqual(events,['next','wrapped','memory','body']);a.ok(animations.slice(0,4).every(x=>x.cancelled));a.equal(animations.at(-1).frames[1].height,'0px');
 animations.at(-1).onfinish();a.equal(d.open,false);a.equal(traceMotion.has(d),false);
});