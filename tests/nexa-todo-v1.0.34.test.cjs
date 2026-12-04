const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../ui/todo.html'),'utf8');
const load=()=>require('../ui/nexa-todo.js');

test('merge creates two independent children, preserves metadata and does not mutate originals',()=>{
  const T=load(),source={id:1,text:'买牛奶',status:'completed',createdAt:10,category:'生活',reminderAt:900},target={id:2,text:'买面包',status:'todo',createdAt:20,category:'购物',reminderAt:950};
  const before=JSON.stringify([source,target]),merged=T.mergePair(source,target,3,1000);
  a.equal(merged.id,3);a.equal(merged.checklistExpanded,true);a.equal(merged.status,'in-progress');
  a.deepEqual(merged.checklist.map(x=>[x.id,x.text,x.done]),[[2,'买面包',false],[1,'买牛奶',true]]);
  a.equal(merged.checklist[1].category,'生活');a.equal(merged.checklist[0].reminderAt,950);
  a.equal(JSON.stringify([source,target]),before);
  const snapshot=T.nativeSnapshot([merged]);
  a.deepEqual(snapshot.filter(x=>x.reminderAt).map(x=>[x.id,x.reminderAt]),[[2,950],[1,900]]);
  a.equal(T.findRecord([merged],1).parent,merged);
  a.equal(T.findRecord([merged],1).record,merged.checklist[1]);
});

test('merge refuses self, blank titles and reused identities for a new parent',()=>{
  const T=load(),one={id:1,text:'A'},two={id:2,text:'B'};
  for(const args of [[one,one,3],[one,{...two,text:' '},3],[one,two,1]])a.equal(T.mergePair(...args),null);
  a.equal(T.mergePair({...one,status:'completed'},{...two,status:'completed'},3).status,'completed');
});

test('merge flattens checklists and keeps the destination checklist identity, day and reminders',()=>{
  const T=load(),source={id:1,text:'来源清单',status:'todo',createdAt:new Date(2026,10,20).getTime(),reminderAt:950,checklist:[{id:11,text:'A',done:false,reminderAt:999}]};
  const target={id:2,text:'目标清单',status:'completed',createdAt:new Date(2026,10,21).getTime(),scheduledDate:'2026-12-05',reminderAt:910,checklist:[{id:21,text:'B',done:true}]};
  const before=JSON.stringify([source,target]);
  const merged=T.mergePair(source,target,3);
  a.equal(merged.id,2);a.equal(merged.text,'目标清单');a.equal(merged.scheduledDate,'2026-12-05');
  a.equal(merged.status,'in-progress');a.deepEqual(merged.checklist.map(x=>x.id),[21,1,11]);
  a.ok(merged.checklist.every(x=>!x.checklist));
  a.deepEqual(T.nativeSnapshot([merged]).filter(x=>x.reminderAt).map(x=>x.id),[2,1,11]);
  merged.checklist[2].text='编辑后的 A';
  const [restoredSource,restoredTarget]=T.restorePair(source,target,merged);
  a.equal(restoredSource.checklist[0].text,'编辑后的 A');a.equal(restoredTarget.checklist[0].id,21);
  a.equal(JSON.stringify([source,target]),before);
  a.equal(T.mergePair({id:4,text:'C'},merged,5).checklist.length,4);
  const onSingle=T.mergePair(target,{id:4,text:'C',createdAt:new Date(2026,11,1).getTime()},5);
  a.equal(onSingle.id,2);a.equal(T.dateKeyForTodo(onSingle),'2026-12-01');
});

test('cross-day ordering uses visible anchors without losing hidden items or creation metadata',()=>{
  const T=load(),today='2026-12-05',old='2026-11-28';
  const source={id:1,text:'旧待办',createdAt:new Date(2026,10,28,9).getTime(),status:'todo',reminderAt:10};
  const rows=[source,{id:2,createdAt:new Date(2026,11,5,12).getTime()},{id:3,createdAt:new Date(2026,11,5,11).getTime()},{id:4,createdAt:new Date(2026,11,5,10).getTime(),status:'completed'}];
  const map={[old]:['1'],[today+':active']:[2,3],[today+':completed']:[4]};
  const moved=T.reorder(rows,map,{movedId:1,dateKey:today,beforeId:3});
  a.deepEqual(moved.order[today+':active'],[2,1,3]);a.deepEqual(moved.order[today+':completed'],[4]);
  a.deepEqual(moved.order[old],[]);a.deepEqual(moved.todos[0],{...source,scheduledDate:today});
  a.equal(source.scheduledDate,undefined);a.deepEqual(map[old],['1']);
  a.equal(T.dateKeyForTodo(moved.todos[0]),today);
  a.equal(T.reorder(rows,map,{movedId:1,dateKey:'2026-02-30'}),null);
  a.equal(T.reorder(rows,map,{movedId:1,dateKey:today,beforeId:4}),null);
  a.deepEqual(T.reorder(rows,map,{movedId:1,dateKey:today}).order[today+':active'],[1,2,3]);
  a.deepEqual(T.reorder(rows,map,{movedId:1,dateKey:'2026-11-29'}).order['2026-11-29:active'],[1]);
});

