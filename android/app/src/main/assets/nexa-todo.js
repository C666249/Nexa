/* Todo date, order and checklist rules shared by the WebView and regression tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaTodo=api;})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 function dateKey(date){
  if(!Number.isFinite(date.getTime()))return '';
  return `${String(date.getFullYear()).padStart(4,'0')}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
 }
 function scheduledDay(key){
  if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return null;
  const date=new Date(key+'T00:00:00');
  return dateKey(date)===key?date:null;
 }
 function dateForTodo(todo){return scheduledDay(todo.scheduledDate)||new Date(Number(todo.createdAt));}
 function dateKeyForTodo(todo){return dateKey(dateForTodo(todo));}
 function normalizeOrder(order){
  if(order.dateFormat==='iso')return order;
  const next={dateFormat:'iso'};
  // V1.0.34 wrote JavaScript's zero-based month into the manual-order keys.
  for(const [key,ids] of Object.entries(order)){
   const legacy=/^(\d{4})-(0\d|1[01])-(\d{2})(:(?:active|completed))?$/.exec(key);
   if(!legacy||!Array.isArray(ids))continue;
   const [,year,month,day,status='']=legacy;
   next[`${year}-${String(Number(month)+1).padStart(2,'0')}-${day}${status}`]=ids;
  }
  return next;
 }
 const statusGroup=todo=>todo.status==='completed'?'completed':'active';
 function sortDay(items,day,order){
  const rank=group=>{
   const saved=[order[day+':'+group],order[day]].find(Array.isArray)||[];
   return new Map(saved.map((id,index)=>[Number(id),index]));
  };
  const ranks={active:rank('active'),completed:rank('completed')};
  return items.sort((a,b)=>{
   const group=statusGroup(a);
   if(group!==statusGroup(b))return group==='completed'?1:-1;
   const positions=ranks[group];
   const position=todo=>positions.get(Number(todo.id))??Number.MAX_SAFE_INTEGER;
   return position(a)-position(b)||Number(b.createdAt)-Number(a.createdAt);
  });
 }
 function reorder(todos,order,{movedId,dateKey:day,beforeId,afterId}){
  const todo=todos.find(t=>Number(t.id)===movedId);
  if(!todo||!scheduledDay(day))return null;
  const oldDay=dateKeyForTodo(todo),group=statusGroup(todo);
  const others=todos.filter(t=>t!==todo&&statusGroup(t)===group&&dateKeyForTodo(t)===day);
  const ids=sortDay(others,day,order).map(t=>Number(t.id));
  const anchor=beforeId??afterId;
  const index=anchor==null?0:ids.indexOf(anchor);
  if(index<0)return null;
  ids.splice(index+(afterId!=null?1:0),0,movedId);
  const nextOrder={...order};
  if(oldDay!==day){
   for(const key of [oldDay,oldDay+':'+group]){
    if(Array.isArray(nextOrder[key]))nextOrder[key]=nextOrder[key].filter(id=>Number(id)!==movedId);
   }
  }
  nextOrder[day+':'+group]=ids;
  return {order:nextOrder,todos:oldDay===day?todos:todos.map(t=>t===todo?{...t,scheduledDate:day}:t)};
 }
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
 function mergePair(source,target,id,now){
  if(!source||!target||Number(source.id)===Number(target.id)||[source,target].some(t=>!String(t.text||'').trim()))return null;
  const existing=children(target).length?target:children(source).length?source:null;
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
  const day=dateKeyForTodo(target);
  if(day&&day!==dateKeyForTodo(parent))parent.scheduledDate=day;
  return {...parent,category:target.category||'全部',status:checklistStatus(checklist),checklistExpanded:true,checklist};
 }
 function restorePair(source,target,merged){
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
 function nativeSnapshot(todos){
  return todos.flatMap(t=>[t,...(t.checklist||[]).filter(x=>Number(x.reminderAt)>0).map(x=>({...x,status:x.done?'completed':x.status==='in-progress'?'in-progress':'todo'}))]).map(t=>({id:t.id,text:t.text,status:t.status,createdAt:t.createdAt,reminderAt:t.reminderAt||null}));
 }
 function findRecord(todos,id){
  for(const parent of todos){if(Number(parent.id)===Number(id))return {parent,record:parent};const record=(parent.checklist||[]).find(x=>Number(x.id)===Number(id));if(record)return {parent,record};}
  return null;
 }
 return {dateKey,dateForTodo,dateKeyForTodo,normalizeOrder,sortDay,reorder,advanceStatus,mergePair,restorePair,nativeSnapshot,findRecord};
});
