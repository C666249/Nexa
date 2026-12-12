const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const v=fs.readFileSync('ui/nexa-agent-versions.js','utf8'),j=fs.readFileSync('ui/nexa-agent.js','utf8'),m=fs.readFileSync('ui/nexa-motion.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8');
function fixture(){
 const todos=[],notes=[],noteTopics=[],recycleBin=[],map=new Map(),calls=[];let fail=false,raw='';
 const storage={getItem:k=>map.get(k)||'[]',setItem:(k,s)=>map.set(k,s)};
 const root={NexaShell:{page:'todo'},AndroidBridge:{loadAgentVersions:()=>raw,saveAgentVersions:s=>{raw=s;return true;},cancelTodoReminder:id=>{calls.push(['cancel',id]);return 'ok';},scheduleTodoReminder:()=> 'ok',verifyAgentReminder:()=>true}};
 const env={globalThis:root,todos,notes,noteTopics,recycleBin,localStorage:storage,STORAGE_KEY:'todo',NOTE_DOCS_KEY:'note',NOTE_TOPICS_KEY:'topic',RECYCLE_KEY:'bin',currentNoteId:null,isNoteEditorVisible:()=>false,getTopicById:()=>null,saveTodos:()=>{if(fail){fail=false;throw Error('save failed');}storage.setItem('todo',JSON.stringify(todos));},saveRecycleBin:()=>storage.setItem('bin',JSON.stringify(recycleBin)),saveNotes:()=>{storage.setItem('note',JSON.stringify(notes));storage.setItem('topic',JSON.stringify(noteTopics));},render:()=>calls.push('render'),updateStats:()=>{},renderNoteList:()=>{},NexaAgentMemory:{secret:()=>false}};
 const api=new Function(...Object.keys(env),v+';return globalThis.NexaVersions')(...Object.values(env));
 const store=api.create(()=>{}),write=(t)=>store.write({name:'create_todo',args:{}},()=>{todos.push(t);env.saveTodos();return {ok:true,message:'已创建待办',rows:[{id:t.id}]};});
 return {todos,notes,recycleBin,store,storage,root,write,env,calls,fail:()=>fail=true,api};
}
test('actual create receipt undo removes record in memory AND persisted storage, then marks journal',()=>{
 const f=fixture(),t={id:101,text:'洗裤子',category:'全部',status:'todo',createdAt:1};const r=f.write(t);
 f.todos[0]={createdAt:1,status:'todo',category:'全部',text:'洗裤子',id:101,checklist:[],reminderAt:null};f.env.saveTodos();
 const receipt=f.store.undo(r.versionId,{});a.equal(receipt.ok,true);a.equal(receipt.marked,true);a.equal(f.todos.length,0);a.deepEqual(JSON.parse(f.storage.getItem('todo')),[]);a.ok(f.store.list()[0].undone);a.ok(f.api.create(()=>{}).list()[0].undone);a.throws(()=>f.store.undo(r.versionId,{}));
});
test('later user changes are protected and failed persistence rolls back without false history mark',()=>{
 const f=fixture(),r=f.write({id:101,text:'原文',status:'todo'});f.todos[0].text='后来编辑';f.env.saveTodos();
 a.throws(()=>f.store.undo(r.versionId,{}));a.equal(f.todos[0].text,'后来编辑');a.ok(!f.store.list()[0].undone);
 f.todos[0].text='原文';f.env.saveTodos();f.fail();a.throws(()=>f.store.undo(r.versionId,{}));a.equal(f.todos[0].text,'原文');a.equal(JSON.parse(f.storage.getItem('todo'))[0].text,'原文');a.ok(!f.store.list()[0].undone);
});
test('delete history restores real record and removes recycled copy',()=>{
 const f=fixture(),t={id:102,text:'待办',status:'todo'};f.todos.push(t);f.env.saveTodos();
 const r=f.store.write({name:'delete_todo',args:{id:102}},()=>{f.todos.splice(0,1);f.recycleBin.push({...t,deletedAt:1});f.env.saveTodos();f.env.saveRecycleBin();return {ok:true,message:'已删除',rows:[{id:102}]};});
 const receipt=f.store.undo(r.versionId,{});a.equal(receipt.ok,true);a.deepEqual(f.todos,[t]);a.deepEqual(f.recycleBin,[]);a.deepEqual(JSON.parse(f.storage.getItem('todo')),[t]);a.deepEqual(JSON.parse(f.storage.getItem('bin')),[]);
});
test('reader confirmation and status, single-frame delete reflow, durable row identity',()=>{
 a.doesNotMatch(j,/window\.confirm\(/);a.match(j,/confirmReader\('确认'\+label/);a.match(j,/resultLine.dataset.state='error'/);a.match(j,/openVersions\(file,e.id,message\)/);
 a.match(h,/atomicTodoDelete:true/);a.match(h,/if\(!filterTodos\(\).length\)render\(\);else if\(el\)nexaSurfaceState\(\).todo=false/);
 a.match(m,/if\(before\)animateReflow\(last,container\)/);a.match(m,/data-nexa-delete-reflow=true/);a.match(m,/const sameGroup=previous&&groups.find/);
 for(const p of ['nexa-agent.js','nexa-agent-versions.js','nexa.css','todo.html','nexa-motion.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
test('deletion applies the reflow in the same callback before the next paint',async()=>{
 const source=m.slice(m.indexOf(' function curveAway('),m.indexOf(' function favoriteCurve('));const calls=[],timers=[];
 const container={dataset:{},dispatchEvent:e=>calls.push(e.type)},el={parentElement:container,classList:{remove:()=>{},add:()=>{}},animate:()=>({finished:Promise.resolve()})};
 const curve=new Function('captureFlow','animateReflow','raf2','reduced','departureTrace','ease','setTimeout','CustomEvent',source+';return curveAway')(()=>{calls.push('capture');return new Map()},()=>calls.push('reflow'),()=>calls.push('delayed'),()=>false,()=>({frames:[],duration:470}),{},fn=>timers.push(fn),class{constructor(type){this.type=type;}});
 await curve(el,()=>calls.push('remove'),{atomicTodoDelete:true});
 a.deepEqual(calls,['capture','capture','nexa:todo-delete-reflow','remove','reflow']);a.equal(container.dataset.nexaDeleteReflow,'true');
 timers.forEach(fn=>fn());a.equal(container.dataset.nexaDeleteReflow,undefined);a.equal(calls.at(-1),'nexa:todo-delete-reflow-end');
});
test('undo after scheduling refuses a false cancel success and verifies both native and local rollback',()=>{
 const f=fixture(),time=Date.now()+300000,t={id:104,text:'复习',status:'todo'};
 f.todos.push(t);f.env.saveTodos();let nativeAt=null,staleCancel=true;
 Object.assign(f.root.AndroidBridge,{
  cancelTodoReminder(){if(!staleCancel)nativeAt=null;return 'ok';},
  scheduleTodoReminder(_id,_text,_status,at){nativeAt=Number(at);return 'ok';},
  verifyAgentReminder(_id,at){return nativeAt===Number(at);},
  verifyAgentReminderAbsent(){return nativeAt===null;}
 });
 const r=f.store.write({name:'set_reminder',args:{id:104}},()=>{
  t.reminderAt=time;nativeAt=time;f.env.saveTodos();return {ok:true,message:'已设置提醒',rows:[{id:104}]};
 });
 a.throws(()=>f.store.undo(r.versionId,{}),/移除.*核验/);
 a.equal(f.todos[0].reminderAt,time);a.equal(nativeAt,time);a.ok(!f.store.list()[0].undone);
 staleCancel=false;
 a.equal(f.store.undo(r.versionId,{}).ok,true);a.equal(nativeAt,null);
 a.equal(JSON.parse(f.storage.getItem('todo'))[0].reminderAt,undefined);a.ok(f.store.list()[0].undone);
});
