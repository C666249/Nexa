const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('plus toggles without changing focus, text, or keyboard state',()=>{
 const line=a.split('\n').find(x=>x.includes('plus.onclick=e=>'));
 for(const focused of [true,false]){
  let open=false,toggles=0,focus=focused;
  const plus={disabled:false},input={blur(){focus=false;},focus(){focus=true;}};
  new Function('plus','input','toggleAttachment','attachmentOpen','closed','plusTouchUntil',line)(plus,input,v=>{open=v;toggles++;},false,false,0);
  const e={preventDefault(){},stopPropagation(){}};plus.onclick(e);assert.equal(open,true);assert.equal(toggles,1);assert.equal(focus,focused);
  new Function('plus','input','toggleAttachment','attachmentOpen','closed','plusTouchUntil',line)(plus,input,v=>{open=v;toggles++;},true,false,0);
  plus.onclick(e);assert.equal(open,false);assert.equal(toggles,2);assert.equal(focus,focused);
 }
 assert.doesNotMatch(line,/\.blur\(|\.focus\(/);
});
test('pin uses original dimensions, a fixed duration and concurrent reverse menu',()=>{
 const from=a.indexOf(' const HISTORY_PIN_TOTAL='),to=a.indexOf(' function captureHistoryRows',from);
 const f=new Function(a.slice(from,to)+';return {historyPinEase,HISTORY_PIN_TOTAL,HISTORY_PIN_ATTACH}')();
 assert.equal(f.HISTORY_PIN_TOTAL,620);assert.equal(f.historyPinEase(0),0);assert.equal(f.historyPinEase(1),1);
 const values=Array.from({length:101},(_,i)=>f.historyPinEase(i/100));assert.ok(values.every((v,i)=>i===0||v>=values[i-1]));
 const sizeFrom=a.indexOf(' function historyPinSize('),sizeTo=a.indexOf(' function changeHistoryPin(',sizeFrom);
 const size=new Function('getComputedStyle',a.slice(sizeFrom,sizeTo)+';return historyPinSize')(()=>({width:'16px'}));
 assert.equal(size({getBoundingClientRect:()=>({width:22.627})}),16);
 assert.match(a,/curtain.append\(menu\)/);assert.match(a,/animateHistoryMenu\(menu,false\)/);assert.match(a,/function paint\(p\)\{const t=historyPinEase\(p\);move\(t\);attach\(t\);\}/);
 assert.match(a,/anchor.size-sourceSize/);assert.match(a,/marker.style.width=\(32\*\(pinning\?t:1-t\)\)/);assert.match(a,/overlap=Math.max/);
 assert.match(a,/if\(!options.keepPinMotion\)clearHistoryPinMotion/);
 assert.equal(a,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));assert.equal(c,fs.readFileSync('android/app/src/main/assets/nexa.css','utf8'));
});