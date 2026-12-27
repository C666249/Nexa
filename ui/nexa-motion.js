/* Nexa Motion 2.0 — purposeful, interruptible motion primitives for WebView surfaces. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaMotion=api;})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const ease={
  standard:'cubic-bezier(.20,.80,.20,1)',
  emphasized:'cubic-bezier(.16,1,.30,1)',
  settle:'cubic-bezier(.18,.88,.24,1)',
  spring:'cubic-bezier(.18,1.12,.32,1)',
  depart:'cubic-bezier(.32,.05,.18,1)',
  accelerate:'cubic-bezier(.40,0,.80,.20)'
 };
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const hasDOM=()=>typeof document!=='undefined'&&!!document.documentElement;
 function reduced(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;}
 function raf2(fn){if(typeof requestAnimationFrame!=='function'){fn();return;}requestAnimationFrame(()=>requestAnimationFrame(fn));}
 function motionKey(el){
  if(!el||!el.getAttribute)return '';
  const ds=el.dataset||{};
  if(ds.id)return 'todo:'+ds.id;
  if(ds.dailyId)return 'daily:'+ds.dailyId;
  if(ds.noteSwipeId)return 'note:'+ds.noteSwipeId;
  if(ds.topicSwipeId)return 'topic:'+ds.topicSwipeId;
  if(ds.nxOpen)return 'library:'+ds.nxOpen;
  return '';
 }
 function flowRows(container){return [...(container?.querySelectorAll?.('.todo-item[data-id],.daily-item[data-daily-id],.note-swipe-row[data-note-swipe-id],.topic-swipe-row[data-topic-swipe-id],.nexa-library-row')||[])];}
 function captureFlow(container){const map=new Map();flowRows(container).forEach(el=>{const k=motionKey(el);if(k&&el.getBoundingClientRect)map.set(k,el.getBoundingClientRect());});return map;}
 function animateReflow(before,container){
  if(!before||!container||reduced())return;
  // Read every destination before creating any animation; do not interleave layout reads and writes.
  const moves=[];flowRows(container).forEach(el=>{const k=motionKey(el),old=k&&before.get(k);if(!old||!el.getBoundingClientRect)return;const now=el.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;if(Math.abs(dx)<.5&&Math.abs(dy)<.5)return;moves.push({el,dx,dy});});
  moves.forEach(({el,dx,dy})=>{
   if(typeof el.animate==='function')el.animate([{transform:`translate3d(${dx}px,${dy}px,0)`,offset:0},{transform:'translate3d(0,0,0)',offset:1}],{duration:430,easing:ease.spring});
   else{el.style.transition='none';el.style.transform=`translate3d(${dx}px,${dy}px,0)`;raf2(()=>{el.style.transition=`transform 420ms ${ease.spring}`;el.style.transform='';});}
  });
 }
 // FMV-CONTINUOUS-MOTION-001 + FMV-LIST-LEDGER-REFLOW-001.
 // Immediate stable-ID FLIP; original card nodes and ink states remain alive.
 const completionFlights=new WeakMap();
 function completionFlightDuration(distance){return Math.round(clamp(340+Math.abs(distance)*.23,360,620));}
 function animateTodoCompletion(before,container,id,done){
  const previous=completionFlights.get(container);
  if(previous){previous.animations.forEach(a=>a.cancel());clearTimeout(previous.timer);completionFlights.delete(container);}
  const token={animations:[],timer:0};completionFlights.set(container,token);
  const finish=()=>{if(completionFlights.get(container)!==token)return;completionFlights.delete(container);clearTimeout(token.timer);container.querySelectorAll('.nexa-completing').forEach(el=>el.classList.remove('nexa-completing'));done?.();};
  if(reduced()||!before){finish();return;}
  let longest=0;const moves=[];
  for(const el of flowRows(container)){
   const key=motionKey(el),old=before.get(key);
   if(!old||typeof el.animate!=='function')continue;
   const now=el.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;
   const moving=String(el.dataset.id)===String(id);
   if(Math.abs(dx)<.5&&Math.abs(dy)<.5)continue;
   moves.push({el,dx,dy,moving});
  }
  for(const {el,dx,dy,moving} of moves){
   const duration=moving?completionFlightDuration(Math.hypot(dx,dy)):360;
   const a=el.animate([{transform:'translate3d('+dx+'px,'+dy+'px,0)'},{transform:'translate3d(0,0,0)'}],{duration,easing:moving?'cubic-bezier(.27,.12,.20,1)':'cubic-bezier(.18,.80,.24,1)',fill:'both'});
   token.animations.push(a);longest=Math.max(longest,duration);
   a.finished.then(()=>a.cancel(),()=>{});
  }
  // The strike and existing SVG check can complete in parallel with layout motion.
  token.timer=setTimeout(finish,Math.max(longest,330)+20);
 }
 function departureTrace(element,options){
  options=options||{};
  const rect=element?.getBoundingClientRect?element.getBoundingClientRect():{width:280,height:72};
  const direction=options.direction===-1?-1:1;
  const fromX=Number(options.fromX)||0;
  const x=direction*clamp((Number(rect.width)||280)*.58,132,224);
  const lift=-clamp((Number(rect.height)||72)*.68,34,78);
  const rotate=direction*clamp((Number(rect.width)||280)/64,3.6,6.2);
  const frames=[
   {offset:0,transform:`translate3d(${fromX}px,0,0) rotate(0deg) scale(1)`,opacity:1,filter:'blur(0)'},
   {offset:.22,transform:`translate3d(${fromX+x*.08}px,${Math.abs(lift)*.04}px,0) rotate(${rotate*.12}deg) scale(1.006)`,opacity:1,filter:'blur(0)'},
   {offset:.56,transform:`translate3d(${fromX+x*.34}px,${lift*.26}px,0) rotate(${rotate*.42}deg) scale(.975)`,opacity:.92,filter:'blur(0)'},
   {offset:.82,transform:`translate3d(${fromX+x*.72}px,${lift*.72}px,0) rotate(${rotate*.78}deg) scale(.88)`,opacity:.48,filter:'blur(.55px)'},
   {offset:1,transform:`translate3d(${fromX+x}px,${lift}px,0) rotate(${rotate}deg) scale(.78)`,opacity:0,filter:'blur(1.4px)'}
  ];
  return {direction,fromX,x,lift,rotate,duration:470,frames};
 }
 function curveAway(element,done,options){
  options=options||{};let finished=false;
  const container=options.container||element?.parentElement;const before=options.reflow===false?null:captureFlow(container);
  const complete=()=>{if(finished)return;finished=true;element?.classList?.remove('nexa-departing');
   if(options.atomicTodoDelete&&container){
    // Start FLIP before the browser can paint the new positions, then freeze
    // lower-third reveal bookkeeping during this single structural change.
    const last=captureFlow(container);container.dataset.nexaDeleteReflow='true';
    container.dispatchEvent?.(new CustomEvent('nexa:todo-delete-reflow',{bubbles:true}));
    try{if(typeof done==='function')done();if(before)animateReflow(last,container);}
    finally{const epoch=(container.__nexaDeleteReflowEpoch||0)+1;container.__nexaDeleteReflowEpoch=epoch;setTimeout(()=>{if(container.__nexaDeleteReflowEpoch!==epoch)return;delete container.dataset.nexaDeleteReflow;container.dispatchEvent?.(new CustomEvent('nexa:todo-delete-reflow-end',{bubbles:true}));},reduced()?0:460);}
   }else{if(typeof done==='function')done();if(before&&container)raf2(()=>animateReflow(before,container));}
  };
  if(!element){complete();return Promise.resolve();}
  const trace=departureTrace(element,options);if(typeof options.capture==='function')options.capture(trace);
  if(reduced()){complete();return Promise.resolve(trace);}
  element.classList.add('nexa-departing');
  if(typeof element.animate!=='function'){
   const last=trace.frames[trace.frames.length-1];
   element.style.transition=`transform 430ms ${ease.depart}, opacity 360ms ease-out, filter 360ms ease-out`;
   element.style.transform=last.transform;element.style.opacity='0';element.style.filter='blur(1.4px)';setTimeout(complete,450);return Promise.resolve(trace);
  }
  const animation=element.animate(trace.frames,{duration:trace.duration,easing:ease.depart,fill:'forwards'});
  const promise=animation.finished.catch(()=>{}).then(()=>{complete();return trace;});setTimeout(complete,560);return promise;
 }
 function favoriteCurve(element,done,options){
  options=options||{};let finished=false;
  const finish=()=>{if(finished)return;finished=true;element?.classList?.remove('nexa-favoriting');element?.style?.removeProperty('transform');element?.style?.removeProperty('opacity');element?.style?.removeProperty('filter');if(typeof done==='function')done();};
  if(!element||reduced()){finish();return Promise.resolve();}
  const fromX=Number(options.fromX)||0;
  const rect=element.getBoundingClientRect?.()||{width:280,height:72};
  const x=clamp((Number(rect.width)||280)*.34,92,148),lift=-clamp((Number(rect.height)||72)*.36,20,42),rotate=clamp((Number(rect.width)||280)/86,2.6,4.4);
  const frames=[
   {offset:0,transform:`translate3d(${fromX}px,0,0) rotate(0deg) scale(1)`,opacity:1,filter:'blur(0)'},
   {offset:.34,transform:`translate3d(${fromX+x*.58}px,${lift*.42}px,0) rotate(${rotate*.48}deg) scale(1.012)`,opacity:.96,filter:'blur(0)'},
   {offset:.58,transform:`translate3d(${fromX+x}px,${lift}px,0) rotate(${rotate}deg) scale(.965)`,opacity:.78,filter:'blur(.35px)'},
   {offset:.76,transform:`translate3d(${Math.max(18,fromX*.34)}px,4px,0) rotate(${rotate*.18}deg) scale(1.008)`,opacity:1,filter:'blur(0)'},
   {offset:1,transform:'translate3d(0,0,0) rotate(0deg) scale(1)',opacity:1,filter:'blur(0)'}
  ];
  element.classList.add('nexa-favoriting');
  if(typeof element.animate!=='function'){
   element.style.transition=`transform 520ms ${ease.spring}, opacity 360ms ease-out`;element.style.transform='translate3d(0,0,0)';element.style.opacity='1';setTimeout(finish,540);return Promise.resolve();
  }
  const animation=element.animate(frames,{duration:560,easing:'cubic-bezier(.16,.78,.18,1)',fill:'both'});
  const promise=animation.finished.catch(()=>{}).then(()=>{try{animation.cancel();}catch(e){}finish();});setTimeout(finish,650);return promise;
 }
 function curveReturn(element,trace,done,options){
  options=options||{};let finished=false;
  const finish=()=>{if(finished)return;finished=true;element?.classList?.remove('nexa-returning');element?.style?.removeProperty('transform');element?.style?.removeProperty('opacity');element?.style?.removeProperty('filter');if(typeof done==='function')done();};
  if(!element){finish();return Promise.resolve();}
  trace=trace&&Array.isArray(trace.frames)?trace:departureTrace(element,{direction:trace?.direction||-1,fromX:Number(trace?.fromX)||0});
  if(reduced()){finish();return Promise.resolve();}
  element.classList.add('nexa-returning');
  const reversed=trace.frames.slice().reverse().map((frame,index,arr)=>{
   const oldOffset=Number(frame.offset);return Object.assign({},frame,{offset:Number.isFinite(oldOffset)?1-oldOffset:index/(arr.length-1)});
  }).sort((a,b)=>a.offset-b.offset);
  const settleFrom=Number(trace.fromX)||0;
  const reverseEase='cubic-bezier(.82,0,.68,.95)';
  const settle=()=>{
   if(Math.abs(settleFrom)<.5){finish();return Promise.resolve();}
   if(typeof element.animate==='function'){
    const a=element.animate([{transform:`translate3d(${settleFrom}px,0,0)`},{transform:'translate3d(0,0,0)'}],{duration:210,easing:ease.spring,fill:'both'});
    return a.finished.catch(()=>{}).then(finish);
   }
   element.style.transition=`transform 210ms ${ease.spring}`;element.style.transform='translate3d(0,0,0)';setTimeout(finish,230);return Promise.resolve();
  };
  if(typeof element.animate!=='function'){
   const first=reversed[0];element.style.transform=first.transform;element.style.opacity=String(first.opacity);element.style.filter=first.filter;
   raf2(()=>{element.style.transition=`transform ${trace.duration}ms ${reverseEase}, opacity ${trace.duration}ms ease-out, filter ${trace.duration}ms ease-out`;const last=reversed[reversed.length-1];element.style.transform=last.transform;element.style.opacity=String(last.opacity);element.style.filter=last.filter;setTimeout(settle,trace.duration+24);});return Promise.resolve();
  }
  const animation=element.animate(reversed,{duration:Number(trace.duration)||470,easing:reverseEase,fill:'both'});
  return animation.finished.catch(()=>{}).then(settle);
 }
 function softSettle(element,done,options){
  options=options||{};let completed=false;const finish=()=>{if(completed)return;completed=true;element?.classList?.remove('nexa-completing');if(typeof done==='function')done();};
  if(!element||reduced()){finish();return Promise.resolve();}
  element.classList.add('nexa-completing');
  if(typeof element.animate!=='function'){setTimeout(finish,390);return Promise.resolve();}
  const a=element.animate([
   {offset:0,transform:'translate3d(0,0,0) scale(1)',opacity:1},
   {offset:.42,transform:'translate3d(0,3px,0) scale(.995)',opacity:.86},
   {offset:1,transform:'translate3d(0,9px,0) scale(.985)',opacity:.68}
  ],{duration:400,easing:ease.emphasized,fill:'none'});
  const p=a.finished.catch(()=>{}).then(finish);setTimeout(finish,470);return p;
 }

 let stackCleanup=null;
 function enhanceStack(scope){
  if(stackCleanup){stackCleanup();stackCleanup=null;}
  const cards=[...(scope?.querySelectorAll?.('[data-nexa-stack]')||[])];
  if(!cards.length||reduced())return function(){};
  cards.forEach((card,index)=>card.style.setProperty('--nexa-stack-index',String(index)));
  let frame=0;
  const update=()=>{frame=0;cards.forEach((card,index)=>{
   const next=cards[index+1];if(!next){card.style.setProperty('--nexa-stack-scale','1');card.style.setProperty('--nexa-stack-dim','1');return;}
   const top=16+index*12,rect=card.getBoundingClientRect(),nextRect=next.getBoundingClientRect();
   const approach=clamp(1-(nextRect.top-(top+rect.height))/96,0,1);const pinned=rect.top<=top+1?1:clamp((top+48-rect.top)/48,0,1);const amount=approach*pinned;
   card.style.setProperty('--nexa-stack-scale',String(1-amount*.035));card.style.setProperty('--nexa-stack-dim',String(1-amount*.08));
  });};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});update();
  stackCleanup=()=>{removeEventListener('scroll',schedule);removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);};return stackCleanup;
 }

 let listStackCleanup=null;
 function enhanceListStack(container,options){
  options=options||{};if(listStackCleanup){listStackCleanup();listStackCleanup=null;}if(!container||reduced())return function(){};
  const selector=options.selector||'.todo-item[data-id]';let rows=[];let groups=[];let frame=0;let enabled=false;let activeGroup=null;const fallbackTop=Number(options.top)||12;const minItems=Math.max(10,Number(options.minItems)||12);const minGroupItems=4;const maxLayers=4;
  const resetCard=c=>{if(!c)return;c.classList.remove('nexa-list-stack-card','nexa-list-stack-front');['--nexa-list-z','--nexa-list-depth','--nexa-list-scale','--nexa-list-y','--nexa-list-opacity'].forEach(k=>c.style.removeProperty(k));c.style.removeProperty('pointer-events');};
  const releaseGroup=g=>{g?.cards?.forEach(resetCard);if(activeGroup===g)activeGroup=null;};
  const collect=()=>{
   const previous=activeGroup,oldRows=rows;rows=[...container.querySelectorAll(selector)];groups=[];
   const retained=new Set(rows);oldRows.filter(row=>!retained.has(row)).forEach(resetCard);
   let current=null,serial=0;
   [...container.children].forEach(child=>{
    if(child.classList?.contains('date-divider')){current={id:serial++,kind:'active',date:child.dataset.date||'',cards:[],start:child,boundary:null,stackable:false};groups.push(current);return;}
    if(child.classList?.contains('todo-completed-divider')){if(current)current.boundary=child;current={id:serial++,kind:'completed',date:current?.date||'',cards:[],start:child,boundary:null,stackable:false};groups.push(current);return;}
    if(!child.matches?.(selector))return;
    if(!current){current={id:serial++,kind:child.dataset.statusGroup==='completed'?'completed':'active',date:child.dataset.dateKey||'',cards:[],start:null,boundary:null,stackable:false};groups.push(current);}
    current.cards.push(child);
   });
   for(let i=0;i<groups.length-1;i++)if(!groups[i].boundary)groups[i].boundary=groups[i+1].start||groups[i+1].cards[0]||null;
   const activeCount=groups.reduce((n,g)=>n+(g.kind==='active'?g.cards.length:0),0),longList=activeCount>=minItems;groups.forEach(g=>{g.stackable=longList&&g.kind==='active'&&g.cards.length>=minGroupItems;});enabled=groups.some(g=>g.stackable);
   container.classList.toggle('nexa-list-stack-enabled',enabled);
   // Keep an unaffected active stack alive rather than clearing every card on deletion.
   const sameGroup=previous&&groups.find(g=>g.start===previous.start&&g.kind===previous.kind&&g.stackable);
   if(sameGroup){const keep=new Set(sameGroup.cards);previous.cards.filter(c=>!keep.has(c)).forEach(resetCard);activeGroup=sameGroup;sameGroup.cards.forEach(c=>c.classList.add('nexa-list-stack-card'));}
   else{previous?.cards.forEach(resetCard);activeGroup=null;}
  };
  const suspended=()=>container.classList.contains('nexa-list-reflowing')||container.classList.contains('nexa-drop-landing')||!!container.querySelector('.checklist-expanded,.checklist-animating,.swipe-open,.nexa-reorder-source,.nexa-departing,.todo-item__text.editing,.nexa-swipe-active');
  const anchorTop=()=>{const header=document.querySelector('.sticky-header');const rect=header?.getBoundingClientRect?.();return Math.max(fallbackTop,Math.round((rect?.bottom||header?.offsetHeight||0)+8));};
  const naturalTop=(el,containerRect)=>{if(!el)return Infinity;return (containerRect?.top||container.getBoundingClientRect().top)+(Number(el.offsetTop)||0)-(Number(container.scrollTop)||0);};
  const setActiveGroup=g=>{if(activeGroup===g)return;if(activeGroup)releaseGroup(activeGroup);activeGroup=g||null;if(activeGroup)activeGroup.cards.forEach(c=>c.classList.add('nexa-list-stack-card'));};
  const styleActiveGroup=(group,anchor,containerRect)=>{
   const cards=group.cards;let current=-1;
   for(let i=0;i<cards.length;i++){if(naturalTop(cards[i],containerRect)<=anchor+1)current=i;else break;}
   if(current<0)return;
   let incoming=0;
   if(current+1<cards.length){const nextTop=naturalTop(cards[current+1],containerRect),height=cards[current].getBoundingClientRect?.().height||72,travel=clamp(height*.88,58,92);incoming=clamp(1-(nextTop-anchor)/travel,0,1);}
   cards.forEach((card,i)=>{
    card.classList.toggle('nexa-list-stack-front',i===current);
    if(i>current){card.style.setProperty('--nexa-list-z','70');card.style.setProperty('--nexa-list-depth','-1');card.style.setProperty('--nexa-list-scale','1');card.style.setProperty('--nexa-list-y','0px');card.style.setProperty('--nexa-list-opacity','1');card.style.removeProperty('pointer-events');return;}
    const depth=(current-i)+incoming;
    if(depth>=maxLayers){card.style.setProperty('--nexa-list-z','60');card.style.setProperty('--nexa-list-depth',String(depth));card.style.setProperty('--nexa-list-scale','.965');card.style.setProperty('--nexa-list-y','-18px');card.style.setProperty('--nexa-list-opacity','0');card.style.pointerEvents='none';return;}
    const bounded=Math.min(depth,maxLayers-1);card.style.setProperty('--nexa-list-z',String(Math.round(80-bounded*4)));card.style.setProperty('--nexa-list-depth',String(depth));card.style.setProperty('--nexa-list-scale',String(1-bounded*.0105));card.style.setProperty('--nexa-list-y',(-bounded*6)+'px');card.style.setProperty('--nexa-list-opacity',String(1-bounded*.035));if(depth>=.98)card.style.pointerEvents='none';else card.style.removeProperty('pointer-events');
   });
  };
  const update=()=>{
   frame=0;if(document.body.dataset.nexaPage&&document.body.dataset.nexaPage!=='todo')return;
   if(!rows.length)collect();const anchor=anchorTop();container.style.setProperty('--nexa-list-stack-top',anchor+'px');
   if(!enabled){container.classList.remove('nexa-list-stack-suspended');setActiveGroup(null);return;}
   if(suspended()){container.classList.add('nexa-list-stack-suspended');return;}
   container.classList.remove('nexa-list-stack-suspended');const cr=container.getBoundingClientRect();let nextActive=null;
   for(const g of groups){if(!g.stackable||!g.cards.length)continue;const firstTop=naturalTop(g.cards[0],cr);const boundaryTop=g.boundary?naturalTop(g.boundary,cr):Infinity;const lastHeight=g.cards[g.cards.length-1].getBoundingClientRect?.().height||72;const started=firstTop<=anchor+1;const ended=boundaryTop<=anchor+Math.min(58,lastHeight*.68);if(started&&!ended)nextActive=g;}
   setActiveGroup(nextActive);if(activeGroup)styleActiveGroup(activeGroup,anchor,cr);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};const mo=new MutationObserver(()=>{collect();schedule();});mo.observe(container,{childList:true,subtree:false});
  const routeObserver=new MutationObserver(schedule);routeObserver.observe(document.body,{attributes:true,attributeFilter:['data-nexa-page']});
  addEventListener('scroll',schedule,{passive:true});container.addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});collect();update();
  listStackCleanup=()=>{mo.disconnect();routeObserver.disconnect();removeEventListener('scroll',schedule);container.removeEventListener('scroll',schedule);removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);container.classList.remove('nexa-list-stack-suspended','nexa-list-stack-enabled','nexa-list-reflowing');container.style.removeProperty('--nexa-list-stack-top');rows.forEach(resetCard);activeGroup=null;};return listStackCleanup;
 }

 const odometerValues=new Map();
 function mountOdometer(el,target,key){
  if(!el)return;target=Math.max(0,Math.round(Number(target)||0));key=String(key||el.dataset?.nexaOdometer||'value');const text=String(target),oldRaw=odometerValues.has(key)?String(odometerValues.get(key)):'';odometerValues.set(key,target);
  if(reduced()){el.textContent=text;return;}
  const width=Math.max(text.length,oldRaw.length||1),next=text.padStart(width,'0'),prev=(oldRaw||'0').padStart(width,'0');let html='';
  for(let i=0;i<width;i++){const s=Number(prev[i]||0),t=Number(next[i]||0),end=t>=s?t:t+10;const digits=Array.from({length:20},(_,d)=>'<span>'+String(d%10)+'</span>').join('');html+='<span class="nexa-odometer-column"><span class="nexa-odometer-track" style="--nexa-odo-start-y:'+(-s*1.08)+'em;--nexa-odo-end-y:'+(-end*1.08)+'em">'+digits+'</span></span>';}
  el.innerHTML=html;el.setAttribute('aria-label',text);raf2(()=>{el.querySelectorAll('.nexa-odometer-track').forEach(track=>track.classList.add('run'));});
 }
 function mountOdometers(scope){(scope?.querySelectorAll?.('[data-nexa-odometer]')||[]).forEach(el=>mountOdometer(el,el.dataset.nexaValue,el.dataset.nexaOdometer));}
 let homeEntry=0,ringEntry=-1;
 function enterHome(){homeEntry++;}
 function drawRings(scope){const rings=[...(scope?.querySelectorAll?.('.nexa-ring .value[data-nexa-progress]')||[])];if(!rings.length)return;const play=ringEntry!==homeEntry;ringEntry=homeEntry;rings.forEach(circle=>{const target=clamp(Number(circle.dataset.nexaProgress)||0,0,100);circle.setAttribute('stroke-dasharray',target+' 100');if(!play||reduced())return;if(typeof circle.animate==='function')circle.animate([{strokeDasharray:'0 100',opacity:.25},{strokeDasharray:target+' 100',opacity:1}],{duration:720,easing:ease.emphasized,fill:'none'});});}

 // FMV-SELECT-JELLY-001, adapted from the verified Lab (5dbf564).
 // Grow four real flex slots so neighbours yield without overlapping or escaping the header.
 // Horizontal and vertical springs are independently delayed; a new tap retargets live values.
 function createTodoTabJelly(container,initial=0,clock={}){
  const items=[...(container?.querySelectorAll?.('.tab')||[])];
  if(!items.length)return null;
  const now=clock.now||(()=>performance.now()), request=clock.request||requestAnimationFrame,
   cancel=clock.cancel||cancelAnimationFrame, reduce=clock.reduced||reduced;
  const targetIndex=i=>clamp(Number(i)||0,0,items.length-1);
  let selected=targetIndex(initial),frame=0,last=0,destroyed=false;
  const state=items.map((_,i)=>({x:i===selected?1.2:.95,y:i===selected?1.084:.983,vx:0,vy:0,
   tx:i===selected?1.2:.95,ty:i===selected?1.084:.983,startX:0,startY:0,k:580}));
  container.setAttribute('data-nexa-jelly','');
  const paint=()=>state.forEach((s,i)=>{
   items[i].style.setProperty('--nexa-tab-grow',String(clamp(s.x,.86,1.30)));
   items[i].style.setProperty('--nexa-tab-scale-y',String(clamp(s.y,.96,1.12)));
  });
  const snap=()=>{if(frame)cancel(frame);frame=0;last=0;state.forEach(s=>{s.x=s.tx;s.y=s.ty;s.vx=s.vy=0;});paint();};
  function advance(v,d,target,k,dt,damping){
   d+=(-k*(v-target)-2*Math.sqrt(k)*damping*d)*dt;return [v+d*dt,d];
  }
  const close=s=>Math.abs(s.x-s.tx)<.0008&&Math.abs(s.y-s.ty)<.0008&&Math.abs(s.vx)<.008&&Math.abs(s.vy)<.008;
  const tick=stamp=>{
   frame=0;if(destroyed)return;if(reduce()){snap();return;}
   const dt=last?clamp((stamp-last)/1000,1/240,1/30):1/60;last=stamp;
   let pending=false;
   state.forEach(s=>{
    if(stamp>=s.startX)[s.x,s.vx]=advance(s.x,s.vx,s.tx,s.k,dt,.75);else pending=true;
    if(stamp>=s.startY)[s.y,s.vy]=advance(s.y,s.vy,s.ty,s.k*.72,dt,.85);else pending=true;
   });
   paint();if(pending||state.some(s=>!close(s)))frame=request(tick);else snap();
  };
  function select(index,options={}){
   index=targetIndex(index);
   if(index===selected&&!options.snap&&!reduce())return;
   const running=!!frame,stamp=now();selected=index;
   state.forEach((s,i)=>{
    const dist=Math.abs(i-index),delay=running?0:dist*22;
    s.tx=i===index?1.2:.95;s.ty=i===index?1.084:.983;
    s.k=580*Math.max(.62,Math.pow(.88,dist));s.startX=stamp+delay;
    s.startY=stamp+(running?0:delay+50);
   });
   if(options.snap||reduce())snap();else if(!frame){last=0;frame=request(tick);}
  }
  const media=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  const motionChanged=()=>{if(reduce())snap();};
  media?.addEventListener?.('change',motionChanged);
  paint();
  return {select,destroy(){destroyed=true;if(frame)cancel(frame);media?.removeEventListener?.('change',motionChanged);
   items.forEach(item=>{item.style.removeProperty('--nexa-tab-grow');item.style.removeProperty('--nexa-tab-scale-y');});
   container.removeAttribute('data-nexa-jelly');}};
 }

 function navIndicator(nav,active){
  if(!nav||!active)return;
  let indicator=nav.querySelector('.nexa-nav-indicator');
  if(!indicator){
   indicator=document.createElement('span');indicator.className='nexa-nav-indicator';indicator.setAttribute('aria-hidden','true');nav.prepend(indicator);
  }
  const nr=nav.getBoundingClientRect(),ar=active.getBoundingClientRect();
  const target={x:ar.left-nr.left,y:ar.top-nr.top,w:ar.width,h:ar.height};
  indicator.style.setProperty('--nexa-nav-y',target.y+'px');
  indicator.style.setProperty('--nexa-nav-w',target.w+'px');
  indicator.style.setProperty('--nexa-nav-h',target.h+'px');
  if(reduced()){
   if(indicator.__nexaNavRaf)cancelAnimationFrame(indicator.__nexaNavRaf);
   indicator.__nexaNavRaf=0;indicator.__nexaNavX=target.x;indicator.__nexaNavV=0;
   indicator.style.setProperty('--nexa-nav-x',target.x+'px');return;
  }
  // Lunaxy-style persistent selection carrier. Retarget the same physical object and preserve
  // its current velocity instead of cancelling/restarting a CSS tween on every tab tap.
  if(!Number.isFinite(indicator.__nexaNavX)){
   indicator.__nexaNavX=target.x;indicator.__nexaNavV=0;indicator.__nexaNavTarget=target.x;
   indicator.style.setProperty('--nexa-nav-x',target.x+'px');return;
  }
  indicator.__nexaNavTarget=target.x;
  if(indicator.__nexaNavRaf)return;
  let last=0;
  const tick=now=>{
   indicator.__nexaNavRaf=0;
   if(!indicator.isConnected)return;
   if(!last)last=now-16;
   const dt=clamp((now-last)/1000,.006,.032);last=now;
   let x=Number(indicator.__nexaNavX)||0,v=Number(indicator.__nexaNavV)||0;
   const targetX=Number(indicator.__nexaNavTarget)||0;
   // Near-critical spring: calm and monotonic-looking, but velocity survives rapid retargets.
   const omega=14.2,zeta=.94;
   const a=-omega*omega*(x-targetX)-2*zeta*omega*v;
   v=clamp(v+a*dt,-5200,5200);x+=v*dt;
   indicator.__nexaNavX=x;indicator.__nexaNavV=v;
   indicator.style.setProperty('--nexa-nav-x',x+'px');
   if(Math.abs(x-targetX)<.28&&Math.abs(v)<7){
    indicator.__nexaNavX=targetX;indicator.__nexaNavV=0;indicator.style.setProperty('--nexa-nav-x',targetX+'px');return;
   }
   indicator.__nexaNavRaf=requestAnimationFrame(tick);
  };
  indicator.__nexaNavRaf=requestAnimationFrame(tick);
 }
 function routeAxis(from,to){const order=['home','todo','notes','timeline','daily','space'],a=order.indexOf(from),b=order.indexOf(to);if(from==='home'&&to!=='home')return 'child';if(to==='home'&&from!=='home')return 'parent';if(a>=0&&b>=0)return b>a?'forward':'back';return 'forward';}
 function markRouteMotion(body,from,to){
  if(!body)return;body.dataset.nexaMotionAxis=routeAxis(from,to);
  // Animate a bounded header only. Never flush body layout or promote an entire long list.
  body.__nexaHeaderMotion?.cancel();
  clearTimeout(body.__nexaRouteTimer);body.classList.add('nexa-route-animate');
  body.__nexaRouteTimer=setTimeout(()=>body.classList.remove('nexa-route-animate'),300);
  if(reduced())return;
  if(to==='todo'||to==='notes')return;
  const header=to==='home'?document.querySelector('#nexaHome .nexa-page-head'):to==='space'?document.querySelector('#nexaSpace .nexa-page-head'):to==='timeline'?document.querySelector('#nexaTimeline .nexa-page-head'):to==='daily'?document.querySelector('#dailyDrawer .daily-drawer__header'):document.querySelector('.header__top');
  if(header?.animate)body.__nexaHeaderMotion=header.animate([{transform:'translateY(3px)'},{transform:'none'}],{duration:220,easing:ease.emphasized});
  requestAnimationFrame(()=>animateRouteEntry(to));
 }

 function routeSurface(page){
  if(!hasDOM())return null;
  if(page==='home')return document.getElementById('nexaHome');
  if(page==='timeline')return document.getElementById('nexaTimeline');
  if(page==='space')return document.getElementById('nexaSpace');
  if(page==='daily')return document.getElementById('dailyDrawer');
  return document.querySelector('.app');
 }
 function animateRouteEntry(page){
  if(reduced()||page==='todo'||page==='notes')return;const surface=routeSurface(page);if(!surface||!surface.animate)return;
  surface.__nexaRouteEntry?.cancel?.();
  const axis=document.body?.dataset?.nexaMotionAxis||'forward';
  const x=axis==='back'?-14:axis==='forward'?14:0,y=axis==='child'?10:axis==='parent'?-7:3;
  surface.__nexaRouteEntry=surface.animate([
   {transform:`translate3d(${x}px,${y}px,0) scale(.992)`,opacity:.86},
   {offset:.72,transform:'translate3d(0,0,0) scale(1.002)',opacity:1},
   {transform:'translate3d(0,0,0) scale(1)',opacity:1}
  ],{duration:360,easing:'cubic-bezier(.18,.82,.22,1)',fill:'none'});
  const candidates=page==='timeline'?[...surface.querySelectorAll('.timeline-page-head,.timeline-stats,.timeline-new-event,.timeline-month')]:
    page==='home'?[...surface.children]:page==='space'?[...surface.children]:[];
  candidates.slice(0,6).forEach((el,i)=>{if(!el.animate)return;el.animate([
    {opacity:.35,transform:'translate3d(-8px,10px,0) scale(.992)'},
    {opacity:1,transform:'translate3d(0,0,0) scale(1)'}
   ],{duration:330,delay:Math.min(135,i*28),easing:'cubic-bezier(.18,.82,.22,1)',fill:'backwards'});});
 }
 function kickIcon(button){
  if(reduced()||!button)return;const svg=button.querySelector?.(':scope > svg, :scope > span > svg, .nexa-metric-icon svg');if(!svg?.animate)return;
  try{svg.getAnimations?.().forEach(a=>a.cancel());}catch(e){}
  svg.animate([
   {transform:'translateY(0) rotate(0deg) scale(1)'},
   {offset:.42,transform:'translateY(-1.5px) rotate(-4deg) scale(1.055)'},
   {offset:.72,transform:'translateY(.4px) rotate(1.5deg) scale(.992)'},
   {transform:'translateY(0) rotate(0deg) scale(1)'}
  ],{duration:310,easing:'cubic-bezier(.18,.9,.24,1)'});
 }

 function installPressPhysics(){if(!hasDOM()||document.__nexaPressInstalled)return;document.__nexaPressInstalled=true;let pressed=null;
  const release=()=>{if(!pressed)return;const target=pressed;pressed.classList.remove('nexa-pressing');pressed=null;kickIcon(target);};
  document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('button,.category-bar__item,[role="button"]');if(!b||b.disabled||b.classList.contains('nexa-no-press'))return;const r=b.getBoundingClientRect();const min=Math.min(r.width||60,r.height||44);b.style.setProperty('--nexa-press-scale',min<34?'.92':min<52?'.955':'.975');b.classList.add('nexa-pressing');pressed=b;},{capture:true,passive:true});
  document.addEventListener('pointerup',release,true);document.addEventListener('pointercancel',release,true);document.addEventListener('pointerleave',e=>{if(pressed&&e.target===pressed)release();},true);
 }

 function installStateWriting(){if(!hasDOM()||document.__nexaStateWritingInstalled)return;document.__nexaStateWritingInstalled=true;document.addEventListener('click',e=>{const c=e.target.closest?.('.checkbox,.daily-check,.todo-subcheck');if(!c||reduced())return;c.classList.remove('nexa-state-write');void c.offsetWidth;c.classList.add('nexa-state-write');setTimeout(()=>c.classList.remove('nexa-state-write'),390);},true);}

 function installCollapsingSpaceHeader(){if(!hasDOM()||document.__nexaSpaceHeaderInstalled)return;document.__nexaSpaceHeaderInstalled=true;let frame=0;const update=()=>{frame=0;const root=document.getElementById('nexaSpace');if(!root||document.body.dataset.nexaPage!=='space')return;const head=root.querySelector('.nexa-space-page-head');if(!head)return;const r=root.getBoundingClientRect();const p=clamp((-r.top)/74,0,1);head.style.setProperty('--nexa-space-collapse',String(p));head.classList.toggle('is-compact',p>.55);};const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['data-nexa-page']});new MutationObserver(schedule).observe(document.getElementById('nexaSpace')||document.body,{childList:true,subtree:true});schedule();}

 const sheetBindings=new WeakSet();
 const sheetEntryAnimations=new WeakMap();
 function sheetDismiss(sheet){const map=[['#todoCreateOverlay','#todoCreateCancel'],['#dailyEditorOverlay','#dailyEditorClose'],['#dailyCalendarOverlay','#dailyCalendarClose'],['#dailyHistorySheet','#dailyHistorySheetClose'],['#dailyHistoryOverlay','#dailyHistoryClose'],['#timePickerOverlay','#timePickerClose'],['#reminderPickerOverlay','#reminderPickerClose'],['#noteSwipeTopicOverlay','#noteSwipeTopicClose'],['#noteFileImportOverlay','#noteFileImportCancel'],['#noteFileActionsOverlay','#noteFileActionsCancel'],['#noteImageActionsOverlay','#noteImageActionsCancel'],['#aiChatModal','#aiChatClose'],['#recycleModal','#recycleClose'],['#nexaDialog','[data-nx-close]']];for(const[owner,close]of map){const o=sheet.closest(owner)||sheet.matches?.(owner)&&sheet;if(o){o.querySelector(close)?.click();return;}}sheet.dispatchEvent(new CustomEvent('nexa:sheet-dismiss',{bubbles:true}));}
 function bindSheet(sheet){if(!sheet||sheetBindings.has(sheet)||sheet.closest('#aiChatModal.nexa-agent'))return;sheetBindings.add(sheet);sheet.classList.add('nexa-spring-sheet');let grab=sheet.querySelector('.nexa-sheet-grab,.todo-create-handle,.note-file-import-handle,.note-file-actions-handle');if(!grab){grab=document.createElement('div');sheet.prepend(grab);}grab.classList.add('nexa-sheet-grab');grab.setAttribute('aria-hidden','true');let state=null;
  grab.addEventListener('pointerdown',e=>{if(reduced())return;state={id:e.pointerId,start:e.clientY,last:e.clientY,lastT:performance.now(),v:0,dy:0};grab.setPointerCapture?.(e.pointerId);sheet.classList.add('nexa-sheet-dragging');sheet.style.transition='none';e.preventDefault();});
  grab.addEventListener('pointermove',e=>{if(!state||state.id!==e.pointerId)return;const now=performance.now(),raw=e.clientY-state.start,dy=raw<0?-Math.min(14,Math.abs(raw)*.18):raw;const dt=Math.max(8,now-state.lastT);state.v=(e.clientY-state.last)/dt;state.last=e.clientY;state.lastT=now;state.dy=dy;sheet.style.transform=`translate3d(0,${dy}px,0)`;e.preventDefault();});
  const end=e=>{if(!state||e&&state.id!==e.pointerId)return;const s=state;state=null;sheet.classList.remove('nexa-sheet-dragging');sheet.style.transition='';const should=s.dy>Math.min(150,(sheet.getBoundingClientRect().height||400)*.28)||s.v>.72;if(should){if(typeof sheet.animate==='function'){const dismissAnim=sheet.animate([{transform:`translate3d(0,${s.dy}px,0)`},{transform:'translate3d(0,105%,0)'}],{duration:240,easing:ease.accelerate,fill:'forwards'});dismissAnim.finished.catch(()=>{}).then(()=>{try{dismissAnim.cancel();}catch(err){}sheet.style.transform='';sheetDismiss(sheet);});}else sheetDismiss(sheet);}else{sheet.style.transform='';sheet.classList.add('nexa-sheet-rebound');setTimeout(()=>sheet.classList.remove('nexa-sheet-rebound'),360);}};
  grab.addEventListener('pointerup',end);grab.addEventListener('pointercancel',end);
 }
 function presentSheet(sheet,options){
  options=options||{};if(!sheet||reduced())return Promise.resolve();bindSheet(sheet);
  const previous=sheetEntryAnimations.get(sheet);try{previous?.cancel?.();}catch(e){}
  sheet.classList.remove('nexa-sheet-presenting-fallback');sheet.classList.add('nexa-sheet-presenting');
  sheet.style.removeProperty('transform');sheet.style.removeProperty('opacity');
  const rect=sheet.getBoundingClientRect?.()||{height:320};
  const viewport=Math.max(480,Number(root.innerHeight)||720);
  // Start genuinely below the viewport, then carry a tiny amount of velocity beyond the
  // resting point. The last 30% slows down and settles, matching the Banner's physical feel.
  const travel=Math.max(170,Math.min(viewport*.72,(Number(rect.height)||320)+viewport*.42));
  const frames=[
   {offset:0,transform:`translate3d(0,${travel}px,0) scale(.986)`,opacity:.94},
   {offset:.66,transform:'translate3d(0,-8px,0) scale(1.003)',opacity:1},
   {offset:.84,transform:'translate3d(0,2.5px,0) scale(.999)',opacity:1},
   {offset:1,transform:'translate3d(0,0,0) scale(1)',opacity:1}
  ];
  const finish=()=>{sheet.classList.remove('nexa-sheet-presenting');sheetEntryAnimations.delete(sheet);};
  if(typeof sheet.animate!=='function'){
   sheet.style.setProperty('--nexa-sheet-enter-distance',travel+'px');sheet.classList.add('nexa-sheet-presenting-fallback');
   return new Promise(resolve=>setTimeout(()=>{sheet.classList.remove('nexa-sheet-presenting-fallback','nexa-sheet-presenting');sheet.style.removeProperty('--nexa-sheet-enter-distance');resolve();},500));
  }
  const animation=sheet.animate(frames,{duration:Number(options.duration)||480,easing:'cubic-bezier(.16,.78,.18,1)',fill:'both'});sheetEntryAnimations.set(sheet,animation);
  return animation.finished.catch(()=>{}).then(()=>{try{animation.cancel();}catch(e){}finish();});
 }
 // Scan added subtrees only. Streaming text and removed nodes cannot introduce sheets.
 const sheetSelector=['.todo-create-sheet','.daily-editor','.daily-calendar','.daily-history-card','.daily-history-sheet','.time-picker','.reminder-picker','.note-swipe-topic-sheet','.note-file-import-sheet','.note-file-actions-sheet','.ai-chat-modal__content','.recycle-modal__content','.nexa-dialog>section'].join(',');
 function visitAddedElements(records,selector,visit){
  const candidates=new Set();
  for(const record of records)for(const node of record.addedNodes||[])if(node.nodeType===1&&node.isConnected)candidates.add(node);
  for(const node of candidates){
   let parent=node.parentElement,covered=false;
   while(parent){if(candidates.has(parent)){covered=true;break;}parent=parent.parentElement;}
   if(covered)continue;
   if(node.matches(selector))visit(node);node.querySelectorAll(selector).forEach(visit);
  }
 }
 function scanSheets(){if(!hasDOM())return;document.querySelectorAll(sheetSelector).forEach(bindSheet);}
 function installSheets(){if(!hasDOM()||document.__nexaSheetsInstalled)return;document.__nexaSheetsInstalled=true;scanSheets();new MutationObserver(records=>visitAddedElements(records,sheetSelector,bindSheet)).observe(document.body,{childList:true,subtree:true});}

 function showPeek(source,kind,id){if(!hasDOM()||!source||reduced())return;closePeek();const overlay=document.createElement('div');overlay.className='nexa-peek-overlay';overlay.dataset.kind=kind;overlay.dataset.id=String(id);const card=document.createElement('section');card.className='nexa-peek-card';let content='';
  if(kind==='todo'){const title=source.querySelector('.todo-item__text')?.textContent?.trim()||'任务';const meta=source.querySelector('.todo-item__category')?.textContent?.trim()||'';const checklist=[...source.querySelectorAll('.todo-subitem__text')].slice(0,4).map(n=>'<li>'+escapeHTML(n.textContent)+'</li>').join('');content='<div class="nexa-peek-kicker">Todo · '+escapeHTML(meta)+'</div><h3>'+escapeHTML(title)+'</h3>'+(checklist?'<ul>'+checklist+'</ul>':'')+'<div class="nexa-peek-actions"><button data-peek-action="open">定位</button><button data-peek-action="toggle">完成状态</button><button data-peek-action="reminder">提醒</button><button data-peek-action="delete">删除</button></div>';}
  else{const cardSource=source.matches?.('[data-note-open-id]')?source:source.querySelector?.('[data-note-open-id]');const title=cardSource?.querySelector('.note-node-title')?.textContent?.trim()||'笔记';const preview=cardSource?.querySelector('.note-recent-card__preview')?.textContent?.trim()||'';content='<div class="nexa-peek-kicker">Note</div><h3>'+escapeHTML(title)+'</h3><p>'+escapeHTML(preview||'打开查看完整内容')+'</p><div class="nexa-peek-actions"><button data-peek-action="open">打开</button><button data-peek-action="tag">标签</button></div>';}
  card.innerHTML=content;overlay.append(card);document.body.append(overlay);requestAnimationFrame(()=>overlay.classList.add('active'));let sy=0,sx=0;overlay.addEventListener('pointerdown',e=>{sy=e.clientY;sx=e.clientX;},{passive:true});overlay.addEventListener('pointerup',e=>{const dy=e.clientY-sy,dx=e.clientX-sx;if(dy<-58&&Math.abs(dy)>Math.abs(dx)){document.dispatchEvent(new CustomEvent('nexa:peek-action',{detail:{kind,id:Number(id),action:'open'}}));closePeek();}},{passive:true});overlay.addEventListener('click',e=>{const b=e.target.closest('[data-peek-action]');if(b){document.dispatchEvent(new CustomEvent('nexa:peek-action',{detail:{kind,id:Number(id),action:b.dataset.peekAction}}));closePeek();return;}if(e.target===overlay)closePeek();});
 }
 function escapeHTML(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function closePeek(){const old=hasDOM()&&document.querySelector('.nexa-peek-overlay');if(!old)return;old.classList.remove('active');setTimeout(()=>old.remove(),220);}

 const children=todo=>Array.isArray(todo.checklist)?todo.checklist:[];
 const checklistStatus=items=>items.every(item=>item.done)?'completed':items.some(item=>item.done)?'in-progress':'todo';
 function advanceStatus(todo){
  const items=children(todo);
  if(items.length){
   const done=items.some(item=>!item.done);
   items.forEach(item=>{item.done=done;});
   todo.status=checklistStatus(items);
  }else{
   todo.status=todo.status==='todo'?'in-progress':todo.status==='in-progress'?'completed':'todo';
  }
  return todo.status;
 }
 function asChild(todo){
  const {checklist,checklistExpanded,...item}=todo;
  return {...item,done:todo.status==='completed'};
 }
 function mergeTodoPairData(source,target,id,now){
  if(!source||!target||Number(source.id)===Number(target.id)||[source,target].some(t=>!String(t.text||'').trim()))return null;
  const existing=children(target).length?target:children(source).length?source:null;
  // Stable's native reminders are top-level only. Never hide one inside a checklist.
  if([source,target].some(todo=>(todo!==existing&&Number(todo.reminderAt)>0)||children(todo).some(item=>Number(item.reminderAt)>0)))return null;
  if(!existing&&(!Number.isSafeInteger(id)||id<=0||[source.id,target.id].some(x=>Number(x)===id)))return null;
  const checklist=[target,source].flatMap(todo=>{
   const items=children(todo);
   if(!items.length)return [asChild(todo)];
   // A disappearing checklist can still have a reminder of its own.
   return todo!==existing&&Number(todo.reminderAt)>0?[asChild(todo),...items]:items;
  }).map(item=>({...item}));
  const parent=existing?{...existing}:{id,text:'新清单',createdAt:now??Date.now()};
  const ids=checklist.map(item=>Number(item.id));
  if(ids.includes(Number(parent.id))||new Set(ids).size!==ids.length)return null;
  parent.createdAt=target.createdAt||parent.createdAt;
  return {...parent,category:target.category||'全部',status:checklistStatus(checklist),checklistExpanded:true,checklist};
 }
 function restoreTodoPairData(source,target,merged){
  const items=new Map(children(merged).map(item=>[Number(item.id),item]));
  const originals=new Set([source,target].flatMap(todo=>[Number(todo.id),...children(todo).map(item=>Number(item.id))]));
  return [source,target].map(todo=>{
   const retained=Number(todo.id)===Number(merged.id);
   const item=retained?merged:items.get(Number(todo.id));
   const restored=item?{...todo,text:item.text,reminderAt:item.reminderAt}:todo;
   if(!children(todo).length){
    return item?{...restored,status:item.done?'completed':item.status==='completed'?'todo':item.status}:restored;
   }
   const checklist=children(todo).map(child=>items.get(Number(child.id))).filter(Boolean);
   if(retained)checklist.push(...children(merged).filter(child=>!originals.has(Number(child.id))));
   return {...restored,checklist,status:checklist.length?checklistStatus(checklist):todo.status};
  });
 }

 let reorderBinding=null, cancelTodoDrag=()=>false;
 function todoEdgeScrollVelocity(y,top,bottom,edge,maxPerMs){
  edge=Number(edge)||92;maxPerMs=Number(maxPerMs)||1.08;
  if(y<top+edge){const t=clamp((top+edge-y)/edge,0,1);return-maxPerMs*t*t;}
  if(y>bottom-edge){const t=clamp((y-(bottom-edge))/edge,0,1);return maxPerMs*t*t;}
  return 0;
 }
 // Reorder anchors preserve Stable's date key convention; merge uses its own transaction.
 function anchorTodoOrder(ids,movedId,beforeId,afterId){
  const moved=Number(movedId),next=ids.map(Number).filter(id=>id!==moved);
  const anchor=beforeId??afterId;
  const index=anchor==null?0:next.indexOf(Number(anchor));
  if(index<0)return null;
  next.splice(index+(afterId!=null?1:0),0,moved);return next;
 }
 function findTodoMergeTarget(rows,y,x){
  return (rows||[]).find(r=>{
   const height=r.bottom-r.top;
   const gap=Math.min(16,Math.max(6,height*.14));
   return height>0&&y>=r.top+gap&&y<=r.bottom-gap&&x>=r.left&&x<=r.right;
  })||null;
 }
 // FMV: keep the released visual carrier until the real destination takes ownership.
 function todoLandingDuration(distance,merge=false){
  return Math.round(clamp((merge?420:280)+Math.abs(distance)*.27,merge?420:280,merge?620:500));
 }
 function todoLandingPlan(from,to,merge=false){
  const dx=to.left-from.left,dy=to.top-from.top;
  return {dx,dy,duration:todoLandingDuration(Math.hypot(dx,dy),merge),startScale:from.width/Math.max(1,to.width)};
 }
 // FMV shared-element landing: the complete imported region is the endpoint.
 function todoMergeBounds(rects,fallback){
  const valid=(rects||[]).filter(r=>r&&r.width>0&&r.height>0);
  if(!valid.length)return fallback;
  const left=Math.min(...valid.map(r=>r.left)),top=Math.min(...valid.map(r=>r.top));
  const right=Math.max(...valid.map(r=>r.left+r.width)),bottom=Math.max(...valid.map(r=>r.top+r.height));
  return {left,top,width:right-left,height:bottom-top};
 }
 function todoMergeLandingFrames(from,to){
  const distance=Math.hypot(to.left-from.left,to.top-from.top);
  const duration=Math.round(clamp(570+distance*.27,570,780));
  const hold=Math.min(.12,64/duration),arrival=1-hold;
  // Fixed final layout: interpolate compositor geometry, never width/height per frame.
  const sx=from.width/Math.max(1,to.width),sy=from.height/Math.max(1,to.height);
  const end={transform:'translate3d('+(to.left-from.left)+'px,'+(to.top-from.top)+'px,0) scale(1,1)',opacity:1};
  return {duration,arrival,width:to.width,height:to.height,sourceScaleX:1/sx,sourceScaleY:1/sy,frames:[
   {offset:0,transform:'translate3d(0,0,0) scale('+sx+','+sy+')',opacity:1,easing:'cubic-bezier(.19,.78,.22,1)'},
   {...end,offset:arrival},
   {...end,offset:1}
  ]};
 }
 // Separate motion grammars: a single item retains identity, a whole checklist
 // loses its outer identity only after contacting the receiving card.
 function todoMergeMaterialFrames(arrival){
  const shell=[{opacity:0,offset:0},{opacity:0,offset:arrival*.10},{opacity:1,offset:arrival*.40},{opacity:1,offset:1}];
  const source=[{opacity:1,offset:0},{opacity:1,offset:arrival*.40},{opacity:0,offset:arrival*.91},{opacity:0,offset:1}];
  const content=[{opacity:0,offset:0},{opacity:0,offset:arrival*.40},{opacity:1,offset:arrival*.91},{opacity:1,offset:1}];
  return {shell,source,content};
 }
 // Adapt FMV continuous-motion smoothStep/minimumJerk: sample once, then
 // compositor playback. All tracks use a common normalized clock.
 const mergeSmooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
 const mergeJerk=u=>{u=clamp(u,0,1);return u*u*u*(10+u*(-15+6*u));};
 function todoLiquidGrowth(flight,p){return mergeSmooth((p-flight.growStart)/(flight.growEnd-flight.growStart));}
 function todoLiquidMergeFrames(from,to,offset={x:0,y:0}){
  const cx=to.left+to.width/2,cy=to.top+to.height*.80;
  const ox=Number(offset.x)||0,oy=Number(offset.y)||0;
  const distance=Math.hypot(cx+ox-from.left-from.width/2,cy+oy-from.top-from.height/2);
  const duration=Math.round(clamp(720+distance*.26,720,900));
  const contact=.28,growStart=contact,growEnd=.91,collapseEnd=.96;
  const flight={duration,contact,growStart,growEnd,collapseEnd};
  const sink=Math.min(14,Math.max(7,from.height*.16));
  const at=p=>{
   const approach=1-(1-clamp(p/contact,0,1))**3;
   const e=clamp((p-contact)/(collapseEnd-contact),0,1);
   const contraction=mergeJerk(e),g=todoLiquidGrowth(flight,p);
   const scale=Math.max(0,1-contraction);
   // Whole card converges to one point; no lateral spread, no ripples.
   const centerX=from.left+from.width/2+(cx+ox-from.left-from.width/2)*approach-ox*g;
   const centerY=from.top+from.height/2+(cy+oy-from.top-from.height/2)*approach-oy*g+sink*contraction;
   const x=centerX-from.left-from.width*scale/2,y=centerY-from.top-from.height*scale/2;
   const opacity=1-mergeSmooth((e-.14)/.86);
   return {offset:p,transform:'translate3d('+x+'px,'+y+'px,0) scale('+scale+','+scale+')',opacity};
  };
  const offsets=[0,contact,...Array.from({length:20},(_,i)=>contact+(collapseEnd-contact)*(i+1)/20),1];
  // Initial approach uses a decelerating curve, with subsequent samples
  // matching the same spatial growth clock for the moving target anchor.
  const frames=offsets.map(at);frames[0].easing='cubic-bezier(.16,.75,.24,1)';
  return {...flight,frames};
 }
 function todoLiquidLayoutFrames(flight,dx,dy,cut=0,clip=false){
  const offsets=[0,flight.growStart,...Array.from({length:20},(_,i)=>flight.growStart+(flight.growEnd-flight.growStart)*(i+1)/20),1];
  return offsets.map(offset=>{
   const remaining=1-todoLiquidGrowth(flight,offset);
   const frame={offset,transform:'translate3d('+dx*remaining+'px,'+dy*remaining+'px,0)'};
   if(clip)frame.clipPath='inset(0 0 '+cut*remaining+'px 0 round 16px)';
   return frame;
  });
 }
 function todoLiquidSpaceStart(flight,required){
  const q=clamp(required,0,1);let lo=flight.growStart,hi=flight.growEnd;
  for(let i=0;i<14;i++){const mid=(lo+hi)/2;if(todoLiquidGrowth(flight,mid)<q)lo=mid;else hi=mid;}
  return hi;
 }
 function todoLiquidCascade(count,index,duration,spaceStart=0){
  const step=count>1?Math.min(42,150/(count-1)):0;
  const start=Math.min(.94,Math.max(.36+index*step/duration,spaceStart));
  const end=Math.min(.99,start+240/duration);
  return [{offset:0,opacity:0,transform:'translate3d(0,12px,0)'},
   {offset:start,opacity:0,transform:'translate3d(0,12px,0)',easing:'cubic-bezier(.18,.86,.25,1)'},
   {offset:end,opacity:1,transform:'translate3d(0,0,0)'},{offset:1,opacity:1,transform:'translate3d(0,0,0)'}];
 }
 // Shell outline is its own paint track, separate from the fixed-layout flight.
 function todoMergeOutlineFrames(from,to,arrival,radius){
  const rx=Math.max(0,radius)*to.width/Math.max(1,from.width),ry=Math.max(0,radius)*to.height/Math.max(1,from.height);
  return [{offset:0,borderRadius:rx+'px / '+ry+'px',easing:'cubic-bezier(.19,.78,.22,1)'},{offset:arrival,borderRadius:'0px'},{offset:1,borderRadius:'0px'}];
 }
 function todoMergeNearViewport(rect,top,bottom,margin=120){
  return !!rect&&rect.top+rect.height>=top-margin&&rect.top<=bottom+margin;
 }
 function landTodoDrag(proxy,destination,container,before,options,done){
  const animations=[],hidden=[],cleanupNodes=[];
  let finished=false,timer=0;
  const finish=()=>{
   if(finished)return;finished=true;clearTimeout(timer);
   animations.forEach(a=>{try{a.cancel();}catch(e){}});
   hidden.forEach(el=>el.classList.remove('nexa-drop-hidden'));
   cleanupNodes.forEach(el=>el.classList.remove('nexa-drop-growing'));
   proxy?.remove();done?.();
  };
  if(!proxy||!destination||!destination.isConnected||reduced()||typeof proxy.animate!=='function'){finish();return null;}
  const from=proxy.getBoundingClientRect(),to=destination.getBoundingClientRect();
  if(!from.width||!to.width||!to.height){finish();return null;}
  const merge=options.merge===true,liquid=merge&&options.sourceChecklist===true;
  const oldTarget=options.oldTarget;
  const importedIds=new Set(merge?options.childIds:[]);
  const targetChildren=merge?[...destination.querySelectorAll('.todo-subitem[data-sub-id]')].filter(el=>(liquid&&!options.targetChecklist)||importedIds.has(Number(el.dataset.subId))):[];
  const imported=targetChildren.map(el=>({el,rect:el.getBoundingClientRect()})).filter(item=>item.rect.width>0&&item.rect.height>0);
  const headerRect=destination.querySelector('.todo-item__main')?.getBoundingClientRect()||to;
  const aim=todoMergeBounds(imported.map(item=>item.rect),headerRect);
  const mergeFlight=merge&&!liquid?todoMergeLandingFrames(from,aim):null;
  const targetOffset={x:(oldTarget?.left??to.left)-to.left,y:(oldTarget?.top??to.top)-to.top};
  const liquidFlight=liquid?todoLiquidMergeFrames(from,headerRect,targetOffset):null;
  const plan=todoLandingPlan(from,merge?aim:to,merge),duration=liquidFlight?.duration??mergeFlight?.duration??plan.duration;
  const curve='cubic-bezier(.18,.72,.22,1)';
  const play=(el,frames,ms=duration,easing=curve)=>{
   if(typeof el.animate!=='function')return;
   const a=el.animate(frames,{duration:ms,easing,fill:'both'});animations.push(a);return a;
  };
  // Read geometry in a single batch before starting animations. Merge only animates
  // neighbours that are visible/near-visible at either endpoint, not the full database.
  const viewTop=root.visualViewport?.offsetTop||0,viewBottom=viewTop+(root.visualViewport?.height||root.innerHeight||0);
  const shifts=[];
  for(const el of flowRows(container)){
   if(el===destination)continue;
   const old=before?.get(motionKey(el));if(!old)continue;
   const r=el.getBoundingClientRect(),dx=old.left-r.left,dy=old.top-r.top;
   if(Math.abs(dx)<.5&&Math.abs(dy)<.5)continue;
   if(merge&&!todoMergeNearViewport(old,viewTop,viewBottom)&&!todoMergeNearViewport(r,viewTop,viewBottom))continue;
   shifts.push({el,dx,dy});
  }
  for(const {el,dx,dy} of shifts){if(liquid)play(el,todoLiquidLayoutFrames(liquidFlight,dx,dy),duration,'linear');else play(el,[{transform:'translate3d('+dx+'px,'+dy+'px,0)'},{transform:'translate3d(0,0,0)'}],duration,'cubic-bezier(.18,.80,.24,1)');}
  proxy.classList.remove('nexa-reorder-clone');
  proxy.classList.add('nexa-drop-flight');
  proxy.style.left=from.left+'px';proxy.style.top=from.top+'px';proxy.style.transform='none';
  if(!merge){
   // An expanded card was picked up as a compact preview. Grow its actual final
   // content under a clip, without vertically scaling the text.
   const copy=destination.cloneNode(true);
   proxy.replaceChildren(...copy.childNodes);
   const scale=plan.startScale,cut=Math.max(0,to.height-from.height/Math.max(.01,scale));
   proxy.style.width=to.width+'px';proxy.style.height=to.height+'px';
   destination.classList.add('nexa-drop-hidden');hidden.push(destination);
   play(proxy,[
    {transform:'scale('+scale+')',clipPath:'inset(0 0 '+cut+'px 0 round 16px)',opacity:.98},
    {transform:'translate3d('+plan.dx+'px,'+plan.dy+'px,0) scale(1)',clipPath:'inset(0 0 0 0 round 16px)',opacity:1}
   ]);
  }else if(liquid){
   // Source contraction, moving anchor, receiving growth, and surrounding
   // FLIP all share the measured geometry and one clock.
   proxy.classList.add('nexa-liquid-merge-flight');
   proxy.style.width=from.width+'px';proxy.style.height=from.height+'px';
   const dx=targetOffset.x,dy=targetOffset.y;
   const oldHeight=oldTarget?.height??headerRect.height;
   const cut=Math.max(0,to.height-oldHeight);
   // Clip only the receiving surface, never the full list. Long targets still
   // grow if the changing bottom is near the viewport; otherwise no visible
   // edge needs animation. Avoid forcing a full-height compositor layer.
   const clipGrowth=cut>0&&(to.height<=Math.max(1,viewBottom-viewTop)*1.6||
    todoMergeNearViewport({top:to.top+dy+oldHeight,height:1},viewTop,viewBottom));
   destination.classList.add('nexa-drop-growing');cleanupNodes.push(destination);
   play(destination,todoLiquidLayoutFrames(liquidFlight,dx,dy,cut,clipGrowth),duration,'linear');
   play(proxy,liquidFlight.frames,duration,'linear');
   const visible=imported.filter(({rect})=>todoMergeNearViewport(rect,viewTop,viewBottom));
   visible.forEach(({el,rect},index)=>{
    // The receiving surface must release the row's initial space before it
    // floats upward. Use actual row position, not merely its array index.
    const required=cut>0?clamp((rect.top-to.top+Math.min(rect.height*.28,12)-oldHeight)/cut,0,1):0;
    const spaceStart=todoLiquidSpaceStart(liquidFlight,required);
    play(el,todoLiquidCascade(visible.length,index,duration,spaceStart),duration,'linear');
   });
  }else{
   // The target grows while a single opaque carrier approaches its final imported rows.
   // Only the inner content changes near arrival; the carrier itself never fades out.
   const sourceStyle=getComputedStyle(proxy),sourceBackground=sourceStyle.backgroundColor;
   const sourceRadius=parseFloat(sourceStyle.borderTopLeftRadius)||14;
   const sourceBorder=sourceStyle.borderTopWidth+' '+sourceStyle.borderTopStyle+' '+sourceStyle.borderTopColor;
   const targetBackground=getComputedStyle(destination.querySelector('.todo-item__inner')||destination).backgroundColor;
   proxy.classList.add('nexa-merge-flight');
   // The carrier and both faces have fixed dimensions for the entire flight.
   proxy.style.width=mergeFlight.width+'px';proxy.style.height=mergeFlight.height+'px';
   const sourceFace=document.createElement('div');
   sourceFace.className='nexa-merge-source-face';
   sourceFace.style.backgroundColor='transparent';
   Object.assign(sourceFace.style,{width:from.width+'px',height:from.height+'px',right:'auto',bottom:'auto',transformOrigin:'top left',transform:'scale('+mergeFlight.sourceScaleX+','+mergeFlight.sourceScaleY+')'});
   sourceFace.append(...proxy.childNodes);
   // Fixed-size receiving shell appears progressively under the source shell,
   // so corners, outline and material change with the flight rather than at handoff.
   const receivingShell=document.createElement('div');
   receivingShell.className='nexa-merge-receiving-shell';
   receivingShell.style.backgroundColor=targetBackground;
   if(imported.length){
    const parent=imported[0].el.parentElement,style=getComputedStyle(parent),bounds=parent.getBoundingClientRect();
    if(style.backgroundColor!=='rgba(0, 0, 0, 0)'&&style.backgroundColor!=='transparent')receivingShell.style.backgroundColor=style.backgroundColor;
    if(style.backgroundImage!=='none'){
     receivingShell.style.backgroundImage=style.backgroundImage;
     receivingShell.style.backgroundSize=bounds.width+'px '+bounds.height+'px';
     receivingShell.style.backgroundPosition=(bounds.left-aim.left)+'px '+(bounds.top-aim.top)+'px';
     receivingShell.style.backgroundRepeat='no-repeat';
    }
   }
   const finalFace=document.createElement('div');
   finalFace.className='nexa-merge-final-face';
   finalFace.style.width=aim.width+'px';finalFace.style.height=aim.height+'px';
   for(const {el,rect} of imported){
    const copy=el.cloneNode(true);
    copy.classList.remove('nexa-drop-hidden');
    copy.style.position='absolute';copy.style.boxSizing='border-box';
    copy.style.left=(rect.left-aim.left)+'px';copy.style.top=(rect.top-aim.top)+'px';
    copy.style.width=rect.width+'px';copy.style.height=rect.height+'px';copy.style.margin='0';
    finalFace.append(copy);
    el.classList.add('nexa-drop-hidden');hidden.push(el);
   }
   // If no real imported row is measurable, preserve the source face to the header endpoint.
   const originShell=document.createElement('div');
   originShell.className='nexa-merge-origin-shell';
   originShell.style.backgroundColor=sourceBackground;
   originShell.style.border=sourceBorder;
   proxy.append(originShell);
   if(imported.length)proxy.append(receivingShell);
   proxy.append(sourceFace);
   if(imported.length)proxy.append(finalFace);
   const dx=(oldTarget?.left??to.left)-to.left,dy=(oldTarget?.top??to.top)-to.top;
   const cut=Math.max(0,to.height-(oldTarget?.height??aim.height));
   destination.classList.add('nexa-drop-growing');cleanupNodes.push(destination);
   const arrival=mergeFlight.arrival;
   // Keep a single target reveal on normal-size cards; very tall checklists
   // skip the expensive full-height animated clip, but retain flight and row ownership.
   const clipGrowth=to.height<=Math.max(1,viewBottom-viewTop)*1.6;
   const targetStart={offset:0,transform:'translate3d('+dx+'px,'+dy+'px,0)',easing:'cubic-bezier(.19,.78,.22,1)'};
   const targetEnd={transform:'translate3d(0,0,0)'};
   if(clipGrowth){targetStart.clipPath='inset(0 0 '+cut+'px 0 round 16px)';targetEnd.clipPath='inset(0 0 0 0 round 16px)';}
   play(destination,[targetStart,{...targetEnd,offset:arrival},{...targetEnd,offset:1}],duration,'linear');
   play(proxy,mergeFlight.frames,duration,'linear');
   play(proxy,todoMergeOutlineFrames(from,aim,arrival,sourceRadius),duration,'linear');
   if(imported.length){
    // Material first, content follows. The receiving shell is fully opaque
    // before source content fades; no mid-flight transparent gap or late shell swap.
    const material=todoMergeMaterialFrames(arrival);
    play(receivingShell,material.shell,duration,'linear');
    play(sourceFace,material.source,duration,'linear');
    play(finalFace,material.content,duration,'linear');
   }

  }
  timer=setTimeout(finish,duration+(merge?180:45));
  Promise.all(animations.map(a=>a.finished.catch(()=>{}))).then(finish);
  return finish;
 }
 function enableTodoReorder(container){
  if(reorderBinding)reorderBinding();
  if(!container)return function(){};
  const header=document.querySelector('.sticky-header'),nav=document.getElementById('nexaNav');
  const instruction='拖到空隙放置，停在卡片中央合并';
  let hold=0,state=null,clone=null,hint=null,today=null,line=null,frame=0,suppressUntil=0,landingCleanup=null;
  const cancelLanding=()=>{const stop=landingCleanup;landingCleanup=null;stop?.();return !!stop;};
  const cancelHold=()=>{clearTimeout(hold);hold=0;};
  const eligible=e=>{const row=e.target.closest?.('.todo-item[data-id]');return !row||e.target.closest?.('button,.checkbox,.todo-checklist-shell,.todo-item__category,[contenteditable="true"]')?null:row;};
  const clearTarget=()=>{if(state?.target)state.target.classList.remove('nexa-merge-target','nexa-merge-armed');if(state){state.target=null;clearTimeout(state.armTimer);state.armed=false;}};
  const setTarget=target=>{
   if(target===state.target)return;
   clearTarget();state.target=target;
   if(!target)return;
   target.classList.add('nexa-merge-target');hint.textContent='停留片刻后松手合并';
   const s=state;s.armTimer=setTimeout(()=>{if(state!==s||s.target!==target||!target.isConnected)return;s.armed=true;target.classList.add('nexa-merge-armed');hint.textContent='松手合并到这里';try{root.AndroidBridge?.performHaptic?.('tick');}catch(e){}},280);
  };
  const finish=(cancelled=false,instant=false)=>{
   cancelHold();if(!state)return;
   const s=state,mergeTarget=s.armed&&s.target?.isConnected?s.target:null;
   const ready=s.ready&&s.row.isConnected,proxy=clone;
   const sourceChecklist=s.row.classList.contains('has-checklist');
   const targetChecklist=!!mergeTarget?.classList.contains('has-checklist');
   cancelAnimationFrame(frame);frame=0;
   const before=s.dragging?captureFlow(container):null;
   const oldTarget=mergeTarget?before?.get('todo:'+mergeTarget.dataset.id):null;
   clearTarget();state=null;
   if(proxy&&ready&&!instant)container.classList.add('nexa-drop-landing');
   s.row.classList.remove('nexa-longpress-ready','nexa-reorder-source');container.classList.remove('nexa-reorder-active');
   hint?.remove();today?.remove();line?.remove();clone=hint=today=line=null;
   document.dispatchEvent(new CustomEvent('nexa:todo-drag-end'));
   if(s.ready)suppressUntil=Date.now()+650;
   if(!proxy||!ready||instant){proxy?.remove();container.classList.remove('nexa-drop-landing');return;}
   const landing={id:Number(s.row.dataset.id),applied:false,childIds:[]};
   if(!cancelled){
    if(mergeTarget){document.dispatchEvent(new CustomEvent('nexa:todo-merge',{detail:{sourceId:Number(s.row.dataset.id),targetId:Number(mergeTarget.dataset.id),landing}}));}
    else if(s.drop)document.dispatchEvent(new CustomEvent('nexa:todo-reorder',{detail:{...s.drop,movedId:Number(s.row.dataset.id),landing}}));
   }
   const dest=container.querySelector('.todo-item[data-id="'+landing.id+'"]');
   const done=()=>{landingCleanup=null;container.classList.remove('nexa-drop-landing');document.dispatchEvent(new CustomEvent('nexa:todo-drag-end'));root.dispatchEvent(new Event('scroll'));};
   landingCleanup=landTodoDrag(proxy,dest,container,before,{merge:!!mergeTarget&&landing.applied,oldTarget,childIds:landing.childIds,sourceChecklist,targetChecklist},done);
   // Business state has already committed (or failed safely); animation owns no data.
  };
  cancelTodoDrag=()=>{if(state){finish(true,true);return true;}return cancelLanding();};
  const prep=(row,x,y,id)=>{
   finish(true,true);cancelLanding();state={row,startX:x,startY:y,x,y,id,ready:false,dragging:false,date:row.dataset.dateKey,status:row.dataset.statusGroup,target:null,armed:false,drop:null};
   const s=state;hold=setTimeout(()=>{hold=0;if(state!==s)return;s.ready=true;row.classList.add('nexa-longpress-ready');try{root.AndroidBridge?.performHaptic?.('tick');}catch(e){}},330);
  };
  const startDrag=()=>{
   const row=state.row;state.dragging=true;cancelHold();
   row.classList.remove('nexa-longpress-ready');
   container.classList.add('nexa-reorder-active');
   // Release reveal transforms BEFORE measuring or cloning. Keep original cards in place.
   container.querySelectorAll('.nexa-reveal-active').forEach(el=>{el.classList.remove('nexa-reveal-active');el.style.removeProperty('opacity');el.style.removeProperty('translate');});
   document.dispatchEvent(new CustomEvent('nexa:todo-drag-start'));
   const r=row.getBoundingClientRect(),mainHeight=row.querySelector('.todo-item__main').offsetHeight;
   state.offsetY=clamp(state.startY-r.top,0,mainHeight);
   row.classList.add('nexa-reorder-source');
   clone=row.cloneNode(true);clone.classList.remove('nexa-reorder-source','nexa-longpress-ready','nexa-list-stack-card','nexa-list-stack-front');clone.classList.remove('nexa-reveal-active','nexa-pressing');clone.style.removeProperty('opacity');clone.style.removeProperty('translate');clone.style.removeProperty('transform');clone.classList.add('nexa-reorder-clone');clone.setAttribute('aria-hidden','true');clone.inert=true;clone.querySelector('.todo-checklist-shell')?.remove();clone.style.left=r.left+'px';clone.style.top=r.top+'px';clone.style.width=r.width+'px';document.body.append(clone);
   hint=document.createElement('div');hint.className='nexa-merge-hint';hint.setAttribute('role','status');hint.textContent=instruction;document.body.append(hint);
   line=document.createElement('div');line.className='nexa-todo-drop-line';line.hidden=true;document.body.append(line);
   if(container.dataset.todayDate&&state.date!==container.dataset.todayDate){
    today=document.createElement('div');today.className='nexa-todo-drop-today';today.textContent='移到今天顶部';document.body.append(today);
   }
   // Measure untransformed layout once. Dragging only moves the proxy and drop marker.
   const top=container.getBoundingClientRect().top;
   const sections=new Map(),mergeRows=[];
   for(const el of container.children){
    const r=el.getBoundingClientRect();
    if(el.matches('.date-divider[data-date]'))sections.set(el.dataset.date,{el,top:r.top-top,bottom:r.bottom-top,rows:[]});
    else if(el.matches('.todo-item[data-id]')){
     const section=sections.get(el.dataset.dateKey);
     if(el!==row)mergeRows.push({el,top:r.top-top,bottom:r.bottom-top,left:r.left,right:r.right});
     if(section&&el!==row&&el.dataset.statusGroup===state.status)section.rows.push({el,top:r.top-top,bottom:r.bottom-top});
    }
   }
   state.sections=[...sections.entries()].reverse();state.mergeRows=mergeRows;
  };
  const setHint=message=>{if(hint.textContent!==message)hint.textContent=message;};
  const updateDrop=()=>{
   const {x,y,row,sections}=state;
   const rect=container.getBoundingClientRect();
   const top=Math.max(0,header?.getBoundingClientRect().bottom||0);
   const bottom=Math.min(innerHeight,nav?.getBoundingClientRect().top||innerHeight);
   const chip=today?.getBoundingClientRect();
   const onToday=!!chip&&x>=chip.left&&x<=chip.right&&y>=chip.top&&y<=chip.bottom;
   today?.classList.toggle('active',onToday);
   line.hidden=true;
   state.drop=null;
   if(onToday){setTarget(null);state.drop={dateKey:container.dataset.todayDate,todayShortcut:true};setHint('松手移到今天顶部');return 0;}
   if(x<rect.left||x>rect.right){setTarget(null);setHint(instruction);return 0;}
   const edge=58;
   const velocity=todoEdgeScrollVelocity(y,top,bottom,edge,1.12)*16;
   if(y<top||y>=bottom||y<rect.top||y>rect.bottom){setTarget(null);setHint(instruction);return velocity;}
   // Use cached full-card geometry, not DOM hit-testing of the proxy or a narrow header.
   // Both active/completed and expanded checklist cards can be merge destinations.
   const localY=y-rect.top;
   const hit=findTodoMergeTarget(state.mergeRows,localY,x);
   if(hit&&hit.el.isConnected&&container.contains(hit.el)){setTarget(hit.el);return velocity;}
   setTarget(null);
   const entry=sections.find(([,section])=>localY>=section.top);
   if(!entry){setHint(instruction);return velocity;}
   const [dateKey,section]=entry;
   const index=section.rows.findIndex(item=>localY<(item.top+item.bottom)/2);
   const next=section.rows[index],last=section.rows.at(-1);
   const anchor=next?{beforeId:Number(next.el.dataset.id)}:last?{afterId:Number(last.el.dataset.id)}:{};
   const divider=localY<=section.bottom;
   const marker=divider?(section.rows[0]?.top??section.bottom):next?next.top:last?.bottom??section.bottom;
   state.drop={dateKey,...(divider?{}:anchor)};
   const label=section.el.querySelector('.date-divider__text')?.textContent;
   setHint(dateKey===state.date?'松手调整顺序':`松手移到${label||dateKey}`);
   const markerY=marker+rect.top;
   if(markerY>=top&&markerY<bottom){
    line.style.left=rect.left+16+'px';line.style.width=Math.max(0,rect.width-32)+'px';line.style.top=markerY+'px';line.hidden=false;
   }
   return velocity;
  };
  const tick=()=>{
   frame=0;
   if(!state?.dragging)return;
   const velocity=updateDrop();
   const scrollY=root.scrollY;
   if(velocity)root.scrollBy({top:velocity,behavior:'instant'});
   if(root.scrollY!==scrollY)frame=requestAnimationFrame(tick);
  };
  const move=(x,y,prevent)=>{
   if(!state)return;state.x=x;state.y=y;
   if(!state.ready){if(Math.hypot(x-state.startX,y-state.startY)>9){cancelHold();state=null;}return;}
   if(!state.dragging&&Math.hypot(x-state.startX,y-state.startY)>8)startDrag();
   if(!state?.dragging)return;
   prevent();clone.style.top=(y-state.offsetY)+'px';clone.style.transform=reduced()?'none':'scale(1.018)';
   if(!frame)frame=requestAnimationFrame(tick);
  };
  const onTouchStart=e=>{cancelLanding();if(e.touches?.length!==1){finish(true);return;}const row=eligible(e);if(row)prep(row,e.touches[0].clientX,e.touches[0].clientY,'touch');};
  const onTouchMove=e=>{if(!state||state.id!=='touch')return;if(e.touches?.length!==1){finish(true);return;}move(e.touches[0].clientX,e.touches[0].clientY,()=>e.preventDefault());};
  const release=(x,y)=>{if(!state)return;if(state.dragging){state.x=x;state.y=y;updateDrop();}finish();};
  const onTouchEnd=e=>{if(state?.id==='touch')release(e.changedTouches[0]?.clientX??state.x,e.changedTouches[0]?.clientY??state.y);},onCancel=()=>finish(true);
  const onMouseDown=e=>{if(e.button!==0||e.pointerType==='touch')return;cancelLanding();const row=eligible(e);if(row)prep(row,e.clientX,e.clientY,e.pointerId);};
  const onMouseMove=e=>{if(state&&state.id===e.pointerId)move(e.clientX,e.clientY,()=>e.preventDefault());};
  const onMouseUp=e=>{if(state&&state.id===e.pointerId)release(e.clientX,e.clientY);};
  const clickGuard=e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}};
  const contextGuard=e=>{if(state?.ready){e.preventDefault();}};
  container.addEventListener('touchstart',onTouchStart,{passive:true,capture:true});
  addEventListener('touchmove',onTouchMove,{passive:false,capture:true});addEventListener('touchend',onTouchEnd,true);addEventListener('touchcancel',onCancel,true);
  container.addEventListener('pointerdown',onMouseDown,true);addEventListener('pointermove',onMouseMove,true);addEventListener('pointerup',onMouseUp,true);addEventListener('pointercancel',onCancel,true);addEventListener('blur',onCancel);
  container.addEventListener('click',clickGuard,true);container.addEventListener('contextmenu',contextGuard,true);
  reorderBinding=()=>{finish(true,true);cancelLanding();container.removeEventListener('touchstart',onTouchStart,true);removeEventListener('touchmove',onTouchMove,true);removeEventListener('touchend',onTouchEnd,true);removeEventListener('touchcancel',onCancel,true);container.removeEventListener('pointerdown',onMouseDown,true);removeEventListener('pointermove',onMouseMove,true);removeEventListener('pointerup',onMouseUp,true);removeEventListener('pointercancel',onCancel,true);removeEventListener('blur',onCancel);container.removeEventListener('click',clickGuard,true);container.removeEventListener('contextmenu',contextGuard,true);};
  return reorderBinding;
 }

 let chipReorderBinding=null;
 function enableChipReorder(container){
  if(chipReorderBinding){chipReorderBinding();chipReorderBinding=null;}if(!container||reduced())return function(){};let timer=0,state=null,clone=null,suppress=0;
  const cancelTimer=()=>{if(timer){clearTimeout(timer);timer=0;}};
  const down=e=>{if(e.button!=null&&e.button!==0)return;const chip=e.target.closest?.('.category-bar__item[data-category]');if(!chip||chip.dataset.category==='全部')return;state={chip,id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,ready:false,dragging:false,offsetX:0};timer=setTimeout(()=>{timer=0;if(!state||state.chip!==chip)return;state.ready=true;chip.classList.add('nexa-chip-longpress');try{root.AndroidBridge?.performHaptic?.('tick');}catch(err){}},320);};
  const start=()=>{if(!state||state.dragging)return;const r=state.chip.getBoundingClientRect();state.dragging=true;state.offsetX=state.x-r.left;state.chip.classList.remove('nexa-chip-longpress');state.chip.classList.add('nexa-chip-reorder-source');container.classList.add('nexa-chip-reorder-active');clone=state.chip.cloneNode(true);clone.classList.add('nexa-chip-reorder-clone');clone.style.left=r.left+'px';clone.style.top=r.top+'px';clone.style.width=r.width+'px';clone.style.height=r.height+'px';document.body.append(clone);};
  const move=e=>{if(!state||e.pointerId!==state.id)return;state.x=e.clientX;const dx=e.clientX-state.x0,dy=e.clientY-state.y0;if(!state.ready){if(Math.hypot(dx,dy)>9){cancelTimer();state=null;}return;}if(!state.dragging&&Math.abs(dx)>7&&Math.abs(dx)>Math.abs(dy))start();if(!state||!state.dragging)return;e.preventDefault();clone.style.left=(e.clientX-state.offsetX)+'px';clone.style.transform='scale(1.04) rotate('+clamp(dx/110,-1.6,1.6)+'deg)';const items=[...container.querySelectorAll('.category-bar__item[data-category]')].filter(c=>c!==state.chip&&c.dataset.category!=='全部');const rects=new Map(items.map(c=>[c,c.getBoundingClientRect()]));let before=null;for(const c of items){const r=c.getBoundingClientRect();if(e.clientX<r.left+r.width/2){before=c;break;}}if(before)container.insertBefore(state.chip,before);else items.at(-1)?.after(state.chip);items.forEach(c=>{const a=rects.get(c),b=c.getBoundingClientRect(),delta=a.left-b.left;if(Math.abs(delta)>.5&&typeof c.animate==='function')c.animate([{transform:`translateX(${delta}px) scale(.96)`},{transform:'translateX(0) scale(1)'}],{duration:300,easing:ease.spring});});};
  const up=e=>{if(!state||e.pointerId!==state.id)return;cancelTimer();const s=state;state=null;s.chip.classList.remove('nexa-chip-longpress');if(!s.dragging)return;const target=s.chip.getBoundingClientRect();const done=()=>{clone?.remove();clone=null;s.chip.classList.remove('nexa-chip-reorder-source');container.classList.remove('nexa-chip-reorder-active');const order=[...container.querySelectorAll('.category-bar__item[data-category]')].map(c=>c.dataset.category);document.dispatchEvent(new CustomEvent('nexa:category-reorder',{detail:{order}}));};if(clone&&typeof clone.animate==='function'){const r=clone.getBoundingClientRect();clone.animate([{transform:clone.style.transform||'none'},{transform:`translate3d(${target.left-r.left}px,${target.top-r.top}px,0) scale(1)`}],{duration:290,easing:ease.spring,fill:'forwards'}).finished.catch(()=>{}).then(done);}else done();suppress=Date.now()+450;};
  const guard=e=>{if(Date.now()<suppress){e.preventDefault();e.stopImmediatePropagation();}};
  container.addEventListener('pointerdown',down,true);addEventListener('pointermove',move,{capture:true,passive:false});addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);container.addEventListener('click',guard,true);
  chipReorderBinding=()=>{cancelTimer();container.removeEventListener('pointerdown',down,true);removeEventListener('pointermove',move,true);removeEventListener('pointerup',up,true);removeEventListener('pointercancel',up,true);container.removeEventListener('click',guard,true);clone?.remove();};return chipReorderBinding;
 }

 function installNotePeek(){if(!hasDOM()||document.__nexaNotePeekInstalled)return;document.__nexaNotePeekInstalled=true;const list=document.getElementById('noteList');if(!list)return;let timer=0,row=null,x=0,y=0,peekId=0,suppress=0;const clear=()=>{if(timer)clearTimeout(timer);timer=0;row=null;peekId=0;};list.addEventListener('touchstart',e=>{if(!e.touches.length||e.target.closest('.note-swipe-actions,.note-recent-card__path,button'))return;const r=e.target.closest('.note-swipe-row[data-note-swipe-id]');if(!r)return;row=r;peekId=0;x=e.touches[0].clientX;y=e.touches[0].clientY;timer=setTimeout(()=>{timer=0;if(!row)return;peekId=Number(row.dataset.noteSwipeId);suppress=Date.now()+650;showPeek(row,'note',peekId);},390);},{passive:true,capture:true});list.addEventListener('touchmove',e=>{if(!row||!e.touches.length)return;const dx=e.touches[0].clientX-x,dy=e.touches[0].clientY-y;if(peekId&&dy<-54&&Math.abs(dy)>Math.abs(dx)){document.dispatchEvent(new CustomEvent('nexa:peek-action',{detail:{kind:'note',id:peekId,action:'open'}}));closePeek();clear();suppress=Date.now()+650;return;}if(!peekId&&Math.hypot(dx,dy)>10)clear();},{passive:true,capture:true});list.addEventListener('touchend',()=>{if(timer)clear();else{row=null;peekId=0;}},{passive:true,capture:true});list.addEventListener('touchcancel',clear,{passive:true,capture:true});list.addEventListener('click',e=>{if(Date.now()<suppress){e.preventDefault();e.stopImmediatePropagation();}},true);}

 const searchTiming=Object.freeze({sink:250,grow:210,overlap:210,close:420});
 function pdvSearchGeometry(progress,width){
  const spring=(t,omega)=>{
   t=clamp(t,0,1);if(t===0||t===1)return t;
   const zeta=.94,d=Math.sqrt(1-zeta*zeta),wd=omega*d;
   const response=x=>1-Math.exp(-zeta*omega*x)*(Math.cos(wd*x)+zeta/d*Math.sin(wd*x));
   return clamp(response(t)/response(1),0,1);
  };
  const elapsed=clamp(progress,0,1)*searchTiming.sink;
  const sink=spring(elapsed/250,6.8),grow=spring((elapsed-40)/210,7);
  const field=Math.min(width,42+(width-42)*grow);
  const input=spring((grow-.28)/.64,5.5),close=spring((grow-.57)/.43,5.5);
  return {height:54*sink,y:-42*(1-sink)+grow,width:field,x:Math.max(0,width-field),
   opacity:spring((grow-.015)/.68,5.8),input,close,inputOffset:9*(1-input),closeOffset:7*(1-close)};
 }
 // Align the closed button center to the actual toolbar center, independent of padding.
 function searchIconY(toolbarCenter,wrapTop,buttonHeight,sink){
  const closed=toolbarCenter-wrapTop-buttonHeight/2;
  const opened=(44-buttonHeight)/2;
  return closed+(opened-closed)*clamp(sink,0,1);
 }
 let stickySearch=null;
 function installStickySearch(){
  const header=document.querySelector('.sticky-header'),wrap=header?.querySelector('.search-wrap');
  const button=document.getElementById('nexa-search-morph'),input=document.getElementById('search-input');
  const field=wrap?.querySelector('.nexa-search-field');
  if(!button||!input||!field)return;
  header.classList.add('nexa-pdv-search');
  const searchIcon=document.getElementById('search-icon');
  if(searchIcon)searchIcon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 5.1 5.1"/></svg>';
  // A dismissed keyboard can leave the input focused. Watch actual gestures.
  let historyTouch=null;
  const history=document.getElementById('searchHistory');
  const closeHistory=()=>{
   if(history?.classList.contains('active'))root.hideSearchHistory?.();
  };
  document.addEventListener('touchstart',event=>{
   historyTouch=history?.classList.contains('active')&&event.touches.length===1?
    {x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
  },{capture:true,passive:true});
  document.addEventListener('touchmove',event=>{
   if(!historyTouch||event.touches.length!==1)return;
   const dx=event.touches[0].clientX-historyTouch.x,dy=event.touches[0].clientY-historyTouch.y;
   if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){historyTouch=null;closeHistory();}
  },{capture:true,passive:true});
  for(const name of ['touchend','touchcancel'])document.addEventListener(name,()=>{historyTouch=null;},{capture:true,passive:true});
  document.addEventListener('wheel',closeHistory,{capture:true,passive:true});
  document.addEventListener('scroll',closeHistory,{capture:true,passive:true});
  searchIcon?.addEventListener('click',event=>{
   if(typeof currentMode!=='undefined'&&currentMode!=='notes'&&input.value.trim()){
    event.preventDefault();event.stopImmediatePropagation();
    input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
   }
  },true);

  let progress=0,target=0,frame=0,geometry={width:42,drop:0,closedY:-42};
  const toolbar=header.querySelector('.header__top');
  const measure=()=>{
   const top=toolbar.getBoundingClientRect(),rect=wrap.getBoundingClientRect();
   if(top.height&&wrap.clientWidth){const center=top.top+top.height/2;geometry={width:wrap.clientWidth,drop:rect.top+23-center,closedY:center-rect.top-22};}
  };
  const paint=()=>{
   const g=pdvSearchGeometry(progress,geometry.width),sink=g.height/54;
   const iconY=geometry.drop*sink;
   const fieldY=geometry.closedY*(1-sink)+sink;
   for(const [key,value] of Object.entries({h:g.height+'px',y:fieldY+'px',w:g.width+'px',x:g.x+'px',
    icon:iconY+'px',o:g.opacity,i:g.input,c:g.close,ix:g.inputOffset+'px',cx:g.closeOffset+'px'})){
    header.style.setProperty('--pdv-'+key,value);
   }
  };
  const set=(open,instant=false,focus=false)=>{
   measure();target=Number(open);cancelAnimationFrame(frame);
   const from=progress;
   wrap.classList.toggle('pdv-engaged',!!(open||from));
   wrap.classList.remove('pdv-ready');header.classList.remove('pdv-search-ready');
   button.setAttribute('aria-expanded',String(open));
   button.setAttribute('aria-label',open?'收起搜索':'展开搜索');
   field.inert=true;
   if(!open){input.blur();root.hideSearchHistory?.();root.closeNoteSearchModeDrawer?.();}
   const finish=()=>{
    progress=target;frame=0;paint();
    wrap.classList.toggle('pdv-engaged',open);wrap.classList.toggle('pdv-ready',open);header.classList.toggle('pdv-search-ready',open);
    field.inert=!open;
    if(open&&focus)input.focus({preventScroll:true});
   };
   const duration=(open?searchTiming.sink:searchTiming.close)*Math.abs(target-from);
   if(instant||reduced()||duration<1){finish();return;}
   let started=null;
   const tick=now=>{
    started??=now;
    const p=clamp((now-started)/duration,0,1);
    progress=from+(target-from)*p;paint();
    if(p<1)frame=requestAnimationFrame(tick);else finish();
   };
   frame=requestAnimationFrame(tick);
  };
  button.addEventListener('click',event=>{
   event.stopPropagation();
   if(!target||progress<1)set(!target,false,!target);
   else if(searchIcon)searchIcon.click();
  });
  input.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!event.isComposing&&target){event.preventDefault();set(false);}
  });
  const refresh=()=>{measure();paint();};
  if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(refresh);ro.observe(toolbar);}
  const routeObserver=new MutationObserver(refresh);routeObserver.observe(document.body,{attributes:true,attributeFilter:['data-nexa-page']});
  addEventListener('resize',refresh,{passive:true});
  stickySearch={set,paint:refresh,close(){if(!target)return false;set(false);return true;}};
  set(!!input.value,true);
 }

 const lowerThirdProgress=(rowTop,top,bottom)=>clamp((bottom-rowTop)/Math.max(1,(bottom-top)/3),0,1);
 function installLowerThirdReveal(){
  if(typeof IntersectionObserver!=='function')return;
  const surfaces=[document.getElementById('todo-list'),document.getElementById('noteList'),document.getElementById('nexaSpace')].filter(Boolean);
  const selector='.todo-item[data-id], [data-note-open-id], [data-note-id].note-doc-card, [data-nexa-result], [data-library-reveal]';
  const near=new Set(),observed=new Map();let frame=0;
  const bind=el=>{
   el=el.closest('.note-swipe-row')||el;
   const item=el.closest('.todo-item');
   const noteId=el.dataset.noteOpenId||el.dataset.noteId;
   const key=el.dataset.libraryReveal||el.dataset.nexaResult||(noteId&&'note:'+noteId)||
    (el.dataset.subId?'sub:'+item?.dataset.id+':'+el.dataset.subId:'todo:'+el.dataset.id);
   if(observed.has(el))return;
   observed.set(el,{key,paint:el,offset:0});
   observer.observe(el);
  };
  const clear=(el,done=false)=>{
   const state=observed.get(el);if(!state)return;
   state.paint?.classList.remove('nexa-reveal-active');state.paint?.style.removeProperty('opacity');state.paint?.style.removeProperty('translate');state.offset=0;
   if(done)state.done=true;
  };
  const update=()=>{
   frame=0;
   const page=document.body.dataset.nexaPage;
   const view=root.visualViewport;
   const screenTop=view?.offsetTop||0;
   const nav=document.getElementById('nexaNav')?.getBoundingClientRect();
   const header=document.querySelector(page==='space'?'.nexa-space-page-head':'.sticky-header')?.getBoundingClientRect();
   const top=Math.max(screenTop,header?.bottom||0);
   const bottom=Math.min(screenTop+(view?.height||innerHeight),nav?.height?nav.top:Infinity);
   if(!['todo','notes','space'].includes(page)||bottom<=top)return;
   for(const el of near){
    const state=observed.get(el);if(!state?.paint)continue;
    const box=el.getBoundingClientRect();
    if(!box.height||box.bottom<=top)continue;
    if(el.closest('[data-nexa-delete-reflow=true]'))continue;
    if(el.closest('.nexa-reorder-active,.nexa-list-reflowing,.nexa-drop-landing')){clear(el);continue;}
    if(state.done||reduced()||el.contains(document.activeElement)||el.closest('.nexa-departing,.swipe-open,.checklist-animating')){clear(el,true);continue;}
    const note=el.closest('#noteContainer');
    const scroller=note&&/auto|scroll/.test(getComputedStyle(note).overflowY)&&note.scrollHeight>note.clientHeight+2?note:document.scrollingElement;
    const limit=scroller.scrollHeight-scroller.clientHeight;
    const atEnd=limit>2&&scroller.scrollTop>=limit-2;
    let p=atEnd&&box.top<bottom?1:lowerThirdProgress(box.top-(state.paint===el?state.offset:0),top,bottom);
    if(limit<=2&&p>0&&p<1){
     const now=performance.now();state.shortStart??=now;
     p=Math.max(p,clamp((now-state.shortStart)/300,0,1));
     if(p<1)schedule();
    }
    if(p>=1){clear(el,true);continue;}
    state.offset=36*(1-p);
    state.paint.classList.add('nexa-reveal-active');
    state.paint.style.opacity=String(p);
    state.paint.style.translate=`0 ${state.offset}px`;
   }
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(entry.isIntersecting)near.add(entry.target);else{near.delete(entry.target);if(entry.target.closest('[data-nexa-delete-reflow=true]'))continue;clear(entry.target);const state=observed.get(entry.target);if(state){state.done=false;state.shortStart=undefined;}}}
   schedule();
  },{rootMargin:'0px 0px 96px 0px'});
  const scan=()=>{
   for(const [el] of observed)if(!el.isConnected){observer.unobserve(el);near.delete(el);observed.delete(el);}
   for(const surface of surfaces)surface.querySelectorAll(selector).forEach(bind);
   schedule();
  };
  const changes=new MutationObserver(records=>{
   // Ignore text-only mutations. Reuse existing intersection bindings and release only detached rows.
   if(records.some(r=>Array.from(r.removedNodes||[]).some(n=>n.nodeType===1))){
    for(const [el] of observed)if(!el.isConnected){observer.unobserve(el);near.delete(el);observed.delete(el);}
   }
   visitAddedElements(records,selector,bind);schedule();
  });
  surfaces.forEach(el=>changes.observe(el,{childList:true,subtree:true}));
  const routeObserver=new MutationObserver(schedule);routeObserver.observe(document.body,{attributes:true,attributeFilter:['data-nexa-page']});
  document.addEventListener('scroll',schedule,{passive:true,capture:true});
  document.addEventListener('focusin',schedule);
  document.addEventListener('nexa:todo-drag-start',()=>{for(const [el] of observed)if(el.closest('#todo-list'))clear(el);});
  document.addEventListener('nexa:todo-drag-end',schedule);
  document.addEventListener('nexa:todo-delete-reflow',e=>{for(const el of near)if(e.target.contains(el)&&observed.get(el)?.done)clear(el,true);});
  document.addEventListener('nexa:todo-delete-reflow-end',schedule);
  addEventListener('resize',schedule,{passive:true});
  root.visualViewport?.addEventListener('resize',schedule,{passive:true});
  root.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  scan();
 }


 let noteMorphCleanup=null,noteReturn=null,noteReturning=false;
 function cancelNoteMorph(){noteMorphCleanup?.();}
 function returnNoteMorph(id,closeFn){
  if(noteReturning)return true;
  if(!noteReturn||noteReturn.id!==id||!noteReturn.source.isConnected||reduced())return false;
  noteMorph(noteReturn.source,closeFn,true,noteReturn);
  return true;
 }
 function noteMorph(source,action,reverse=false,saved=null){
  cancelNoteMorph();
  if(!reverse)noteReturn=null;
  const openFn=action;
  if(!source||reduced()||!hasDOM()){openFn();return;}
  const editor=document.getElementById('noteEditor');
  const src=source.querySelector('.note-node-title,[data-note-flight-title]')||source.querySelector('button[data-nx-open]>span,button[data-nx-favorite-open]>span');
  const dst=document.getElementById('noteEditorTitle');
  let card=reverse?saved.card:source.getBoundingClientRect();
  if(!src?.textContent.trim()||!dst||!editor||!card.height){openFn();return;}
  const measure=el=>{
   const box=el.getBoundingClientRect(),css=getComputedStyle(el);
   const size=parseFloat(css.fontSize)||16;
   const height=parseFloat(css.lineHeight)||size*1.2;
   const left=parseFloat(css.paddingLeft)||0;
   return {x:box.left+left,y:box.top+(el===dst?box.height:height)/2,size,width:Math.max(1,box.width-left),family:css.fontFamily,weight:css.fontWeight,color:css.color};
  };
  let origin=reverse?saved.origin:measure(src);
  const radius=parseFloat(getComputedStyle(source).borderTopLeftRadius)||14;
  const ghost=document.createElement('div');ghost.className='nexa-note-flight-title';ghost.setAttribute('aria-hidden','true');
  ghost.textContent=(reverse?dst.value:src.textContent).trim();
  Object.assign(ghost.style,{fontFamily:origin.family,fontWeight:origin.weight,color:origin.color});
  const oldSource=source.style.visibility,oldSourceTitle=src.style.visibility,oldTarget=dst.style.visibility;
  const pageScroll=reverse?saved.pageScroll:{x:root.scrollX||0,y:root.scrollY||0};
  const listScroll=reverse?saved.listScroll:document.getElementById('noteContainer')?.scrollTop||0;
  if(!reverse){openFn();noteReturn={id:typeof currentNoteId!=='undefined'?currentNoteId:null,source,card,origin,pageScroll,listScroll};}
  if(editor.getBoundingClientRect().height===0){if(reverse)action();return;}
  noteReturning=reverse;
  const html=document.documentElement,body=document.body;
  const chromeReturn=reverse&&body.dataset.nexaPage==='notes';
  const shield=reverse?document.createElement('div'):null;
  if(reverse){
   // Do not hide the destination card: its actual paper and preview must already exist.
   if(chromeReturn){
    html.classList.add('nexa-note-returning');body.classList.add('nexa-note-returning');
    body.style.setProperty('--nexa-note-return-chrome','0');
    const list=document.getElementById('noteContainer');
    if(list)list.scrollTop=listScroll;
    root.scrollTo({left:pageScroll?.x||0,top:pageScroll?.y||0,behavior:'instant'});
    const live=source.getBoundingClientRect();
    if(live.height&&live.width){card=live;origin=measure(src);}
   }
   src.style.visibility='hidden';
   shield.className='nexa-note-return-shield';shield.setAttribute('aria-hidden','true');body.append(shield);
  }else source.style.visibility='hidden';
  dst.style.visibility='hidden';
  editor.classList.add('nexa-note-flight-editor');body.append(ghost);
  let frame=0;
  const finish=()=>{
   cancelAnimationFrame(frame);ghost.remove();
   source.style.visibility=oldSource;src.style.visibility=oldSourceTitle;dst.style.visibility=oldTarget;
   shield?.remove();
   html.classList.remove('nexa-note-returning');body.classList.remove('nexa-note-returning');body.style.removeProperty('--nexa-note-return-chrome');
   editor.style.removeProperty('opacity');editor.style.removeProperty('clip-path');editor.style.removeProperty('--nexa-note-flight-content');
   editor.classList.remove('nexa-note-flight-editor');noteMorphCleanup=null;noteReturning=false;
  };
  noteMorphCleanup=finish;
  const start=performance.now();
  const mix=(a,b,p)=>a+(b-a)*p;
  const easeOut=p=>(1-(1+6.4*p)*Math.exp(-6.4*p))/(1-7.4*Math.exp(-6.4));
  const draw=now=>{
   const bounds=editor.getBoundingClientRect();
   if(!bounds.height){finish();return;}
   const progress=clamp((now-start)/(reverse?357.5:385),0,1);
   const t=reverse?1-easeOut(progress):easeOut(progress);
   const content=reverse?1-progress:progress;
   const anchor=measure(dst);
   const inset=[card.top-bounds.top,bounds.right-card.right,bounds.bottom-card.bottom,card.left-bounds.left]
    .map(edge=>`${mix(edge,0,t)}px`).join(' ');
   editor.style.clipPath=`inset(${inset} round ${radius*(1-t)}px)`;
   editor.style.setProperty('--nexa-note-flight-content',String(clamp((content-.34)/.56,0,1)));
   if(reverse){
    // Crossfade the shrinking editor onto the live card, not onto an empty hole.
    editor.style.opacity=String(clamp(t/.38,0,1));
    if(chromeReturn)body.style.setProperty('--nexa-note-return-chrome',String(clamp((progress-.18)/.55,0,1)));
   }
   Object.assign(ghost.style,{
    transform:`translate3d(${mix(origin.x,anchor.x,t)}px,${mix(origin.y,anchor.y,t)}px,0) translateY(-50%)`,
    fontSize:`${mix(origin.size,anchor.size,t)}px`,width:`${mix(origin.width,anchor.width,t)}px`
   });
   if(progress===1){finish();if(reverse)action();return;}
   frame=requestAnimationFrame(draw);
  };
  draw(start);
 }



 function install(){if(!hasDOM()||document.__nexaMotionInstalled)return;document.__nexaMotionInstalled=true;installPressPhysics();installStateWriting();installSheets();installCollapsingSpaceHeader();installStickySearch();installLowerThirdReveal();installNotePeek();const todo=document.getElementById('todo-list');if(todo){enhanceListStack(todo);enableTodoReorder(todo);}const chips=document.getElementById('categoryScroll');if(chips)enableChipReorder(chips);const nav=document.getElementById('nexaNav');if(nav){const active=nav.querySelector('[aria-current="page"]');if(active)navIndicator(nav,active);}if(document.body.dataset.nexaPage==='home'){enterHome();mountOdometers(document.getElementById('nexaHome'));drawRings(document.getElementById('nexaHome'));}}
 if(hasDOM()){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else setTimeout(install,0);}
 return {ease,reduced,captureFlow,todoLandingDuration,todoLandingPlan,todoMergeBounds,todoMergeLandingFrames,todoMergeNearViewport,todoMergeMaterialFrames,todoLiquidMergeFrames,todoLiquidCascade,todoLiquidGrowth,todoLiquidLayoutFrames,todoLiquidSpaceStart,todoMergeOutlineFrames,animateTodoCompletion,completionFlightDuration,findTodoMergeTarget,curveAway,curveReturn,favoriteCurve,softSettle,enhanceStack,enhanceListStack,animateReflow,mountOdometer,mountOdometers,enterHome,drawRings,navIndicator,createTodoTabJelly,routeAxis,markRouteMotion,scanSheets,presentSheet,showPeek,closePeek,todoEdgeScrollVelocity,anchorTodoOrder,mergeTodoPairData,restoreTodoPairData,enableTodoReorder,cancelTodoDrag:()=>{const child=root.NexaChecklistSplit?.cancel?.()||false;const whole=cancelTodoDrag();return child||whole;},enableChipReorder,noteMorph,cancelNoteMorph,returnNoteMorph,forgetNoteMorph:()=>{noteReturn=null;cancelNoteMorph();},lowerThirdProgress,pdvSearchGeometry,searchIconY,searchTiming,refreshStickySearch:()=>stickySearch?.paint(),setStickySearch:(open,instant)=>stickySearch?.set(open,instant),closeStickySearch:()=>stickySearch?.close()||false,install};
});
