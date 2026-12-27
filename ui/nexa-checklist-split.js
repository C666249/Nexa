/* Separate checklist child drag. No changes to the existing whole-card merge engine. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaChecklistSplit=api;
})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const numeric=x=>Number(x);
 const children=t=>Array.isArray(t?.checklist)?t.checklist:[];
 const status=xs=>xs.every(x=>x.done)?'completed':xs.some(x=>x.done)?'in-progress':'todo';
 const fail=reason=>({ok:false,reason});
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
  if(destination.kind==='standalone'&&destination.dateKey){
   const parts=String(destination.dateKey).match(/^(\d{4})-(0\d|1[01])-(\d{2})$/);
   if(!parts)return fail('日期区域已变化，未移动');
   const day=new Date(Number(parts[1]),Number(parts[2]),Number(parts[3]),12,0,0,0);
   if(day.getFullYear()!==Number(parts[1])||day.getMonth()!==Number(parts[2])||day.getDate()!==Number(parts[3]))return fail('日期区域已变化，未移动');
   const old=new Date(to.createdAt);
   if(old.getFullYear()!==day.getFullYear()||old.getMonth()!==day.getMonth()||old.getDate()!==day.getDate())to.createdAt=day.getTime();
  }
  const next=records.map(t=>t===source?from:t===existing?to:t);
  if(!existing)next.push(to);
  return {ok:true,records:next,sourceBefore:source,sourceAfter:from,targetBefore:existing,targetAfter:to,childId};
 }
 let cleanup=null,cancelActive=()=>false;
 function install(container,commit,keyboardChoice){
  if(cleanup)cleanup();if(!container)return;
  const HOLD=330,SLOP=9,DURATION=340;
  const reduced=()=>root.NexaMotion?.reduced?.()||false;
  let state=null,timer=0,ghost=null,hover=null,marker=null,scrollRaf=0,suppressUntil=0,landing=null,animations=[],oldOverflow=new Map();
  const stopTimer=()=>{clearTimeout(timer);timer=0;};
  const removeTargets=()=>{hover?.classList.remove('nexa-split-target');hover=null;marker?.remove();marker=null;cancelAnimationFrame(scrollRaf);scrollRaf=0;};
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
   s.dragging=true;s.cards=[...container.querySelectorAll('.todo-item[data-id]')];const r=s.row.getBoundingClientRect();
   s.offsetX=s.startX-r.left;s.offsetY=s.startY-r.top;
   s.row.classList.remove('nexa-split-ready');s.row.classList.add('nexa-split-source');
   // Real child clone keeps its semantic appearance, never intercepts input.
   ghost=s.row.cloneNode(true);ghost.classList.remove('nexa-split-source','nexa-split-ready');ghost.classList.add('nexa-split-ghost');
   ghost.setAttribute('aria-hidden','true');ghost.inert=true;ghost.style.width=r.width+'px';ghost.style.height=r.height+'px';
   ghost.style.left=r.left+'px';ghost.style.top=r.top+'px';document.body.append(ghost);
   if(!reduced())ghost.animate([{opacity:.75},{opacity:1}],{duration:110,fill:'none'});
   document.dispatchEvent(new CustomEvent('nexa:todo-drag-start'));
   scrollRaf=requestAnimationFrame(edgeScroll);
  };
  const hitRect=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  // A card interior accepts a child; a gap is a natural standalone insertion.
  // Returning to the source is a cancellation, not a write.
  function resolveDrop(s){
   const header=document.querySelector('.sticky-header')?.getBoundingClientRect(),nav=document.getElementById('nexaNav')?.getBoundingClientRect();
   if(s.x<0||s.x>innerWidth||s.y<(header?.bottom||0)||s.y>=(nav?.top||innerHeight))return null;
   if(hitRect(s.parent.getBoundingClientRect(),s.x,s.y))return null;
   // Only read the closest one or two cards per move, not all 500+ records.
   const cards=s.cards||[],rect=container.getBoundingClientRect();
   if(s.x<rect.left||s.x>rect.right||s.y<rect.top||s.y>rect.bottom)return null;
   let lo=0,hi=cards.length;
   while(lo<hi){const mid=(lo+hi)>>>1;if(cards[mid].getBoundingClientRect().bottom<s.y)lo=mid+1;else hi=mid;}
   const rows=cards.slice(Math.max(0,lo-1),lo+2).map(el=>{const r=el.getBoundingClientRect();return {el,top:r.top,bottom:r.bottom,left:r.left,right:r.right};});
   const next=root.NexaMotion?.findTodoMergeTarget?.(rows.filter(r=>r.el!==s.parent&&r.el.classList.contains('has-checklist')),s.y,s.x);
   if(next)return {kind:'list',id:Number(next.el.dataset.id),node:next.el};
   const near=rows.reduce((best,r)=>{
    const dist=Math.min(Math.abs(s.y-r.top),Math.abs(s.y-r.bottom));
    return !best||dist<best.dist?{r,dist}:best;
   },null)?.r;
   if(!near)return null;
   const before=Math.abs(s.y-near.top)<=Math.abs(s.y-near.bottom);
   return {kind:'standalone',dateKey:near.el.dataset.dateKey,anchorId:Number(near.el.dataset.id),before,node:near.el,lineY:before?near.top:near.bottom,lineLeft:near.left,lineWidth:near.right-near.left};
  }
  function edgeScroll(){
   if(!state?.dragging)return;
   const top=document.querySelector('.sticky-header')?.getBoundingClientRect().bottom||0,bottom=document.getElementById('nexaNav')?.getBoundingClientRect().top||innerHeight;
   if(state.y>=top&&state.y<bottom){
    const v=root.NexaMotion?.todoEdgeScrollVelocity?.(state.y,top,bottom,64,.55)||0;
    if(v){window.scrollBy(0,v*16);updateDrop();}
   }
   scrollRaf=requestAnimationFrame(edgeScroll);
  }
  function updateDrop(){
   const s=state;if(!s?.dragging)return;
   const drop=resolveDrop(s),next=drop?.kind==='list'?drop.node:null;
   if(hover!==next){hover?.classList.remove('nexa-split-target');hover=next;hover?.classList.add('nexa-split-target');}
   if(drop?.kind==='standalone'){
    if(!marker){marker=document.createElement('div');marker.className='nexa-split-insertion';marker.setAttribute('aria-hidden','true');document.body.append(marker);}
    marker.style.left=drop.lineLeft+'px';marker.style.top=drop.lineY+'px';marker.style.width=drop.lineWidth+'px';
   }else{marker?.remove();marker=null;}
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
   const proxy=ghost;ghost=null;const fallback=(hover||marker||s.row).getBoundingClientRect();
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
