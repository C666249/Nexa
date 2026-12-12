/* App-owned tool implementations: reuse the existing persistence and merge owners. */
(function(){
 'use strict';
 const {statusLabels,own,rankSearch}=NexaAgentCore;
 const fail=s=>{throw Error(s);},PAGE=40;
 const todoById=n=>todos.find(t=>Number(t.id)===n);
 const titleOf=n=>n?String(n.title||'未命名'):'未分类';
 const pathOf=n=>n==null?'未归档':getTopicPath(n).map(titleOf).join(' / ');
 const todoRow=t=>({kind:'todo',id:Number(t.id),title:String(t.text).slice(0,300),...(Number.isFinite(Number(t.reminderAt))&&Number(t.reminderAt)>0?{reminderAt:Number(t.reminderAt)}:{}),detail:[statusLabels[t.status]||t.status,t.category||'全部',t.checklist?.length?'清单 '+t.checklist.length+' 项':''].filter(Boolean).join(' · ')});
 const noteRow=n=>({kind:'note',id:Number(n.id),title:titleOf(n).slice(0,300),detail:pathOf(n.topicId).slice(0,300)});
 const topicRow=t=>({kind:'topic',id:Number(t.id),title:titleOf(t).slice(0,300),detail:pathOf(t.id).slice(0,300)});
 const candidates=(items,row,fields,q)=>rankSearch(items.map(t=>({row:row(t),fields:fields(t)})),q);
 function requireTodo(n){const t=todoById(n);if(!t)fail('待办已不存在');return t;}
 function requireNote(n){const t=getNoteById(n);if(!t)fail('笔记已不存在');return t;}
 function requireTopic(n){if(n===null)return null;const t=getTopicById(n);if(!t)fail('主题已不存在');return t;}
 function refreshTodo(){saveTodos();if(window.NexaShell?.page==='todo'){render();updateStats();}}
 function refreshNotes(){saveNotes();if(window.NexaShell?.page==='notes')renderNoteList();}
 function nextTodoId(){let max=Date.now();for(const t of todos){max=Math.max(max,Number(t.id)||0);for(const c of t.checklist||[])max=Math.max(max,Number(c.id)||0);}return max+1;}
 function isPartial(t){const p=checklistProgress(t);return p.done>0&&p.done<p.total;}
 function read(name,a){
  let rows=[];
  if(name==='note_activity'){const stats=NexaAgentActivity.summarize(localStorage,a.period,notes);rows=stats.entries.filter(e=>e.available).map(e=>noteRow(requireNote(e.id)));return {ok:true,stats,rows,total:rows.length,next_offset:null};}
  if(name==='todo_stats'){const counts=new Map();for(const t of todos){const label=a.group==='status'?(statusLabels[t.status]||'其他'):(t.category||'全部');counts.set(label,(counts.get(label)||0)+1);}const data=[...counts].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value).slice(0,30);return {ok:true,stats:{group:a.group,total:todos.length,data},rows:[],total:todos.length,next_offset:null};}
  if(name==='read_note'){const n=requireNote(a.id),body=noteSearchPlainText(n.content);return {ok:true,title:titleOf(n),content:body.slice(0,12000),truncated:body.length>12000,rows:[noteRow(n)],total:1,next_offset:null};}
  if(name==='search_todos'){
   const todayKey=getDateKey(Date.now());
   rows=candidates(todos.filter(t=>(a.status==='all'||(a.status==='pending'?t.status!=='completed':t.status===a.status))&&(!a.category||t.category===a.category)&&(!a.today||getDateKey(t.createdAt)===todayKey)),todoRow,t=>[t.text,...(t.checklist||[]).map(c=>c.text)],a.query);
  }else if(name==='search_notes'){
   rows=candidates(notes.filter(n=>!own(a,'topic_id')||(a.topic_id===null?n.topicId==null:Number(n.topicId)===a.topic_id)),noteRow,n=>[n.title,...(a.query?String(n.content||'').match(/[^<>\n]{1,500}/g)||[]:[])],a.query);
  }else if(name==='list_topics'){rows=candidates(noteTopics,topicRow,t=>[t.title,pathOf(t.id)],a.query);}
  else fail('未知查询');
  return {ok:true,total:rows.length,rows:rows.slice(a.offset,a.offset+PAGE),next_offset:a.offset+PAGE<rows.length?a.offset+PAGE:null};
 }
 function resolveRecord(kind,id){
  if(kind==='todo')return todoRow(requireTodo(id));
  if(kind==='note')return noteRow(requireNote(id));
  if(kind==='topic')return topicRow(requireTopic(id));
  fail('目标类型无效');
 }
 function resolveOpen(a){
  const records=[];
  if(a.kind==='all'||a.kind==='todo')records.push(...todos.map(t=>({row:todoRow(t),fields:[t.text]})));
  if(a.kind==='all'||a.kind==='note')records.push(...notes.map(n=>({row:noteRow(n),fields:[n.title]})));
  if(a.kind==='all'||a.kind==='topic')records.push(...noteTopics.map(t=>({row:topicRow(t),fields:[t.title,pathOf(t.id)]})));
  const rows=rankSearch(records,a.query),exact=rows.filter(r=>r.match?.mode==='exact');
  const found=exact.length?exact:rows;
  return {ok:true,exact:exact.length===1,total:found.length,rows:found.slice(0,40)};
 }
 function prepare(name,a){
  let summary='',rows=[],guard=[];
  if(name==='create_todo'){summary='创建待办：'+a.text+'\n分类：'+a.category+(a.items?'\n子项：\n'+a.items.map(x=>'• '+x).join('\n'):'');}
  else if(name==='create_note'){const t=requireTopic(a.topic_id);summary='创建笔记：'+a.title+'\n主题：'+pathOf(a.topic_id)+(a.content?'\n正文：\n'+a.content:'');guard=[t];}
  else if(name==='create_topic'){const t=requireTopic(a.parent_id);summary='创建主题：'+a.title+'\n上级：'+(t?pathOf(t.id):'根目录');guard=[t];}
  else if(name==='delete_todo'){const t=requireTodo(a.id);rows=[todoRow(t)];guard=[t];summary='将「'+t.text+'」移入待办回收站。';}
  else if(name==='delete_note'){const n=requireNote(a.id);rows=[noteRow(n)];guard=[n];summary='删除笔记「'+titleOf(n)+'」。沿用原有短时撤销机制，撤销窗口结束后将清理附件。';}
  else if(name==='merge_todos'){
   const source=requireTodo(a.source_id),target=requireTodo(a.target_id),p=window.NexaMotion?.mergeTodoPairData(source,target,nextTodoId());
   if(!p)fail('无法合并：请检查提醒或清单状态');
   summary='将「'+source.text+'」合并到「'+target.text+'」。合并后包含 '+p.checklist.length+' 个子项。';rows=[todoRow(source),todoRow(target)];guard=[source,target];
  }else if(name==='move_note'){const n=requireNote(a.note_id),t=requireTopic(a.topic_id);summary='移动「'+titleOf(n)+'」\n从 '+pathOf(n.topicId)+' → '+pathOf(a.topic_id);rows=[noteRow(n)];guard=[n,t];}
  else if(name==='set_todo_status'||name==='set_todo_category'){
   const records=a.ids.map(requireTodo);guard=records;rows=records.map(todoRow);
   if(name==='set_todo_status'){
    if(a.status==='in-progress'&&records.some(t=>t.checklist?.length&&!isPartial(t)))fail('清单的进行中由实际子项完成情况决定。不能凭空勾选子项。');
    summary='将 '+records.length+' 条待办设为「'+statusLabels[a.status]+'」'+(records.some(t=>t.checklist?.length)&&a.status!=='in-progress'?'；清单子项将同步全部勾选或取消勾选。':'');
   }else summary='将 '+records.length+' 条待办分类改为「'+a.category+'」。';
  }else if(name==='rename_todo'){const t=requireTodo(a.id);guard=[t];rows=[todoRow(t)];summary='将「'+t.text+'」改名为「'+a.text+'」。';}
  else if(name==='set_reminder'){const t=requireTodo(a.id),time=parseReminderTimeSpec(a.time,Date.now());if(time.status!=='ok')fail(time.message||'提醒时间不明确');guard=[t];rows=[todoRow(t)];summary='为「'+t.text+'」设置提醒：'+time.label;}
  else fail('不支持的写入');
  return {summary,rows,guard:JSON.stringify(guard)};
 }
 function execute(name,a){
  let rows=[],message='';
  if(name==='create_todo'){
   let seq=nextTodoId();const t={id:seq++,text:a.text,category:a.category,status:'todo',createdAt:a.plannedAt??Date.now()};
   if(a.items){t.checklist=a.items.map(text=>({id:seq++,text,done:false}));t.checklistExpanded=true;}
   todos.unshift(t);prependNewTodoOrder(t);refreshTodo();rows=[{...todoRow(t),items:(t.checklist||[]).map(x=>String(x.text))}];message='已创建待办';
  }else if(name==='create_note'){
   const n=normalizeNoteRecord({id:nextNoteEntityId(),title:a.title,content:a.content?'<div>'+escapeHtml(a.content).replace(/\n/g,'<br>')+'</div>':'',topicId:a.topic_id,createdAt:Date.now(),updatedAt:Date.now()});
   notes.push(n);refreshNotes();rows=[noteRow(n)];message='已创建笔记';
  }else if(name==='create_topic'){
   const t=createTopic(a.title,a.parent_id);if(window.NexaShell?.page==='notes')renderNoteList();rows=[topicRow(t)];message='已创建主题';
  }else if(name==='delete_todo'){
   const t=requireTodo(a.id),row=todoRow(t);deleteTodoById(a.id,{immediate:true,silent:true});
   const persisted=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]'),recycled=JSON.parse(localStorage.getItem(RECYCLE_KEY)||'[]');
   if(todoById(a.id)||persisted.some(x=>Number(x.id)===a.id)||!recycled.some(x=>Number(x.id)===a.id))fail('未确认待办已移入回收站');
   rows=[{...row,deleted:true,detail:'可在待办回收站恢复'}];message='已删除待办';
  }else if(name==='delete_note'){
   const n=requireNote(a.id),row=noteRow(n);deleteNoteFromList(a.id,{immediate:true,skipMotion:true});
   const persisted=JSON.parse(localStorage.getItem(NOTE_DOCS_KEY)||'[]');if(getNoteById(a.id)||persisted.some(x=>Number(x.id)===a.id))fail('未确认笔记已删除');
   rows=[{...row,deleted:true,detail:'已删除 · 原有短时撤销窗口'}];message='已删除笔记';
  }else if(name==='merge_todos'){
   const landing={};if(!mergeStableTodoPair(a.source_id,a.target_id,landing))fail('合并未完成，原有数据保留');
   const t=requireTodo(Number(landing.id));rows=[todoRow(t)];message='已合并待办';
  }else if(name==='move_note'){
   if(!moveNoteToTopic(a.note_id,a.topic_id))fail('移动失败');if(window.NexaShell?.page==='notes')renderNoteList();rows=[noteRow(requireNote(a.note_id))];message='已移动笔记';
  }else if(name==='set_todo_status'||name==='set_todo_category'){
   const records=a.ids.map(requireTodo);
   for(const t of records){
    if(name==='set_todo_category')t.category=a.category;
    else if(t.checklist?.length){if(a.status!=='in-progress')t.checklist.forEach(c=>{c.done=a.status==='completed';});syncChecklistStatus(t);}
    else t.status=a.status;
   }
   refreshTodo();rows=records.map(todoRow);message='已更新 '+records.length+' 条待办';
  }else if(name==='rename_todo'){
   const t=requireTodo(a.id);t.text=a.text;refreshTodo();rows=[todoRow(t)];message='已重命名待办';
  }else if(name==='set_reminder'){
   const t=requireTodo(a.id),time=parseReminderTimeSpec(a.time,Date.now());if(time.status!=='ok')fail(time.message);
   const result=applyAiTodoReminder(t,time.timestamp);if(!result.saved)fail(result.message||'提醒未保存');
   rows=[todoRow(t)];if(!result.ok||result.nativeResult!=='ok'||window.AndroidBridge?.verifyAgentReminder?.(String(a.id),String(time.timestamp))!==true)return {ok:false,message:'提醒已保存，但原生调度失败，请检查权限。',rows};
   message='已设置提醒 · '+result.label;
  }else fail('未知写入');
  return {ok:true,message,rows};
 }
 function activeReminders(){
  try{const ids=JSON.parse(window.AndroidBridge?.getAgentVisibleReminderIds?.()||'[]');if(!Array.isArray(ids))return [];
   return ids.slice(0,12).map(Number).filter(Number.isSafeInteger).map(todoById).filter(Boolean).map(todoRow);
  }catch(_){return [];}
 }
 window.NexaAgentHost={read,prepare,execute,resolveOpen,resolveRecord,activeReminders};
})();
