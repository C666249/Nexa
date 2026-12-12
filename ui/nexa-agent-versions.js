/* Local history. Each entry owns only the records changed by one confirmed tool.
 * No replay from the conversation archive and no full-database rollback. */
(function(root){
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x));
 // Property ordering and absent optional empty fields are not business edits.
 function stable(v){if(Array.isArray(v))return v.map(stable);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));return v;}
 const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
 const key='nexa_agent_versions_v1';
 function journal(adapter){
  let entries=[],blocked=false;
  try{
   entries=JSON.parse(adapter.load()||'[]');
   if(!Array.isArray(entries)||entries.some(e=>!e?.id||!Array.isArray(e.changes)))throw Error();
  }catch(_){blocked=true;entries=[];}
  function save(next){
   if(blocked)throw Error('历史记录异常，已保留原文件');
   let raw=JSON.stringify(next);
   while(next.length>1&&raw.length>1500000){next.pop();raw=JSON.stringify(next);}
   if(raw.length>1500000||!adapter.save(raw))throw Error('版本历史保存失败');
   entries=next;
  }
  function add(label,changes,extra={}){
   if(!changes.length)return null;
   const e={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),at:Date.now(),label,changes:copy(changes),...extra};
   save([e,...entries.slice(0,99)]);return e;
  }
  return {add,list:()=>entries.slice(),blocked:()=>blocked,clear:()=>save([]),
   mark:id=>save(entries.map(e=>e.id===id?{...e,undone:true}:e)),
   markMany:ids=>{const set=new Set(ids);save(entries.map(e=>set.has(e.id)?{...e,undone:true}:e));}};
 }
 function create(warn){
  const bridge=root.AndroidBridge;
  const store=journal({load:()=>bridge?.loadAgentVersions?bridge.loadAgentVersions():localStorage.getItem(key),
   save:s=>{if(bridge?.saveAgentVersions)return bridge.saveAgentVersions(s);localStorage.setItem(key,s);return true;}});
  function log(...args){try{return store.add(...args);}catch(e){warn('数据已变更，但'+e.message);return null;}}
  function changed(file,before,after){
   if([before,after].some(s=>NexaAgentMemory.secret(s)))return;
   log('编辑 '+file,[{kind:'memory',id:file,before,after}]);
  }
  function write(plan,fn){
   const kind=plan.name.endsWith('_note')?'note':plan.name.endsWith('_topic')?'topic':'todo';
   const ids=[plan.args.id,plan.args.note_id,plan.args.source_id,plan.args.target_id,...(plan.args.ids||[])].filter(Number.isSafeInteger);
   const pre=ids.map(id=>snapshot(kind,id)),result=fn();
   for(const r of result.rows||[])if(!ids.includes(r.id))pre.push({kind,id:r.id,value:null,index:-1});
   const changes=[];
   for(const prev of pre){
    const {id}=prev,after=snapshot(kind,id).value;
    verify(kind,id,after);
    if(!same(prev.value,after))changes.push({kind,id,before:prev.value,after,index:prev.index});
   }
   if(plan.name==='delete_todo')changes.push({kind:'bin',id:ids[0],before:null,after:snapshot('bin',ids[0]).value});
   const attachment=plan.name==='delete_note'&&pre.some(p=>extractNoteImageNames(p.value?.content).length||extractNoteFileNames(p.value?.content).length);
   const extra=attachment?{locked:'带附件的删除仅支持原有短时撤销'}:{};
   if(result.ok===true&&plan.operationId){
    extra.operationId=plan.operationId;extra.operationName=plan.name;
   }
   const v=log(result.ok?result.message:'部分写入 · '+result.message,changes,extra);
   if(v)result.versionId=v.id;
   return result;
  }
  function undo(id,memory){
   const e=store.list().find(x=>x.id===id);
   if(!e||e.undone||e.locked)throw Error(e?.locked||'该操作已撤销或不存在');
   const changes=e.changes;
   if(changes[0]?.kind==='memory'){
    const c=changes[0];if(memory.snapshot().docs[c.id]!==c.after)throw Error('文件已有更新，请在版本历史中预览后恢复');
    memory.edit(c.id,c.before);
    if(memory.snapshot().docs[c.id]!==c.before)throw Error('记忆恢复未通过回读核验');
   }else{
    guard(changes);
    apply(changes);
   }
   let marked=true;try{store.mark(id);}catch(_){marked=false;warn('数据已恢复，历史标记保存失败');}
   // Persisted record verification, not a successful click, is the undo receipt.
   return {ok:true,marked,count:changes.filter(c=>c.kind!=='bin').length,message:marked?'已撤销 · 本地数据已核验':'数据已恢复 · 历史标记保存失败，请勿重复操作'};
  }
  // A recent native creation batch is identified by the actual version journal, not titles or model guesses.
  function creationBatch(w){
   if(!w?.native||!w.fusion||!w.approved||w.phase!=='done'||w.inflight||!Array.isArray(w.receipts)||!w.receipts.length||w.receipts.length!==w.expected||w.done?.length!==w.steps?.length)throw Error('最近任务尚未完整核验，不能批量撤销');
   const entries=store.list().slice(0,w.receipts.length).reverse(),groups=new Map();
   if(entries.length!==w.receipts.length)throw Error('操作历史不完整');
   for(let i=0;i<entries.length;i++){
    const e=entries[i],r=w.receipts[i],c=e.changes?.[0],saved=r.changes?.[0];
    if(!e||e.undone||e.locked||e.id!==r.versionId||e.operationId!==w.id+'/'+i||e.operationName!==r.name||
       !['create_todo','set_reminder'].includes(r.name)||e.changes.length!==1||r.changes.length!==1||c.kind!=='todo'||c.id!==saved?.id||!Number.isSafeInteger(c.id)||!same(canonical('todo',c.after),canonical('todo',saved.after)))
     throw Error('最近任务与真实版本历史不一致，未撤销');
    if(r.name==='create_todo'){
     if(c.before!==null||!c.after||groups.has(c.id))throw Error('创建证据不完整');
     groups.set(c.id,{id:c.id,title:c.after.text,change:copy(c),entries:[e.id]});
    }else{
     const g=groups.get(c.id);
     if(!g||g.entries.length!==1||!same(canonical('todo',g.change.after),canonical('todo',c.before))||!c.after?.reminderAt||c.after.reminderAt!==saved.alarm)throw Error('提醒与创建记录不一致');
     g.change.after=copy(c.after);g.entries.push(e.id);
    }
   }
   const rows=[...groups.values()];if(!rows.length||rows.length!==w.steps.length)throw Error('撤销范围不完整');
   guard(rows.map(g=>g.change));
   return rows;
  }
  function previewCreationUndo(w){
   return creationBatch(w).map(g=>({id:g.id,title:g.title,reminderAt:g.change.after?.reminderAt||null,versions:g.entries.slice()}));
  }
  function undoCreationBatch(w,preview,ids){
   const groups=creationBatch(w),current=groups.map(g=>({id:g.id,title:g.title,reminderAt:g.change.after?.reminderAt||null,versions:g.entries.slice()}));
   if(!same(current,preview)||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!groups.some(g=>g.id===id)))throw Error('确认范围已变化，未撤销');
   const chosen=groups.filter(g=>ids.includes(g.id)),changes=chosen.map(g=>g.change);
   guard(changes);apply(changes);
   let marked=true;try{store.markMany(chosen.flatMap(g=>g.entries));}catch(_){marked=false;warn('数据已恢复，历史标记保存失败');}
   return {ok:true,marked,count:chosen.length,rows:chosen.map(g=>({kind:'todo',id:g.id,title:g.title,deleted:true,detail:'已撤销创建'})),message:marked?'已撤销 '+chosen.length+' 条待办创建':'数据已恢复 · 历史标记保存失败，请勿重复操作'};
  }
  return {...store,changed,write,undo,previewCreationUndo,undoCreationBatch};
 }
 function records(k){
  if(k==='todo')return todos;if(k==='note')return notes;if(k==='topic')return noteTopics;if(k==='bin')return recycleBin;
  throw Error('未知记录类型');
 }
 function canonical(k,x){
  if(!x)return null;
  const v=copy(x);
  if(k==='todo'){if(!v.checklist?.length)delete v.checklist;delete v.checklistExpanded;if(v.reminderAt==null||v.reminderAt===0)delete v.reminderAt;}
  if(k==='topic')delete v.collapsed;
  return v;
 }
 function snapshot(kind,id){
  const arr=records(kind),index=arr.findIndex(r=>Number(r.id)===id);
  return {kind,id,index,value:index<0?null:copy(arr[index])};
 }
 function verify(kind,id,value){
  const k={todo:STORAGE_KEY,note:NOTE_DOCS_KEY,topic:NOTE_TOPICS_KEY,bin:RECYCLE_KEY}[kind];
  const found=JSON.parse(localStorage.getItem(k)||'[]').filter(x=>Number(x.id)===id);
  if(found.length>1||!same(canonical(kind,found[0]),canonical(kind,value)))throw Error('本地记录核验失败，请检查数据');
 }
 function guard(changes){
  for(const c of changes){
   const {kind,id,before,after}=c;
   if(!Number.isSafeInteger(id)||!same(canonical(kind,snapshot(kind,id).value),canonical(kind,after)))throw Error('目标已有后续变更，未撤销。请先撤销该目标较新的操作，或手动检查当前内容。');
   verify(kind,id,after);
   if(kind==='topic'&&!before&&(notes.some(x=>x.topicId===id)||noteTopics.some(x=>x.parentTopicId===id)))throw Error('主题下已有内容，不能撤销创建');
   if(kind==='note'&&before?.topicId!=null&&!getTopicById(before.topicId))throw Error('原主题已不存在');
   if(kind==='note'&&id===currentNoteId&&isNoteEditorVisible())throw Error('请先关闭正在编辑的笔记');
   if(kind==='todo'&&before?.reminderAt&&before.reminderAt!==after?.reminderAt&&before.reminderAt<=Date.now())throw Error('原提醒时间已过，请手动调整');
  }
 }
 function setSide(changes,side){
  for(const c of changes){
   const arr=records(c.kind),i=arr.findIndex(x=>Number(x.id)===c.id);
   if(!c[side]){if(i>=0)arr.splice(i,1);continue;}
   const v=copy(c[side]);
   if(i>=0){
    for(const field of ['checklistExpanded','collapsed'])if(field in arr[i]&&field in v)v[field]=arr[i][field];
    arr[i]=v;
   }else arr.splice(c.index<0?0:Math.min(c.index,arr.length),0,v);
  }
 }
 function persist(changes,side){
  if(changes.some(c=>c.kind==='bin'))saveRecycleBin();
  if(changes.some(c=>c.kind==='todo'))saveTodos();
  if(changes.some(c=>['topic','note'].includes(c.kind)))saveNotes();
  for(const c of changes){
   verify(c.kind,c.id,c[side]);
   if(c.kind!=='todo'||(!c.after?.reminderAt&&!c.before?.reminderAt))continue;
   const t=c[side],id=String(c.id);
   const ok=t?.reminderAt>Date.now()?root.AndroidBridge?.scheduleTodoReminder(id,t.text,t.status,String(t.reminderAt)):root.AndroidBridge?.cancelTodoReminder(id);
   if(ok!=='ok')throw Error('原生提醒同步失败');
   if(t?.reminderAt>Date.now()&&root.AndroidBridge?.verifyAgentReminder?.(id,String(t.reminderAt))!==true)throw Error('恢复提醒未通过原生回读核验');
  }
 }
 function apply(changes){
  const sorted=[...changes].sort((a,b)=>a.index-b.index);
  try{setSide(sorted,'before');persist(sorted,'before');}
  catch(e){
   try{setSide(sorted,'after');persist(sorted,'after');}catch(_){throw Error('回滚未通过核验，请检查记录和提醒权限');}
   throw e;
  }
  // A rendering exception must not undo already verified durable records.
  try{
   if(changes.some(c=>c.kind==='todo')&&root.NexaShell?.page==='todo'){render();updateStats();}
   if(changes.some(c=>['topic','note'].includes(c.kind))&&root.NexaShell?.page==='notes')renderNoteList();
  }catch(e){/* data remains durable; rebuild the affected surface on next entry. */if(typeof nexaSurfaceState==='function'){if(changes.some(c=>c.kind==='todo'))nexaSurfaceState().todo=true;if(changes.some(c=>['topic','note'].includes(c.kind)))nexaSurfaceState().notes=true;}}

 }
 const api={journal,create,verify,snapshot,canonical,guard};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaVersions=api;
})(globalThis);