test('legacy zero-based month order keys upgrade once, without mixing adjacent months',()=>{
  const T=load(),legacy={'2026-00-02':[1],'2026-10-28:completed':[3],'2026-11-05:active':[2]};
  const normalized=T.normalizeOrder(legacy);
  a.deepEqual(normalized,{dateFormat:'iso','2026-01-02':[1],'2026-11-28:completed':[3],'2026-12-05:active':[2]});
  a.equal(T.normalizeOrder(normalized),normalized);
});

function functionText(name,end){const start=html.indexOf('function '+name+'(');a.ok(start>=0,name+' exists');return html.slice(start,html.indexOf(end,start));}
test('clear Todo search blurs and closes history without reopening it',()=>{
  const events=[],ctx={searchQuery:'milk',searchInput:{value:'milk',blur:()=>events.push('blur')},searchClear:{classList:{remove:()=>{}}},searchIcon:{style:{}},hideSearchHistory:()=>events.push('hide'),updateCounts:()=>{},render:()=>{}};
  vm.createContext(ctx);vm.runInContext(functionText('clearTodoSearch','searchInput.addEventListener(\'input\''),ctx);
  ctx.clearTodoSearch();a.equal(ctx.searchQuery,'');a.equal(ctx.searchInput.value,'');a.deepEqual(events,['blur','hide']);
});

test('system Back consumes editor, history and query before leaving Todo',()=>{
  let history=true,home=0;
  const ctx={document:{getElementById:()=>null},categoryPicker:null,topicSummaryEditing:false,recycleModal:null,calendarModal:null,currentMode:'todo',searchHistoryEl:{classList:{contains:()=>history}},editingEl:{},searchQuery:'milk',searchInput:{value:'milk'},commitEdit:()=>{ctx.editingEl=null},hideSearchHistory:()=>{history=false},clearTodoSearch:()=>{ctx.searchQuery='';ctx.searchInput.value=''},window:{NexaShell:{page:'todo',back:()=>{home++;return 'nexa-home'}}}};
  vm.createContext(ctx);vm.runInContext(functionText('handleBackPress','window.__handleSystemBack'),ctx);
  a.equal(ctx.handleBackPress(),'todo-edit');a.equal(home,0);
  a.equal(ctx.handleBackPress(),'search-history');a.equal(ctx.searchQuery,'milk');
  a.equal(ctx.handleBackPress(),'todo-search');a.equal(ctx.searchQuery,'');a.equal(home,0);
  a.equal(ctx.handleBackPress(),'nexa-home');a.equal(home,1);
});

test('committing an edited child only updates that child, including completed children',()=>{
  const child={id:11,text:'原子项',done:true},todo={id:1,text:'清单标题',checklist:[child]},row={getAttribute:()=>11};
  const text={textContent:'修改后',contentEditable:'true',classList:{remove:()=>{}},closest:s=>s==='.todo-subitem'?row:{getAttribute:()=>1}};
  let saved=0,deleted=0;
  const ctx={editingEl:text,todos:[todo],window:{getSelection:()=>({removeAllRanges:()=>{}})},saveTodos:()=>saved++,deleteTodoById:()=>deleted++,escapeHtml:x=>x};
  vm.createContext(ctx);vm.runInContext(functionText('commitEdit','// ===== Checklist todo helpers'),ctx);
  ctx.commitEdit();a.equal(child.text,'修改后');a.equal(child.done,true);a.equal(todo.text,'清单标题');a.equal(saved,1);a.equal(deleted,0);
  ctx.editingEl=text;text.textContent=' ';ctx.commitEdit();a.equal(child.text,'修改后');a.equal(text.textContent,'修改后');a.equal(deleted,0);
});

test('a failed Todo storage write rolls back a merge without deleting either source',()=>{
  const T=load(),before=[{id:1,text:'A'},{id:2,text:'B'}];let rendered=0;
  const ctx={editingEl:null,todos:before,NexaTodo:T,localStorage:{setItem:()=>{throw Error('quota')}},STORAGE_KEY:'todo_glass_data',showToast:()=>{},render:()=>rendered++};
  vm.createContext(ctx);vm.runInContext(functionText('mergeTodoPair',"document.addEventListener('nexa:todo-merge'"),ctx);
  a.equal(ctx.mergeTodoPair(1,2),false);a.equal(ctx.todos,before);a.equal(rendered,1);
});

test('a failed Space metadata write rolls back the saved Todo merge as well',()=>{
  const before=[{id:1,text:'A'},{id:2,text:'B'}],writes=[];
  const ctx={editingEl:null,todos:before,NexaTodo:load(),localStorage:{setItem:(key,value)=>writes.push(JSON.parse(value))},STORAGE_KEY:'todo_glass_data',showToast:()=>{},render:()=>{},window:{NexaWorkspace:{mergeTodoMetadata:()=>false}}};
  vm.createContext(ctx);vm.runInContext(functionText('mergeTodoPair',"document.addEventListener('nexa:todo-merge'"),ctx);
  a.equal(ctx.mergeTodoPair(1,2),false);a.equal(ctx.todos,before);a.deepEqual(writes.at(-1),before);
});
