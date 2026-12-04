/* Nexa Lab2 FMV adapters, based on FMV commit 933ab84c704738c70a6a93592677076467e85e57. */
(function(){
'use strict';
const $=id=>document.getElementById(id),reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function springProgress(t,omega=7.2,zeta=.94){t=clamp(t,0,1);if(t===0||t===1)return t;const d=Math.sqrt(1-zeta*zeta),wd=omega*d;const response=x=>1-Math.exp(-zeta*omega*x)*(Math.cos(wd*x)+zeta/d*Math.sin(wd*x));return clamp(response(t)/response(1),0,1);}
// PDV search morph: one search owner; icon descends, then field grows from right.
function installSearch(){
 const wrap=document.querySelector('.search-wrap'),input=$('search-input'),icon=$('search-icon');if(!wrap||!input||!icon)return;
 const head=wrap.previousElementSibling;if(!head)return;
 const launch=document.createElement('button');launch.type='button';launch.className='fmv-search-launch';launch.setAttribute('aria-label','展开搜索');launch.setAttribute('aria-expanded','false');launch.innerHTML='<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';head.append(launch);
 let p=0,goal=0,frame=0,seq=0;
 const todo=()=>document.body.dataset.nexaPage==='todo';
 const paint=()=>{const time=p*460,sink=springProgress(time/250,6.8),grow=springProgress((time-250)/210,7),w=wrap.clientWidth||280;wrap.style.setProperty('--fmv-search-h',54*sink+'px');wrap.style.setProperty('--fmv-search-w',Math.min(w,42+(w-42)*grow)+'px');wrap.style.setProperty('--fmv-search-o',String(grow));launch.style.setProperty('--fmv-search-sink',String(sink));};
 const set=(target,focus=false)=>{target=target?1:0;if(goal===target&&p===target){if(target&&focus)input.focus();return;}goal=target;cancelAnimationFrame(frame);const ticket=++seq,from=p,ms=(target?460:420)*Math.abs(target-from);
   launch.setAttribute('aria-expanded',String(!!target));wrap.classList.toggle('fmv-search-engaged',!!target);if(target)wrap.classList.add('fmv-search-ready');else input.blur();
   const finish=()=>{p=target;paint();if(!target)wrap.classList.remove('fmv-search-ready');if(target&&focus&&todo())input.focus({preventScroll:true});};
   if(reduced()||ms<1){finish();return;}const begin=performance.now();const tick=now=>{if(ticket!==seq)return;const k=clamp((now-begin)/ms,0,1);p=from+(target-from)*k;paint();if(k<1)frame=requestAnimationFrame(tick);else finish();};frame=requestAnimationFrame(tick);
 };
 launch.addEventListener('click',()=>{if(goal){if(input.value.trim()){input.focus();return;}if(typeof hideSearchHistory==='function')hideSearchHistory();set(0);}else set(1,true);});
 input.addEventListener('focus',()=>{if(todo()&&!goal)set(1);});
 input.addEventListener('input',()=>{if(todo()&&input.value&&!goal)set(1);});
 input.addEventListener('keydown',e=>{if(todo()&&e.key==='Escape'&&!e.isComposing&&!input.value){if(typeof hideSearchHistory==='function')hideSearchHistory();set(0);}});
 document.addEventListener('click',e=>{if(todo()&&goal&&!input.value.trim()&&!wrap.contains(e.target)&&!launch.contains(e.target)){set(0);}},true);
 const sync=()=>{document.body.classList.toggle('fmv-todo-search',todo());if(todo()){if(input.value.trim())set(1);else if(document.activeElement!==input)set(0);}else{cancelAnimationFrame(frame);++seq;p=goal=0;wrap.classList.remove('fmv-search-engaged','fmv-search-ready');paint();}};
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-nexa-page']});window.addEventListener('resize',paint);paint();sync();
}
// Shared two-ended spring underline. Independent leading/trailing edge velocities.
function installCategories(){
 const row=$('categoryScroll');if(!row)return;let line=null,frame=0,l=0,r=0,vl=0,vr=0,ready=false,last=0,goalL=0,goalR=0;
 const paint=()=>{if(!line?.isConnected)return;line.style.left=l+'px';line.style.width=Math.max(1,r-l)+'px';};
 const target=()=>{const active=row.querySelector('.category-bar__item.active');if(!active||!active.getBoundingClientRect().width)return;
  if(!line?.isConnected){line=document.createElement('span');line.className='fmv-category-underline';line.setAttribute('aria-hidden','true');row.append(line);}
  goalL=active.offsetLeft+5;goalR=active.offsetLeft+active.offsetWidth-5;
  if(!ready||reduced()){ready=true;l=goalL;r=goalR;vl=vr=0;paint();return;}
  if(frame)return;last=0;const tick=now=>{const dt=last?Math.min(.032,(now-last)/1000):.016;last=now;let n=Math.max(1,Math.ceil(dt/.008)),d=dt/n;for(let a=0;a<n;a++){const kL=goalL>l?360:510,kR=goalR>r?510:360;vl+=(kL*(goalL-l)-27*vl)*d;vr+=(kR*(goalR-r)-27*vr)*d;l+=vl*d;r+=vr*d;}paint();if(Math.abs(goalL-l)+Math.abs(goalR-r)+Math.abs(vl)+Math.abs(vr)>.4&&line.isConnected)frame=requestAnimationFrame(tick);else{frame=0;l=goalL;r=goalR;vl=vr=0;paint();}};frame=requestAnimationFrame(tick);
 };
 new MutationObserver(()=>requestAnimationFrame(target)).observe(row,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});window.addEventListener('resize',target);target();
}
// FMV-GAUGE-SLOSH-001: bounded spring liquid state and velocity-driven surface, not scaling the container.
let liquid=0,velocity=0,target=0,gaugeFrame=0,lastGauge=0;
function updateGauge(){
 const card=document.querySelector('#nexaHome .nexa-progress'),circle=card?.querySelector('.nexa-ring .value');if(!card||!circle)return;
 target=clamp(Number(circle.dataset.nexaProgress)||0,0,100)/100;
 let vessel=card.querySelector('.fmv-liquid-gauge');if(!vessel){vessel=document.createElement('div');vessel.className='fmv-liquid-gauge';vessel.setAttribute('aria-hidden','true');vessel.innerHTML='<svg viewBox="0 0 100 100"><defs><clipPath id="fmvLiquidClip"><rect x="7" y="7" width="86" height="86" rx="29"/></clipPath></defs><rect x="7" y="7" width="86" height="86" rx="29" fill="#e8eee4"/><path class="fmv-liquid-fill" clip-path="url(#fmvLiquidClip)" fill="#94ae8a"/><rect x="7" y="7" width="86" height="86" rx="29" fill="none" stroke="#a9bda0" stroke-width="1.1"/></svg>';circle.closest('svg').replaceWith(vessel);vessel.dataset.value=String(target*100);}
 const draw=()=>{const v=document.querySelector('#nexaHome .fmv-liquid-gauge .fmv-liquid-fill');if(!v)return;const y=93-86*liquid,tilt=clamp(velocity*6,-16,16)*.45;v.setAttribute('d',`M 7 ${y-tilt} Q 50 ${y+tilt*.36} 93 ${y+tilt} L 93 94 L 7 94 Z`);};
 if(reduced()){liquid=target;velocity=0;draw();return;}if(gaugeFrame)return;lastGauge=0;const tick=now=>{if(document.body.dataset.nexaPage!=='home'||!document.querySelector('.fmv-liquid-gauge')){gaugeFrame=0;return;}const dt=lastGauge?Math.min(.032,(now-lastGauge)/1000):.016;lastGauge=now;const steps=Math.max(1,Math.ceil(dt/.008));for(let i=0;i<steps;i++){const d=dt/steps;velocity+=(160*(target-liquid)-17*velocity)*d;liquid+=velocity*d;if(liquid<0){liquid=0;velocity=Math.abs(velocity)*.42;}if(liquid>1){liquid=1;velocity=-Math.abs(velocity)*.42;}}draw();if(Math.abs(target-liquid)+Math.abs(velocity)>.003)gaugeFrame=requestAnimationFrame(tick);else{gaugeFrame=0;liquid=target;velocity=0;draw();}};gaugeFrame=requestAnimationFrame(tick);
}
// Native nav keeps DOM routes/gesture ownership; only visual layer is delegated.
// Native captures a bounded strip of this WebView, never the window or other apps.
function installNativeNav(){
 const nav=$('nexaNav');if(!nav||!window.AndroidBridge?.fmvNavGeometry)return;
 let timer=0,previous='';
 window.__fmvNativeNavReady=function(ready){document.body.classList.toggle('fmv-native-nav',!!ready);if(!ready)previous='';};
 const update=()=>{timer=0;const r=nav.getBoundingClientRect(),buttons=[...nav.querySelectorAll('[data-nexa-route]')],cs=getComputedStyle(nav);
  const active=buttons.findIndex(x=>x.getAttribute('aria-current')==='page');
  const point=document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5);
  const visible=r.width>0&&r.height>0&&r.top>=0&&cs.visibility!=='hidden'&&!document.body.classList.contains('note-editor-open')&&!document.body.classList.contains('nexa-mindspace-open')&&!!point&&nav.contains(point);
  const data={visible,left:r.left,top:r.top,width:r.width,height:r.height,viewport:document.documentElement.clientWidth,active,buttons:buttons.map(x=>{const b=x.getBoundingClientRect();return {left:b.left-r.left,width:b.width,top:b.top-r.top,height:b.height};})};
  const encoded=JSON.stringify(data);if(encoded===previous&&!visible)return;previous=encoded;try{AndroidBridge.fmvNavGeometry(encoded);}catch(e){window.__fmvNativeNavReady(false);}
 };
 const schedule=()=>{if(!timer)timer=setTimeout(update,120);};
 addEventListener('scroll',schedule,true);addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.addEventListener('visibilitychange',schedule);
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','aria-current','style','data-nexa-page']});schedule();
}
function init(){installSearch();installCategories();installNativeNav();const home=$('nexaHome');if(home){new MutationObserver(()=>requestAnimationFrame(updateGauge)).observe(home,{childList:true,subtree:false});updateGauge();}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else setTimeout(init,0);
})();
