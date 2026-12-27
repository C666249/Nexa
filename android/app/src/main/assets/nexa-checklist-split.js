/* Separate checklist child drag. No changes to the existing whole-card merge engine. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaChecklistSplit=api;
})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const numeric=x=>Number(x);
 const children=t=>Array.isArray(t?.checklist)?t.checklist:[];
 const status=xs=>xs.every(x=>x.done)?'completed':xs.some(x=>x.done)?'in-progress':'todo';
 const fail=reason=>({ok:false,reason});
 const dateKey=ts=>{const d=new Date(ts);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');};
 function tomorrowPlan(now){const date=new Date(now);date.setDate(date.getDate()+1);date.setHours(8,0,0,0);return {createdAt:date.getTime(),text:(date.getMonth()+1)+'.'+date.getDate()+'早'};}
 function planSplit(records,sourceId,subId,destination,now=Date.now()){
  const source=records.find(t=>numeric(t.id)===numeric(sourceId));
  const sourceChildren=children(source),entry=sourceChildren.find(x=>numeric(x.id)===numeric(subId));
  if(!source||!entry||!String(entry.text||'').trim())return fail('子项已变化，请重试');
  if(sourceChildren.filter(x=>numeric(x.id)===numeric(subId)).length!==1)return fail('子项标识冲突，未移动');
  if(numeric(entry.reminderAt)>0)return fail('该子项含提醒，暂不能拆分');
  const allIds=records.flatMap(t=>[numeric(t.id),...children(t).map(x=>numeric(x.id))]);
  if(allIds.filter(id=>id===numeric(entry.id)).length!==1)return fail('子项标识冲突，未移动');
  const fresh=allIds.reduce((max,id)=>Number.isSafeInteger(id)?Math.max(max,id):max,now)+1;
  if(!Number.isSafeInteger(fresh))return fail('无法分配新记录，未移动');
  const remainder=sourceChildren.filter(x=>numeric(x.id)!==numeric(subId));
  const from={...source};
  if(remainder.length){from.checklist=remainder;from.status=status(remainder);}
  else{delete from.checklist;delete from.checklistExpanded;from.status=source.status==='completed'?'completed':'todo';}
  let existing=null,to=null,childId=numeric(entry.id);
  if(destination?.kind==='list'){
   existing=records.find(t=>numeric(t.id)===numeric(destination.id));
   if(!existing||existing===source||!children(existing).length)return fail('请放到另一份清单');
  }else if(destination?.kind==='tomorrow'){
   const expected=tomorrowPlan(now);
   if(source.text===expected.text&&dateKey(source.createdAt)===dateKey(expected.createdAt))return fail('已经在明早清单');
   const same=records.filter(t=>t!==source&&children(t).length&&t.text===expected.text&&dateKey(t.createdAt)===dateKey(expected.createdAt));
   if(same.length>1)return fail('存在多份明早清单，请直接拖到其中一份');
   existing=same[0]||null;
   if(!existing)to={id:fresh,text:expected.text,createdAt:expected.createdAt,category:source.category||'全部',reminderAt:null,checklistExpanded:true,checklist:[{...entry}],status:status([entry])};
  }else if(destination?.kind==='standalone'){
   const {id,done,checklist,checklistExpanded,...rest}=entry;
   to={...rest,id:fresh,text:entry.text,createdAt:source.createdAt||now,category:entry.category||source.category||'全部',status:done?'completed':entry.status==='in-progress'?'in-progress':'todo',reminderAt:null};
   childId=null;
  }else return fail('未放到有效位置');
  if(existing){
   const targetChildren=children(existing);
   if(numeric(existing.id)===numeric(entry.id)||targetChildren.some(x=>numeric(x.id)===numeric(entry.id)))return fail('子项标识冲突，未移动');
   const list=[...targetChildren,{...entry}];
   to={...existing,checklist:list,checklistExpanded:true,status:status(list)};
  }
  if(!to)return fail('未移动');
  const next=records.map(t=>t===source?from:t===existing?to:t);
  if(!existing)next.push(to);
  return {ok:true,records:next,sourceBefore:source,sourceAfter:from,targetBefore:existing,targetAfter:to,childId};
 }
 let cleanup=null,cancelActive=()=>false;
 function install(container,commit,keyboardChoice){
  if(cleanup)cleanup();if(!container)return;
  const HOLD=330,SLOP=9,DURATION=340;
  const reduced=()=>root.NexaMotion?.reduced?.()||false;
  let state=null,timer=0,ghost=null,tray=null,hover=null,suppressUntil=0,landing=null,animations=[],oldOverflow=new Map();
  const stopTimer=()=>{clearTimeout(timer);timer=0;};
  const removeTargets=()=>{hover?.classList.remove('nexa-split-target');hover=null;tray?.remove();tray=null;};
  const settleLanding=()=>{
   if(!landing)return false;
   landing.cancelled=true;cancelAnimationFrame(landing.raf);landing.dest?.classList.remove('nexa-split-destination');
   landing.ghost.remove();landing=null;
   animations.forEach(a=>a.cancel());animations=[];
   oldOverflow.forEach((v,e)=>{e.style.overflow=v;});oldOverflow.clear();
   return true;
  };
  const identify=e=>{
   const text=e.target.closest?.('.todo-subitem__text');
   if(!text||text.isContentEditable||text.classList.contains('editing'))return null;
   const row=text.closest('.todo-subitem[data-sub-id]'),parent=row?.closest('.todo-item[data-id]');
   return parent&&container.contains(parent)?{text,row,parent,sourceId:Number(parent.dataset.id),subId:Number(row.dataset.subId)}:null;
  };
  const prep=(e,x,y,id)=>{
   const hit=identify(e);if(!hit)return;
   settleLanding();if(state)finish(true,true);
   state={...hit,x,y,startX:x,startY:y,id,ready:false,dragging:false,drop:null};
   const s=state;timer=setTimeout(()=>{timer=0;if(state!==s||!s.row.isConnected)return;
    s.ready=true;s.row.classList.add('nexa-split-ready');try{root.AndroidBridge?.performHaptic?.('tick');}catch(_){}
   },HOLD);
  };
  const startDrag=()=>{
   const s=state;if(!s||!s.row.isConnected)return;
   s.dragging=true;const r=s.row.getBoundingClientRect();
   s.offsetX=s.startX-r.left;s.offsetY=s.startY-r.top;
   s.row.classList.remove('nexa-split-ready');s.row.classList.add('nexa-split-source');
   // Real child clone keeps its semantic appearance, never intercepts input.
   ghost=s.row.cloneNode(true);ghost.classList.remove('nexa-split-source','nexa-split-ready');ghost.classList.add('nexa-split-ghost');
   ghost.setAttribute('aria-hidden','true');ghost.inert=true;ghost.style.width=r.width+'px';ghost.style.height=r.height+'px';
   ghost.style.left=r.left+'px';ghost.style.top=r.top+'px';document.body.append(ghost);
   tray=document.createElement('div');tray.className='nexa-split-tray';tray.setAttribute('role','status');
   const title=document.createElement('div');title.className='nexa-split-tray__caption';title.textContent='拖到另一清单，或放入下方';
   const row=document.createElement('div');row.className='nexa-split-tray__chips';
   for(const [kind,label] of [['standalone','拆为单条'],['tomorrow','移到明早清单']]){
    const chip=document.createElement('div');chip.dataset.splitDrop=kind;chip.textContent=label;row.append(chip);
   }tray.append(title,row);document.body.append(tray);
   if(!reduced())ghost.animate([{opacity:.75},{opacity:1}],{duration:110,fill:'none'});
   document.dispatchEvent(new CustomEvent('nexa:todo-drag-start'));
  };
  const hitRect=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  function updateDrop(){
   const s=state;if(!s?.dragging)return;
   const target=[...tray.querySelectorAll('[data-split-drop]')].find(x=>hitRect(x.getBoundingClientRect(),s.x,s.y));
   let next=target||null,drop=target?{kind:target.dataset.splitDrop}:null;
   if(!target){
    const header=document.querySelector('.sticky-header')?.getBoundingClientRect(),nav=document.getElementById('nexaNav')?.getBoundingClientRect();
    if(s.y>=(header?.bottom||0)&&s.y<(nav?.top||innerHeight)){
     const hit=document.elementFromPoint(s.x,s.y)?.closest('.todo-item.has-checklist[data-id]');
     if(hit&&container.contains(hit)&&hit!==s.parent){next=hit;drop={kind:'list',id:Number(hit.dataset.id)};}
    }
   }
   if(hover!==next){hover?.classList.remove('nexa-split-target');hover=next;hover?.classList.add('nexa-split-target');}
   s.drop=drop;
  }
  function move(x,y,prevent){
   const s=state;if(!s)return;s.x=x;s.y=y;const distance=Math.hypot(x-s.startX,y-s.startY);
   if(!s.ready){if(distance>SLOP){stopTimer();state=null;}return;}
   if(!s.dragging&&distance>8)startDrag();
   if(!s.dragging)return;prevent();ghost.style.transform='translate3d('+(x-s.startX)+'px,'+(y-s.startY)+'px,0)';
   updateDrop();
  }
  function fly(proxy,dest,fallback,layout){
   if(!proxy)return;
   const from=proxy.getBoundingClientRect();proxy.style.left=from.left+'px';proxy.style.top=from.top+'px';proxy.style.transform='none';
   if(dest)dest.classList.add('nexa-split-destination');
   if(reduced()){proxy.remove();dest?.classList.remove('nexa-split-destination');return;}
   // Geometry changes on just the two affected cards; neighbours naturally give way,
   // not a second competing FLIP. Start in this task, before the browser paints.
   for(const {card,fromHeight,toHeight} of layout||[]){
    if(!card?.isConnected||Math.abs(fromHeight-toHeight)<2||!card.animate)continue;
    oldOverflow.set(card,card.style.overflow);card.style.overflow='hidden';
    animations.push(card.animate([{height:fromHeight+'px'},{height:toHeight+'px'}],{duration:DURATION,easing:'cubic-bezier(.20,.80,.20,1)'}));
   }
   const flight={ghost:proxy,dest,raf:0,cancelled:false};landing=flight;
   const start=performance.now();
   const tick=stamp=>{
    if(flight.cancelled)return;
    const p=Math.min(1,(stamp-start)/DURATION),ease=1-Math.pow(1-p,3);
    const to=dest?.isConnected?dest.getBoundingClientRect():fallback;
    const dx=(to.left-from.left)*ease,dy=(to.top-from.top)*ease;
    const sx=1+(Math.max(1,to.width)/Math.max(1,from.width)-1)*ease,sy=1+(Math.max(1,to.height)/Math.max(1,from.height)-1)*ease;
    proxy.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+sx+','+sy+')';
    proxy.style.opacity=dest?'1':String(1-ease);
    if(p<1)flight.raf=requestAnimationFrame(tick);else settleLanding();
   };
   flight.raf=requestAnimationFrame(tick);
  }
  function finish(cancelled=false,instant=false){
   stopTimer();const s=state;if(!s)return;state=null;
   if(s.ready)suppressUntil=Date.now()+650;
   s.row.classList.remove('nexa-split-ready','nexa-split-source');
   const proxy=ghost;ghost=null;const fallback=(hover||s.row).getBoundingClientRect();
   removeTargets();if(s.dragging)document.dispatchEvent(new CustomEvent('nexa:todo-drag-end'));
   if(!proxy)return;if(instant){proxy.remove();return;}
   let result=null;
   if(!cancelled&&s.drop)try{result=commit(s.sourceId,s.subId,s.drop);}catch(_){}
   const dest=result?.dest||(!result&&s.row.isConnected?s.row:null);
   fly(proxy,dest,fallback,result?.layout);
  }
  const touchStart=e=>{suppressUntil=0;if(e.touches.length!==1){finish(true,true);return;}const t=e.touches[0];prep(e,t.clientX,t.clientY,t.identifier);};
  const touchMove=e=>{if(!state)return;const t=[...e.touches].find(t=>t.identifier===state.id);if(!t||e.touches.length!==1){finish(true,true);return;}move(t.clientX,t.clientY,()=>{if(e.cancelable)e.preventDefault();});};
  const end=e=>{if(!state)return;const t=[...e.changedTouches].find(t=>t.identifier===state.id);if(!t)return;if(state.dragging){state.x=t.clientX;state.y=t.clientY;updateDrop();}finish();};
  const mouseDown=e=>{if(e.pointerType==='touch'||e.button!==0)return;suppressUntil=0;prep(e,e.clientX,e.clientY,'mouse:'+e.pointerId);};
  const mouseMove=e=>{if(state?.id==='mouse:'+e.pointerId)move(e.clientX,e.clientY,()=>e.preventDefault());};
  const mouseEnd=e=>{if(state?.id==='mouse:'+e.pointerId){if(state.dragging){state.x=e.clientX;state.y=e.clientY;updateDrop();}finish();}};
  const cancel=()=>finish(true,true);
  const guard=e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}};
  const context=e=>{if(identify(e)&&state?.ready)e.preventDefault();};
  const keyboard=e=>{if(!keyboardChoice)return;if(e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;const hit=identify(e);if(hit){e.preventDefault();keyboardChoice?.(hit.sourceId,hit.subId);}};
  container.addEventListener('touchstart',touchStart,{capture:true,passive:true});
  root.addEventListener('touchmove',touchMove,{capture:true,passive:false});root.addEventListener('touchend',end,true);root.addEventListener('touchcancel',cancel,true);
  container.addEventListener('pointerdown',mouseDown,true);root.addEventListener('pointermove',mouseMove,true);root.addEventListener('pointerup',mouseEnd,true);root.addEventListener('pointercancel',cancel,true);
  root.addEventListener('blur',cancel);container.addEventListener('click',guard,true);container.addEventListener('contextmenu',context,true);container.addEventListener('keydown',keyboard,true);
  cancelActive=()=>{const moving=!!state,landed=settleLanding();if(moving)finish(true,true);return moving||landed;};
  cleanup=()=>{cancelActive();container.removeEventListener('touchstart',touchStart,true);root.removeEventListener('touchmove',touchMove,true);root.removeEventListener('touchend',end,true);root.removeEventListener('touchcancel',cancel,true);container.removeEventListener('pointerdown',mouseDown,true);root.removeEventListener('pointermove',mouseMove,true);root.removeEventListener('pointerup',mouseEnd,true);root.removeEventListener('pointercancel',cancel,true);root.removeEventListener('blur',cancel);container.removeEventListener('click',guard,true);container.removeEventListener('contextmenu',context,true);container.removeEventListener('keydown',keyboard,true);};
 }
 return {planSplit,install,cancel:()=>cancelActive()};
});
