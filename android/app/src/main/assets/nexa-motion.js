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
  flowRows(container).forEach(el=>{const k=motionKey(el),old=k&&before.get(k);if(!old||!el.getBoundingClientRect)return;const now=el.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;if(Math.abs(dx)<.5&&Math.abs(dy)<.5)return;
   if(typeof el.animate==='function')el.animate([{transform:`translate3d(${dx}px,${dy}px,0)`,offset:0},{transform:'translate3d(0,0,0)',offset:1}],{duration:430,easing:ease.spring});
   else{el.style.transition='none';el.style.transform=`translate3d(${dx}px,${dy}px,0)`;raf2(()=>{el.style.transition=`transform 420ms ${ease.spring}`;el.style.transform='';});}
  });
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
  const complete=()=>{if(finished)return;finished=true;element?.classList?.remove('nexa-departing');if(typeof done==='function')done();if(before&&container)raf2(()=>animateReflow(before,container));};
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
   rows.forEach(resetCard);rows=[...container.querySelectorAll(selector)];groups=[];activeGroup=null;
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
  };
  const suspended=()=>container.classList.contains('nexa-list-reflowing')||!!container.querySelector('.checklist-expanded,.checklist-animating,.swipe-open,.nexa-reorder-source,.nexa-departing,.todo-item__text.editing,.nexa-swipe-active');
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
 const rootRoutes=['home','todo','notes','timeline','space','daily'];
 const ROUTE_EFFECT_KEY='nexa_route_effect_v1';
 const routeEffects=[
  {id:'push',label:'推拉',description:'整页保持不透明，继承速度的物理滑动'},
  {id:'depth',label:'景深',description:'旧页退入景深，新页从前景接管'},
  {id:'cards',label:'卡片',description:'旧页像卡牌滑向底部，新页叠放上来'},
  {id:'flip',label:'中心翻页',description:'以页面中心纵轴翻转交接'}
 ];
 function normalizeRouteEffect(value){return routeEffects.some(item=>item.id===value)?value:'push';}
 function getRouteEffect(){
  let value='push';try{if(typeof localStorage!=='undefined')value=localStorage.getItem(ROUTE_EFFECT_KEY)||value;}catch(e){}
  value=normalizeRouteEffect(value);if(hasDOM())document.documentElement.dataset.nexaRouteEffect=value;return value;
 }
 function setRouteEffect(value){
  const next=normalizeRouteEffect(value);try{if(typeof localStorage!=='undefined')localStorage.setItem(ROUTE_EFFECT_KEY,next);}catch(e){}
  if(hasDOM()){document.documentElement.dataset.nexaRouteEffect=next;try{document.dispatchEvent(new CustomEvent('nexa:route-effect',{detail:{effect:next}}));}catch(e){}}
  return next;
 }
 function routeEffectOptions(){return routeEffects.map(item=>({...item}));}
 function routeAxis(from,to){const a=rootRoutes.indexOf(from),b=rootRoutes.indexOf(to);if(a>=0&&b>=0)return b>=a?'forward':'back';return 'forward';}
 function routeSurface(page){
  if(!hasDOM())return null;
  if(page==='home')return document.getElementById('nexaHome');
  if(page==='timeline')return document.getElementById('nexaTimeline');
  if(page==='space')return document.getElementById('nexaSpace');
  if(page==='daily')return document.getElementById('dailyDrawerOverlay');
  if(page==='todo'||page==='notes')return document.querySelector('.app');
  return null;
 }
 let routeTransitionToken=0,activeRouteTransition=null,routePushVelocityPxPerSec=0,routePushCarryOffsetPx=0;
 function clearRouteTransitionNames(){
  if(!hasDOM())return;
  const seen=new Set();rootRoutes.forEach(page=>{const el=routeSurface(page);if(!el||seen.has(el))return;seen.add(el);el.style.removeProperty('view-transition-name');});
  document.documentElement.classList.remove('nexa-route-vt');
  document.documentElement.removeAttribute('data-nexa-route-dir');
 }
 function syncGhostFormState(source,clone){
  if(!source||!clone)return;
  const a=[source].concat([...source.querySelectorAll?.('input,textarea,select,progress')||[]]);
  const b=[clone].concat([...clone.querySelectorAll?.('input,textarea,select,progress')||[]]);
  for(let i=0;i<Math.min(a.length,b.length);i++){
   const src=a[i],dst=b[i];
   if('value' in src)try{dst.value=src.value;}catch(e){}
   if('checked' in src)try{dst.checked=src.checked;}catch(e){}
   if('selectedIndex' in src)try{dst.selectedIndex=src.selectedIndex;}catch(e){}
  }
 }
 function makeRouteGhost(surface,page){
  if(!surface?.cloneNode)return null;
  const rect=surface.getBoundingClientRect?.();if(!rect||rect.width<2||rect.height<2)return null;
  const content=surface.cloneNode(true);syncGhostFormState(surface,content);
  // A short Space view (especially Library/Search) must not become a floating card
  // above the next page. Capture an opaque *viewport-sized page* instead of merely
  // copying #nexaSpace's content-sized bounding box. Keep the persistent bottom
  // navigation outside the snapshot so its accepted spring motion remains live.
  if((page==='space'||page==='timeline')&&typeof document.createElement==='function'){
   const ghost=document.createElement('div');
   ghost.className='nexa-route-ghost nexa-route-space-ghost';
   ghost.dataset.nexaRouteGhost=page;ghost.setAttribute('aria-hidden','true');
   const nav=document.getElementById('nexaNav');
   const navRect=nav?.getBoundingClientRect?.();
   const viewportHeight=Math.max(1,Number(root.innerHeight)||document.documentElement.clientHeight||rect.bottom);
   const visibleNavTop=navRect&&navRect.width>0&&navRect.height>0?navRect.top:viewportHeight;
   const viewHeight=Math.max(1,Math.min(viewportHeight,visibleNavTop));
   const style=ghost.style;
   style.position='fixed';style.left='0';style.top='0';
   style.width='100%';style.height=viewHeight+'px';style.margin='0';
   style.pointerEvents='none';style.zIndex='360';style.boxSizing='border-box';
   style.overflow='hidden';style.background=getComputedStyle(document.body).backgroundColor||'#F7F2E8';
   style.transformOrigin='50% 50%';style.willChange='transform,opacity';
   // Internal Space subpage entry animations must not compete with root handoff's
   // transform. The captured page keeps its visual contents but stops moving alone.
   content.classList.remove('nexa-space-motion');
   content.removeAttribute('data-space-motion');
   content.classList.add('nexa-route-space-content');
   content.style.setProperty('display','block','important');
   content.style.setProperty('visibility','visible','important');
   content.style.setProperty('animation','none','important');
   content.style.setProperty('transition','none','important');
   content.style.position='absolute';content.style.left=rect.left+'px';content.style.top=rect.top+'px';
   content.style.width=rect.width+'px';content.style.height=rect.height+'px';
   content.style.maxWidth='none';content.style.margin='0';
   content.style.transform='none';
   ghost.appendChild(content);
   return ghost;
  }
  const ghost=content;
  ghost.classList.add('nexa-route-ghost');ghost.dataset.nexaRouteGhost=page;ghost.setAttribute('aria-hidden','true');
  const style=ghost.style;
  style.setProperty('display','block','important');style.setProperty('visibility','visible','important');
  style.position='fixed';style.left=rect.left+'px';style.top=rect.top+'px';style.width=rect.width+'px';style.height=rect.height+'px';
  style.maxWidth='none';style.margin='0';style.pointerEvents='none';style.zIndex='360';style.boxSizing='border-box';style.overflow='visible';
  style.background=getComputedStyle(document.body).backgroundColor||'#F7F2E8';style.transformOrigin='50% 50%';style.willChange='transform,opacity';
  return ghost;
 }

 function routeEffectFrames(effect,direction,width,height){
  const x=Math.max(240,Math.min(430,width*.86)),shortX=Math.max(28,Math.min(64,width*.13)),drop=Math.max(54,Math.min(116,height*.12));
  if(effect==='depth')return {
   duration:500,
   old:[
    {offset:0,transform:'perspective(920px) translate3d(0,0,0) translateZ(0) scale(1)',opacity:1},
    {offset:.72,transform:`perspective(920px) translate3d(${-direction*shortX*.72}px,0,0) translateZ(-118px) scale(.944)`,opacity:.48,easing:'cubic-bezier(.18,.82,.20,1)'},
    {offset:1,transform:`perspective(920px) translate3d(${-direction*shortX}px,0,0) translateZ(-158px) scale(.925)`,opacity:.12}
   ],
   incoming:[
    {offset:0,transform:`perspective(920px) translate3d(${direction*shortX*.88}px,0,0) translateZ(-132px) scale(.93)`,opacity:.34},
    {offset:.72,transform:`perspective(920px) translate3d(${-direction*5}px,0,0) translateZ(8px) scale(1.006)`,opacity:1,easing:'cubic-bezier(.14,.94,.22,1)'},
    {offset:.87,transform:`perspective(920px) translate3d(${direction*1.8}px,0,0) translateZ(-2px) scale(.999)`,opacity:1},
    {offset:1,transform:'perspective(920px) translate3d(0,0,0) translateZ(0) scale(1)',opacity:1}
   ]
  };
  if(effect==='cards')return {
   duration:520,ghostUnder:true,
   old:[
    {offset:0,transform:'translate3d(0,0,0) rotate(0deg) scale(1)',opacity:1},
    {offset:.66,transform:`translate3d(${-direction*22}px,${drop*.78}px,0) rotate(${-direction*2.2}deg) scale(.955)`,opacity:.62,easing:'cubic-bezier(.22,.64,.18,1)'},
    {offset:1,transform:`translate3d(${-direction*38}px,${drop}px,0) rotate(${-direction*3.2}deg) scale(.925)`,opacity:.06}
   ],
   incoming:[
    {offset:0,transform:`translate3d(${direction*20}px,${-Math.min(30,drop*.28)}px,0) rotate(${direction*1.6}deg) scale(.955)`,opacity:.42},
    {offset:.70,transform:`translate3d(${-direction*3.5}px,4px,0) rotate(${-direction*.22}deg) scale(1.007)`,opacity:1,easing:'cubic-bezier(.14,.95,.22,1)'},
    {offset:.87,transform:`translate3d(${direction*1.4}px,-1px,0) rotate(${direction*.08}deg) scale(.999)`,opacity:1},
    {offset:1,transform:'translate3d(0,0,0) rotate(0deg) scale(1)',opacity:1}
   ]
  };
  if(effect==='flip')return {
   duration:510,
   old:[
    {offset:0,transform:'perspective(1050px) rotateY(0deg) scale(1)',opacity:1},
    {offset:.68,transform:`perspective(1050px) rotateY(${-direction*66}deg) scale(.975)`,opacity:.32,easing:'cubic-bezier(.24,.56,.18,1)'},
    {offset:1,transform:`perspective(1050px) rotateY(${-direction*86}deg) scale(.96)`,opacity:.02}
   ],
   incoming:[
    {offset:0,transform:`perspective(1050px) rotateY(${direction*72}deg) scale(.965)`,opacity:.12},
    {offset:.70,transform:`perspective(1050px) rotateY(${-direction*3.8}deg) scale(1.003)`,opacity:1,easing:'cubic-bezier(.16,.94,.24,1)'},
    {offset:.87,transform:`perspective(1050px) rotateY(${direction*1.2}deg) scale(.999)`,opacity:1},
    {offset:1,transform:'perspective(1050px) rotateY(0deg) scale(1)',opacity:1}
   ]
  };
  // Push uses the frame-driven physical engine below. This keyframe pair is only a
  // last-resort fallback for engines without requestAnimationFrame. Keep both surfaces fully
  // opaque and exactly one viewport apart; no cross-fade or scale is allowed in Push.
  return {
   duration:360,
   old:[
    {offset:0,transform:'translate3d(0,0,0)',opacity:1},
    {offset:1,transform:`translate3d(${-direction*width}px,0,0)`,opacity:1}
   ],
   incoming:[
    {offset:0,transform:`translate3d(${direction*width}px,0,0)`,opacity:1},
    {offset:1,transform:'translate3d(0,0,0)',opacity:1}
   ]
  };
 }
 function physicalPushHandoff(ghost,incoming,direction,width,token,finish,restore){
  if(typeof requestAnimationFrame!=='function')return false;
  const safeWidth=Math.max(1,Number(width)||Number(root.innerWidth)||360);
  const carry=Number.isFinite(routePushCarryOffsetPx)?routePushCarryOffsetPx:0;
  let position=carry+direction*safeWidth;
  let velocity=Number(routePushVelocityPxPerSec)||0;
  // Same root-tab physics as Lunaxy: near-critical spring with carried velocity. If there is
  // no meaningful carried velocity, give the page a restrained initial impulse toward target.
  if(Math.abs(velocity)<80)velocity=-direction*920;
  velocity=clamp(velocity,-6200,6200);
  let lastFrame=0,raf=0,closed=false,resolveFinished;
  const finished=new Promise(resolve=>{resolveFinished=resolve;});
  ghost.style.opacity='1';incoming.style.opacity='1';
  ghost.style.transformOrigin='50% 50%';incoming.style.transformOrigin='50% 50%';
  ghost.style.willChange='transform';incoming.style.willChange='transform';
  ghost.style.transform=`translate3d(${carry}px,0,0)`;
  incoming.style.transform=`translate3d(${position}px,0,0)`;
  const cleanup=(preserve)=>{
   if(closed)return;closed=true;if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);
   if(preserve){routePushCarryOffsetPx=position;routePushVelocityPxPerSec=velocity;}else{routePushCarryOffsetPx=0;routePushVelocityPxPerSec=0;}
   ghost.remove();incoming.style.position=restore.position;incoming.style.zIndex=restore.zIndex;incoming.style.willChange=restore.willChange;incoming.style.transformOrigin=restore.transformOrigin;incoming.style.backfaceVisibility=restore.backfaceVisibility;incoming.style.webkitBackfaceVisibility=restore.webkitBackfaceVisibility;incoming.style.transform=restore.transform;incoming.style.opacity=restore.opacity;
   document.documentElement.classList.remove('nexa-route-manual');if(activeRouteTransition===controller)activeRouteTransition=null;resolveFinished?.();
  };
  const tick=(now)=>{
   if(closed||token!==routeTransitionToken)return;
   if(!lastFrame)lastFrame=now-16;
   const dt=clamp((now-lastFrame)/1000,.006,.032);lastFrame=now;
   // Lunaxy root-tab constants: omega 12.6, damping ratio .96. They preserve real inertia
   // without decorative full-page bouncing. CSS pixels make the feel density-independent here.
   const omega=12.6,zeta=.96;
   const a=-omega*omega*position-2*zeta*omega*velocity;
   velocity=clamp(velocity+a*dt,-6200,6200);position+=velocity*dt;
   // The pair is a single physical strip: always exactly one viewport apart and fully opaque.
   incoming.style.transform=`translate3d(${position}px,0,0)`;
   ghost.style.transform=`translate3d(${position-direction*safeWidth}px,0,0)`;
   routePushVelocityPxPerSec=velocity;routePushCarryOffsetPx=position;
   if(Math.abs(position)<=.32&&Math.abs(velocity)<=9){
    incoming.style.transform='translate3d(0,0,0)';ghost.style.transform=`translate3d(${-direction*safeWidth}px,0,0)`;
    cleanup(false);finish();return;
   }
   raf=requestAnimationFrame(tick);
  };
  const controller={effect:'push',cancel:()=>cleanup(false),interrupt:()=>cleanup(true),skipTransition:()=>cleanup(false),finished};
  activeRouteTransition=controller;raf=requestAnimationFrame(tick);
  // Safety only; normal completion is governed by the spring thresholds above.
  setTimeout(()=>{if(!closed&&token===routeTransitionToken){incoming.style.transform='translate3d(0,0,0)';cleanup(false);finish();}},1400);
  return true;
 }
 function manualRouteHandoff(body,from,to,commit,direction,token,finish){
  const oldSurface=routeSurface(from);const ghost=makeRouteGhost(oldSurface,from);
  if(!ghost||typeof Element==='undefined'||typeof Element.prototype.animate!=='function')return false;
  const effect=getRouteEffect();commit();const incoming=routeSurface(to);
  if(!incoming?.animate){ghost.remove();finish();return true;}
  document.body.appendChild(ghost);document.documentElement.classList.add('nexa-route-manual');document.documentElement.dataset.nexaRouteEffect=effect;
  const width=Math.max(320,Number(root.innerWidth)||360),height=Math.max(520,Number(root.innerHeight)||760),spec=routeEffectFrames(effect,direction,width,height);
  const prev={position:incoming.style.position,zIndex:incoming.style.zIndex,willChange:incoming.style.willChange,transformOrigin:incoming.style.transformOrigin,backfaceVisibility:incoming.style.backfaceVisibility,webkitBackfaceVisibility:incoming.style.webkitBackfaceVisibility,transform:incoming.style.transform,opacity:incoming.style.opacity};
  incoming.style.willChange='transform,opacity';incoming.style.transformOrigin='50% 50%';incoming.style.backfaceVisibility='hidden';incoming.style.webkitBackfaceVisibility='hidden';
  if(effect==='push'){
   ghost.style.zIndex='360';
   if(physicalPushHandoff(ghost,incoming,direction,width,token,finish,prev))return true;
  }else{routePushVelocityPxPerSec=0;routePushCarryOffsetPx=0;}
  if(spec.ghostUnder){ghost.style.zIndex='358';incoming.style.position=incoming.style.position||'relative';incoming.style.zIndex='359';}
  else ghost.style.zIndex='360';
  const oldAnim=ghost.animate(spec.old,{duration:spec.duration,easing:'linear',fill:'both'});
  const newAnim=incoming.animate(spec.incoming,{duration:spec.duration,easing:'linear',fill:'both'});
  let closed=false;
  const cleanup=()=>{
   if(closed)return;closed=true;try{oldAnim.cancel();}catch(e){}try{newAnim.cancel();}catch(e){}
   ghost.remove();incoming.style.position=prev.position;incoming.style.zIndex=prev.zIndex;incoming.style.willChange=prev.willChange;incoming.style.transformOrigin=prev.transformOrigin;incoming.style.backfaceVisibility=prev.backfaceVisibility;incoming.style.webkitBackfaceVisibility=prev.webkitBackfaceVisibility;
   document.documentElement.classList.remove('nexa-route-manual');if(activeRouteTransition===controller)activeRouteTransition=null;
  };
  const controller={effect,cancel:cleanup,skipTransition:cleanup,finished:Promise.allSettled([oldAnim.finished,newAnim.finished])};activeRouteTransition=controller;
  controller.finished.then(()=>{if(token!==routeTransitionToken){cleanup();return;}cleanup();finish();});
  setTimeout(()=>{if(token===routeTransitionToken){cleanup();finish();}},spec.duration+170);
  return true;
 }
 function transitionRoute(body,from,to,commit){
  if(typeof commit!=='function')return null;
  if(!hasDOM()||!body){commit();return null;}
  if(activeRouteTransition){try{if(typeof activeRouteTransition.interrupt==='function')activeRouteTransition.interrupt();else{activeRouteTransition.cancel?.();activeRouteTransition.skipTransition?.();}}catch(e){}activeRouteTransition=null;}
  const direction=routeAxis(from,to)==='back'?-1:1;
  const oldSurface=routeSurface(from);
  const token=++routeTransitionToken;
  clearRouteTransitionNames();
  body.dataset.nexaMotionAxis=routeAxis(from,to);
  document.documentElement.setAttribute('data-nexa-route-dir',String(direction));
  body.__nexaRouteViewActive=true;
  const finish=()=>{
   if(token!==routeTransitionToken)return;
   activeRouteTransition=null;body.__nexaRouteViewActive=false;clearRouteTransitionNames();
  };
  if(reduced()||!oldSurface){commit();markRouteMotion(body,from,to);finish();return null;}
  // Primary path: a live incoming surface plus a short-lived visual clone of the outgoing
  // surface. This works in Android WebView even when View Transition snapshots are absent,
  // so both pages are visible during handoff instead of the content hard-switching under the nav.
  if(typeof Element!=='undefined'&&typeof Element.prototype.animate==='function'&&oldSurface.cloneNode){
   if(manualRouteHandoff(body,from,to,()=>{commit();markRouteMotion(body,from,to);},direction,token,finish))return activeRouteTransition;
  }
  // Last-resort path for very old engines: retain the previous View Transition implementation
  // when available, otherwise move only the incoming page rather than risking broken state.
  if(typeof document.startViewTransition!=='function'){
   commit();markRouteMotion(body,from,to);const incoming=routeSurface(to);
   if(incoming?.animate){const a=incoming.animate([{transform:`translate3d(${direction*34}px,0,0)`},{transform:'translate3d(0,0,0)'}],{duration:260,easing:ease.emphasized});a.finished.catch(()=>{}).then(finish);setTimeout(finish,330);}else finish();return null;
  }
  document.documentElement.classList.add('nexa-route-vt');oldSurface.style.viewTransitionName='nexa-route-page';
  let newSurface=null,vt;
  try{vt=document.startViewTransition(()=>{commit();newSurface=routeSurface(to);if(newSurface)newSurface.style.viewTransitionName='nexa-route-page';markRouteMotion(body,from,to);});}
  catch(e){clearRouteTransitionNames();body.__nexaRouteViewActive=false;commit();markRouteMotion(body,from,to);return null;}
  activeRouteTransition=vt;vt.finished.catch(()=>{}).then(finish);setTimeout(finish,620);return vt;
 }

 function markRouteMotion(body,from,to){
  if(!body)return;body.dataset.nexaMotionAxis=routeAxis(from,to);
  // Keep the legacy bounded-header hook for old WebViews, but View Transition already owns
  // full-page spatial movement and must not receive a second nested transform.
  body.__nexaHeaderMotion?.cancel();
  clearTimeout(body.__nexaRouteTimer);body.classList.add('nexa-route-animate');
  body.__nexaRouteTimer=setTimeout(()=>body.classList.remove('nexa-route-animate'),300);
  if(reduced())return;
  if(body.__nexaRouteViewActive)return;
  const header=to==='home'?document.querySelector('#nexaHome .nexa-page-head'):to==='timeline'?document.querySelector('#nexaTimeline .timeline-page-head'):to==='space'?document.querySelector('#nexaSpace .nexa-page-head'):to==='daily'?document.querySelector('#dailyDrawer .daily-drawer__header'):document.querySelector('.header__top');
  if(header?.animate)body.__nexaHeaderMotion=header.animate([{transform:'translateY(3px)'},{transform:'none'}],{duration:220,easing:ease.emphasized});
 }

 function installPressPhysics(){if(!hasDOM()||document.__nexaPressInstalled)return;document.__nexaPressInstalled=true;let pressed=null;
  const release=()=>{if(!pressed)return;pressed.classList.remove('nexa-pressing');pressed=null;};
  document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('button,.category-bar__item,[role="button"]');if(!b||b.disabled||b.classList.contains('nexa-no-press'))return;const r=b.getBoundingClientRect();const min=Math.min(r.width||60,r.height||44);b.style.setProperty('--nexa-press-scale',min<34?'.92':min<52?'.955':'.975');b.classList.add('nexa-pressing');pressed=b;},{capture:true,passive:true});
  document.addEventListener('pointerup',release,true);document.addEventListener('pointercancel',release,true);document.addEventListener('pointerleave',e=>{if(pressed&&e.target===pressed)release();},true);
 }

 function installStateWriting(){if(!hasDOM()||document.__nexaStateWritingInstalled)return;document.__nexaStateWritingInstalled=true;document.addEventListener('click',e=>{const c=e.target.closest?.('.checkbox,.daily-check,.todo-subcheck');if(!c||reduced())return;c.classList.remove('nexa-state-write');void c.offsetWidth;c.classList.add('nexa-state-write');setTimeout(()=>c.classList.remove('nexa-state-write'),390);},true);}
 function drawStateGlyph(control,delay=0){
  if(!control||reduced())return;const parent=control.closest?.('.todo-subitem');
  const paths=[...control.querySelectorAll('.nexa-state-glyph path')];
  paths.forEach(path=>{try{path.__nexaInk?.cancel();}catch(e){}path.__nexaInk=null;path.style.strokeDasharray='';path.style.strokeDashoffset='';path.style.opacity='';});
  const completed=control.classList.contains('checked')||control.classList.contains('in-progress')||(parent&&parent.classList.contains('done'));
  if(!completed)return;const path=control.classList.contains('in-progress')?control.querySelector('.nexa-state-glyph__dash'):control.querySelector('.nexa-state-glyph__check');if(!path||typeof path.animate!=='function')return;
  let len=19;try{len=Math.max(8,path.getTotalLength());}catch(e){}
  path.style.opacity='1';path.style.strokeDasharray=String(len);path.style.strokeDashoffset=String(len);
  const anim=path.animate([{strokeDashoffset:String(len),opacity:.45},{offset:.18,strokeDashoffset:String(len*.92),opacity:1},{strokeDashoffset:'0',opacity:1}],{duration:345,delay:Math.max(0,Number(delay)||0),easing:ease.emphasized,fill:'forwards'});path.__nexaInk=anim;
  anim.finished.catch(()=>{}).then(()=>{if(path.__nexaInk!==anim)return;path.__nexaInk=null;path.style.strokeDasharray='';path.style.strokeDashoffset='';path.style.opacity='';});
 }

 const spaceHeaderCompact=(compact,scroll)=>compact?scroll>28:scroll>=116;
 function installCollapsingSpaceHeader(){
  const space=document.getElementById('nexaSpace');if(!space)return;
  let frame=0;
  const update=()=>{
   frame=0;
   if(document.body.dataset.nexaPage!=='space')return;
   const head=space.querySelector('.nexa-space-page-head');if(!head)return;
   head.classList.toggle('is-compact',spaceHeaderCompact(head.classList.contains('is-compact'),root.scrollY));
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['data-nexa-page']});
  new MutationObserver(schedule).observe(space,{childList:true});schedule();
 }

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

  let progress=0,target=0,frame=0;
  const paint=()=>{
   const g=pdvSearchGeometry(progress,wrap.clientWidth);
   const top=header.querySelector('.header__top').getBoundingClientRect();
   const offset=wrap.getBoundingClientRect().top-(top.top+(top.height-42)/2)-42;
   for(const [key,value] of Object.entries({h:g.height+'px',y:g.y+'px',w:g.width+'px',x:g.x+'px',
    icon:(g.y-offset*(1-g.height/54))+'px',o:g.opacity,i:g.input,c:g.close,ix:g.inputOffset+'px',cx:g.closeOffset+'px'})){
    header.style.setProperty('--pdv-'+key,value);
   }
  };
  const set=(open,instant=false,focus=false)=>{
   target=Number(open);cancelAnimationFrame(frame);
   const from=progress;
   wrap.classList.toggle('pdv-engaged',!!(open||from));
   wrap.classList.remove('pdv-ready');
   button.setAttribute('aria-expanded',String(open));
   button.setAttribute('aria-label',open?'收起搜索':'展开搜索');
   field.inert=true;
   if(!open){input.blur();root.hideSearchHistory?.();root.closeNoteSearchModeDrawer?.();}
   const finish=()=>{
    progress=target;paint();
    wrap.classList.toggle('pdv-engaged',open);wrap.classList.toggle('pdv-ready',open);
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
  button.addEventListener('click',()=>set(!target,false,!target));
  input.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!event.isComposing&&target){event.preventDefault();set(false);}
  });
  new ResizeObserver(paint).observe(header.querySelector('.header__top'));
  addEventListener('resize',paint,{passive:true});
  stickySearch={set,close(){if(!target)return false;set(false);return true;}};
  set(!!input.value,true);
 }

 const lowerThirdProgress=(rowTop,top,bottom)=>clamp((bottom-rowTop)/Math.max(1,(bottom-top)/3),0,1);
 function installLowerThirdReveal(){
  if(typeof IntersectionObserver!=='function')return;
  const surfaces=[document.getElementById('todo-list'),document.getElementById('noteList'),document.getElementById('nexaSpace')].filter(Boolean);
  const selector='.todo-item[data-id], [data-note-open-id], [data-note-id].note-doc-card, [data-nexa-result], [data-library-reveal], .todo-subitem[data-sub-id]';
  const seen=new Set(),near=new Set(),observed=new Map();let frame=0;
  const bind=el=>{
   const item=el.closest('.todo-item');
   const noteId=el.dataset.noteOpenId||el.dataset.noteId;
   const key=el.dataset.libraryReveal||el.dataset.nexaResult||(noteId&&'note:'+noteId)||
    (el.dataset.subId?'sub:'+item?.dataset.id+':'+el.dataset.subId:'todo:'+el.dataset.id);
   if(seen.has(key)||observed.has(el))return;
   observed.set(el,{key,paint:el.matches('.todo-item')?el.querySelector('.todo-item__inner'):el,offset:0});
   observer.observe(el);
  };
  const clear=(el,done=false)=>{
   const state=observed.get(el);if(!state)return;
   state.paint?.style.removeProperty('opacity');state.paint?.style.removeProperty('translate');state.offset=0;
   if(done){seen.add(state.key);observer.unobserve(el);near.delete(el);observed.delete(el);}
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
   if(bottom<=top)return;
   for(const el of near){
    const state=observed.get(el);if(!state?.paint)continue;
    const box=el.getBoundingClientRect();
    if(!box.height||box.bottom<=top)continue;
    if(reduced()||el.contains(document.activeElement)||el.closest('.nexa-reorder-active')){clear(el,true);continue;}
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
    state.paint.style.opacity=String(.12+.88*p);
    state.paint.style.translate=`0 ${state.offset}px`;
   }
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(entry.isIntersecting)near.add(entry.target);else{near.delete(entry.target);clear(entry.target);}}
   schedule();
  },{rootMargin:'0px 0px 45px 0px'});
  const scan=()=>{
   for(const [el] of observed)if(!el.isConnected){observer.unobserve(el);near.delete(el);observed.delete(el);}
   for(const surface of surfaces)surface.querySelectorAll(selector).forEach(bind);
   schedule();
  };
  const changes=new MutationObserver(scan);
  surfaces.forEach(el=>changes.observe(el,{childList:true,subtree:true}));
  document.addEventListener('scroll',schedule,{passive:true,capture:true});
  document.addEventListener('focusin',schedule);
  addEventListener('resize',schedule,{passive:true});
  root.visualViewport?.addEventListener('resize',schedule,{passive:true});
  root.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  scan();
 }

 const sheetBindings=new WeakSet();
 const sheetEntryAnimations=new WeakMap();
 function sheetDismiss(sheet){const map=[['#todoCreateOverlay','#todoCreateCancel'],['#dailyEditorOverlay','#dailyEditorClose'],['#dailyCalendarOverlay','#dailyCalendarClose'],['#dailyHistorySheet','#dailyHistorySheetClose'],['#dailyHistoryOverlay','#dailyHistoryClose'],['#timePickerOverlay','#timePickerClose'],['#reminderPickerOverlay','#reminderPickerClose'],['#noteSwipeTopicOverlay','#noteSwipeTopicClose'],['#noteFileImportOverlay','#noteFileImportCancel'],['#noteFileActionsOverlay','#noteFileActionsCancel'],['#aiChatModal','#aiChatClose'],['#recycleModal','#recycleClose'],['#nexaDialog','[data-nx-close]']];for(const[owner,close]of map){const o=sheet.closest(owner)||sheet.matches?.(owner)&&sheet;if(o){o.querySelector(close)?.click();return;}}sheet.dispatchEvent(new CustomEvent('nexa:sheet-dismiss',{bubbles:true}));}
 function bindSheet(sheet){if(!sheet||sheetBindings.has(sheet))return;sheetBindings.add(sheet);sheet.classList.add('nexa-spring-sheet');let grab=sheet.querySelector('.nexa-sheet-grab');if(!grab){grab=document.createElement('div');grab.className='nexa-sheet-grab';grab.setAttribute('aria-hidden','true');sheet.prepend(grab);}let state=null;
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
 function scanSheets(){if(!hasDOM())return;const selectors=['.todo-create-sheet','.daily-editor','.daily-calendar','.daily-history-card','.daily-history-sheet','.time-picker','.reminder-picker','.note-swipe-topic-sheet','.note-file-import-sheet','.note-file-actions-sheet','.ai-chat-modal__content','.recycle-modal__content','.nexa-dialog>section'];selectors.forEach(s=>document.querySelectorAll(s).forEach(bindSheet));}
 function installSheets(){if(!hasDOM()||document.__nexaSheetsInstalled)return;document.__nexaSheetsInstalled=true;scanSheets();new MutationObserver(scanSheets).observe(document.body,{childList:true,subtree:true});}

 function showPeek(source,kind,id){if(!hasDOM()||!source||reduced())return;closePeek();const overlay=document.createElement('div');overlay.className='nexa-peek-overlay';overlay.dataset.kind=kind;overlay.dataset.id=String(id);const card=document.createElement('section');card.className='nexa-peek-card';let content='';
  if(kind==='todo'){const title=source.querySelector('.todo-item__text')?.textContent?.trim()||'任务';const meta=source.querySelector('.todo-item__category')?.textContent?.trim()||'';const checklist=[...source.querySelectorAll('.todo-subitem__text')].slice(0,4).map(n=>'<li>'+escapeHTML(n.textContent)+'</li>').join('');content='<div class="nexa-peek-kicker">Todo · '+escapeHTML(meta)+'</div><h3>'+escapeHTML(title)+'</h3>'+(checklist?'<ul>'+checklist+'</ul>':'')+'<div class="nexa-peek-actions"><button data-peek-action="open">定位</button><button data-peek-action="toggle">完成状态</button><button data-peek-action="reminder">提醒</button><button data-peek-action="delete">删除</button></div>';}
  else{const cardSource=source.matches?.('[data-note-open-id]')?source:source.querySelector?.('[data-note-open-id]');const title=cardSource?.querySelector('.note-node-title')?.textContent?.trim()||'笔记';const preview=cardSource?.querySelector('.note-recent-card__preview')?.textContent?.trim()||'';content='<div class="nexa-peek-kicker">Note</div><h3>'+escapeHTML(title)+'</h3><p>'+escapeHTML(preview||'打开查看完整内容')+'</p><div class="nexa-peek-actions"><button data-peek-action="open">打开</button><button data-peek-action="tag">标签</button></div>';}
  card.innerHTML=content;overlay.append(card);document.body.append(overlay);requestAnimationFrame(()=>overlay.classList.add('active'));let sy=0,sx=0;overlay.addEventListener('pointerdown',e=>{sy=e.clientY;sx=e.clientX;},{passive:true});overlay.addEventListener('pointerup',e=>{const dy=e.clientY-sy,dx=e.clientX-sx;if(dy<-58&&Math.abs(dy)>Math.abs(dx)){document.dispatchEvent(new CustomEvent('nexa:peek-action',{detail:{kind,id:Number(id),action:'open'}}));closePeek();}},{passive:true});overlay.addEventListener('click',e=>{const b=e.target.closest('[data-peek-action]');if(b){document.dispatchEvent(new CustomEvent('nexa:peek-action',{detail:{kind,id:Number(id),action:b.dataset.peekAction}}));closePeek();return;}if(e.target===overlay)closePeek();});
 }
 function escapeHTML(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function closePeek(){const old=hasDOM()&&document.querySelector('.nexa-peek-overlay');if(!old)return;old.classList.remove('active');setTimeout(()=>old.remove(),220);}

 let reorderBinding=null, cancelTodoDrag=()=>false;
 function enableTodoReorder(container){
  if(reorderBinding)reorderBinding();
  if(!container)return function(){};
  const header=document.querySelector('.sticky-header'),nav=document.getElementById('nexaNav');
  const instruction='拖到空隙放置，停在卡片中央合并';
  let hold=0,state=null,clone=null,hint=null,today=null,line=null,frame=0,suppressUntil=0;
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
  const finish=(cancelled=false)=>{
   cancelHold();if(!state)return;
   const s=state,mergeTarget=s.armed&&s.target?.isConnected?s.target:null;
   const ready=s.ready&&s.row.isConnected;
   cancelAnimationFrame(frame);frame=0;
   clearTarget();state=null;
   s.row.classList.remove('nexa-longpress-ready','nexa-reorder-source');container.classList.remove('nexa-reorder-active');
   clone?.remove();hint?.remove();today?.remove();line?.remove();clone=hint=today=line=null;
   if(s.ready)suppressUntil=Date.now()+650;
   if(cancelled||!ready)return;
   if(mergeTarget){document.dispatchEvent(new CustomEvent('nexa:todo-merge',{detail:{sourceId:Number(s.row.dataset.id),targetId:Number(mergeTarget.dataset.id)}}));return;}
   if(s.drop)document.dispatchEvent(new CustomEvent('nexa:todo-reorder',{detail:{...s.drop,movedId:Number(s.row.dataset.id)}}));
   else if(!s.dragging)showPeek(s.row,'todo',Number(s.row.dataset.id));
  };
  cancelTodoDrag=()=>{if(!state)return false;finish(true);return true;};
  const prep=(row,x,y,id)=>{
   finish(true);state={row,startX:x,startY:y,x,y,id,ready:false,dragging:false,date:row.dataset.dateKey,status:row.dataset.statusGroup,target:null,armed:false,drop:null};
   const s=state;hold=setTimeout(()=>{hold=0;if(state!==s)return;s.ready=true;row.classList.add('nexa-longpress-ready');try{root.AndroidBridge?.performHaptic?.('tick');}catch(e){}},330);
  };
  const startDrag=()=>{
   const row=state.row,r=row.getBoundingClientRect();state.dragging=true;cancelHold();
   const mainHeight=row.querySelector('.todo-item__main').offsetHeight;
   state.offsetY=clamp(state.startY-r.top,0,mainHeight);
   row.classList.remove('nexa-longpress-ready');row.classList.add('nexa-reorder-source');container.classList.add('nexa-reorder-active');
   clone=row.cloneNode(true);clone.classList.remove('nexa-reorder-source','nexa-longpress-ready','nexa-list-stack-card','nexa-list-stack-front');clone.classList.add('nexa-reorder-clone');clone.setAttribute('aria-hidden','true');clone.inert=true;clone.querySelector('.todo-checklist-shell')?.remove();clone.style.left=r.left+'px';clone.style.width=r.width+'px';document.body.append(clone);
   hint=document.createElement('div');hint.className='nexa-merge-hint';hint.setAttribute('role','status');hint.textContent=instruction;document.body.append(hint);
   line=document.createElement('div');line.className='nexa-todo-drop-line';line.hidden=true;document.body.append(line);
   if(container.dataset.todayDate&&state.date!==container.dataset.todayDate){
    today=document.createElement('div');today.className='nexa-todo-drop-today';today.textContent='移到今天顶部';document.body.append(today);
   }
   // Measure untransformed layout once. Dragging only moves the proxy and drop marker.
   const top=container.getBoundingClientRect().top;
   const sections=new Map();
   for(const el of container.children){
    const r=el.getBoundingClientRect();
    if(el.matches('.date-divider[data-date]'))sections.set(el.dataset.date,{el,top:r.top-top,bottom:r.bottom-top,rows:[]});
    else if(el.matches('.todo-item[data-id]')){
     const section=sections.get(el.dataset.dateKey);
     if(section&&el!==row&&el.dataset.statusGroup===state.status)section.rows.push({el,top:r.top-top,bottom:r.bottom-top});
    }
   }
   state.sections=[...sections.entries()].reverse();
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
   const velocity=y<top+edge?-clamp((top+edge-y)*.22,0,18):y>bottom-edge?clamp((y-bottom+edge)*.22,0,18):0;
   if(y<top||y>=bottom||y<rect.top||y>rect.bottom){setTarget(null);setHint(instruction);return velocity;}
   const hit=document.elementFromPoint(x,y)?.closest('.todo-item[data-id]');
   const main=hit&&hit!==row&&container.contains(hit)?hit.querySelector('.todo-item__main')?.getBoundingClientRect():null;
   if(main&&y>=main.top+main.height*.22&&y<=main.bottom-main.height*.22){setTarget(hit);return velocity;}
   setTarget(null);
   const localY=y-rect.top;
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
  const onTouchStart=e=>{if(e.touches?.length!==1){finish(true);return;}const row=eligible(e);if(row)prep(row,e.touches[0].clientX,e.touches[0].clientY,'touch');};
  const onTouchMove=e=>{if(!state||state.id!=='touch')return;if(e.touches?.length!==1){finish(true);return;}move(e.touches[0].clientX,e.touches[0].clientY,()=>e.preventDefault());};
  const release=(x,y)=>{if(state.dragging){state.x=x;state.y=y;updateDrop();}finish();};
  const onTouchEnd=e=>{if(state?.id==='touch')release(e.changedTouches[0]?.clientX??state.x,e.changedTouches[0]?.clientY??state.y);},onCancel=()=>finish(true);
  const onMouseDown=e=>{if(e.button!==0||e.pointerType==='touch')return;const row=eligible(e);if(row)prep(row,e.clientX,e.clientY,e.pointerId);};
  const onMouseMove=e=>{if(state&&state.id===e.pointerId)move(e.clientX,e.clientY,()=>e.preventDefault());};
  const onMouseUp=e=>{if(state&&state.id===e.pointerId)release(e.clientX,e.clientY);};
  const clickGuard=e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}};
  const contextGuard=e=>{if(state?.ready){e.preventDefault();}};
  container.addEventListener('touchstart',onTouchStart,{passive:true,capture:true});
  addEventListener('touchmove',onTouchMove,{passive:false,capture:true});addEventListener('touchend',onTouchEnd,true);addEventListener('touchcancel',onCancel,true);
  container.addEventListener('pointerdown',onMouseDown,true);addEventListener('pointermove',onMouseMove,true);addEventListener('pointerup',onMouseUp,true);addEventListener('pointercancel',onCancel,true);addEventListener('blur',onCancel);
  container.addEventListener('click',clickGuard,true);container.addEventListener('contextmenu',contextGuard,true);
  reorderBinding=()=>{finish(true);container.removeEventListener('touchstart',onTouchStart,true);removeEventListener('touchmove',onTouchMove,true);removeEventListener('touchend',onTouchEnd,true);removeEventListener('touchcancel',onCancel,true);container.removeEventListener('pointerdown',onMouseDown,true);removeEventListener('pointermove',onMouseMove,true);removeEventListener('pointerup',onMouseUp,true);removeEventListener('pointercancel',onCancel,true);removeEventListener('blur',onCancel);container.removeEventListener('click',clickGuard,true);container.removeEventListener('contextmenu',contextGuard,true);};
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
   const progress=clamp((now-start)/(reverse?715:770),0,1);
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


 function createJellyRadio(container,options){
  options=options||{};
  if(!container||!container.querySelectorAll)return null;
  const items=[...container.querySelectorAll(options.selector||'.tab')];
  if(!items.length)return null;
  const swell=Number.isFinite(Number(options.swell))?Number(options.swell):.20;
  const shrink=Number.isFinite(Number(options.shrink))?Number(options.shrink):.05;
  const barge=Number.isFinite(Number(options.barge))?Number(options.barge):6;
  const jelly=Number.isFinite(Number(options.jelly))?Number(options.jelly):1;
  const bounce=Number.isFinite(Number(options.bounce))?Number(options.bounce):.25;
  const stagger=Number.isFinite(Number(options.stagger))?Number(options.stagger):22;
  const stiffness=Number.isFinite(Number(options.stiffness))?Number(options.stiffness):580;
  const now=()=>typeof performance!=='undefined'&&typeof performance.now==='function'?performance.now():Date.now();
  const readActive=()=>Math.max(0,items.findIndex(item=>item.classList?.contains?.('active')||item.getAttribute?.('aria-checked')==='true'));
  const widthOf=item=>{const r=item?.getBoundingClientRect?.();return Math.max(1,Number(r?.width)||1);};
  const state=items.map(()=>({x:0,sx:1,sy:1,vx:0,vsx:0,vsy:0,tx:0,tsx:1,tsy:1,startX:0,startSX:0,startSY:0,kx:stiffness,ksx:stiffness,ksy:stiffness*.72}));
  let selected=readActive(),raf=0,last=0,destroyed=false;
  const isRtl=()=>{try{return typeof getComputedStyle==='function'&&getComputedStyle(container).direction==='rtl';}catch(e){return false;}};
  const damping=(k,b)=>2*Math.sqrt(Math.max(1,k))*(1-clamp(b,0,.46));
  const integrate=(value,velocity,target,k,b,dt)=>{const a=-k*(value-target)-damping(k,b)*velocity;velocity+=a*dt;value+=velocity*dt;return [value,velocity];};
  const apply=(i)=>{const st=state[i],item=items[i];if(!item?.style)return;item.style.transform=`translate3d(${st.x.toFixed(3)}px,0,0) scaleX(${st.sx.toFixed(5)}) scaleY(${st.sy.toFixed(5)})`;item.style.zIndex=i===selected?'3':'1';item.style.willChange='transform';};
  const settled=st=>Math.abs(st.x-st.tx)<.035&&Math.abs(st.sx-st.tsx)<.0008&&Math.abs(st.sy-st.tsy)<.0008&&Math.abs(st.vx)<.12&&Math.abs(st.vsx)<.008&&Math.abs(st.vsy)<.008;
  const finishExact=()=>{state.forEach((st,i)=>{st.x=st.tx;st.sx=st.tsx;st.sy=st.tsy;st.vx=st.vsx=st.vsy=0;apply(i);});};
  const frame=t=>{if(destroyed)return;const stamp=Number(t)||now();const dt=last?clamp((stamp-last)/1000,1/240,1/30):1/60;last=stamp;let moving=false;
   state.forEach((st,i)=>{
    if(stamp>=st.startX){[st.x,st.vx]=integrate(st.x,st.vx,st.tx,st.kx,bounce,dt);}
    if(stamp>=st.startSX){[st.sx,st.vsx]=integrate(st.sx,st.vsx,st.tsx,st.ksx,bounce,dt);}
    if(stamp>=st.startSY){[st.sy,st.vsy]=integrate(st.sy,st.vsy,st.tsy,st.ksy,bounce*.68,dt);}
    if(!settled(st))moving=true;apply(i);
   });
   if(moving&&typeof requestAnimationFrame==='function')raf=requestAnimationFrame(frame);else{raf=0;last=0;finishExact();}
  };
  const setTargets=(index,settings)=>{
   settings=settings||{};index=clamp(Number(index)||0,0,items.length-1);selected=index;
   const stamp=now();const retarget=!!raf||settings.retarget===true;const rtl=isRtl();const selectedWidth=widthOf(items[index]);const basePush=selectedWidth*swell/2+barge;
   state.forEach((st,i)=>{const distance=Math.abs(i-index),falloff=distance?Math.pow(.72,Math.max(0,distance-1)):1;const side=i<index?-1:i>index?1:0;const direction=(rtl?-side:side);const delay=retarget?0:distance*stagger;
    st.tx=direction*basePush*falloff;st.tsx=i===index?1+swell:1-shrink*falloff;st.tsy=i===index?1+swell*.42:1-shrink*.34*falloff;
    const kFall=Math.max(.62,Math.pow(.88,distance));st.kx=stiffness*kFall;st.ksx=stiffness*Math.max(.68,kFall);st.ksy=stiffness*.72*Math.max(.72,kFall);
    st.startX=stamp+delay;st.startSX=stamp+delay;st.startSY=stamp+(retarget?0:delay+50*jelly);
   });
   if(settings.snap||reduced()||typeof requestAnimationFrame!=='function'){if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=0;last=0;finishExact();return;}
   if(!raf){last=0;raf=requestAnimationFrame(frame);}
  };
  const select=(target,settings)=>{let index=typeof target==='number'?target:items.indexOf(target);if(index<0)index=readActive();setTargets(index,settings);return index;};
  const sync=settings=>select(readActive(),settings||{});
  const onResize=()=>sync({snap:true,retarget:true});
  if(root?.addEventListener)root.addEventListener('resize',onResize,{passive:true});
  setTargets(selected,{snap:true});
  return {items,select,sync,get selectedIndex(){return selected;},destroy(){destroyed=true;if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=0;if(root?.removeEventListener)root.removeEventListener('resize',onResize);items.forEach(item=>{if(!item?.style)return;item.style.removeProperty?.('transform');item.style.removeProperty?.('z-index');item.style.removeProperty?.('will-change');});}};
 }

 function install(){if(!hasDOM()||document.__nexaMotionInstalled)return;document.__nexaMotionInstalled=true;getRouteEffect();installPressPhysics();installStateWriting();installSheets();installCollapsingSpaceHeader();installLowerThirdReveal();installStickySearch();installNotePeek();const todo=document.getElementById('todo-list');if(todo){enhanceListStack(todo);enableTodoReorder(todo);}const chips=document.getElementById('categoryScroll');if(chips)enableChipReorder(chips);const nav=document.getElementById('nexaNav');if(nav){const active=nav.querySelector('[aria-current="page"]');if(active)navIndicator(nav,active);}if(document.body.dataset.nexaPage==='home'){enterHome();mountOdometers(document.getElementById('nexaHome'));drawRings(document.getElementById('nexaHome'));}}
 if(hasDOM()){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else setTimeout(install,0);}
 return {ease,reduced,captureFlow,curveAway,curveReturn,favoriteCurve,softSettle,enhanceStack,enhanceListStack,animateReflow,mountOdometer,mountOdometers,enterHome,drawRings,navIndicator,routeAxis,transitionRoute,getRouteEffect,setRouteEffect,routeEffectOptions,markRouteMotion,scanSheets,presentSheet,showPeek,closePeek,enableTodoReorder,cancelTodoDrag:()=>cancelTodoDrag(),enableChipReorder,noteMorph,cancelNoteMorph,returnNoteMorph,forgetNoteMorph:()=>{noteReturn=null;cancelNoteMorph();},spaceHeaderCompact,lowerThirdProgress,pdvSearchGeometry,searchTiming,setStickySearch:(open,instant)=>stickySearch?.set(open,instant),closeStickySearch:()=>stickySearch?.close()||false,drawStateGlyph,createJellyRadio,install};
});
