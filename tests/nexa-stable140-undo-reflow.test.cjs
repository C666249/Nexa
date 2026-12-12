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

function creationFixture(){
 const f=fixture(),w={native:true,fusion:true,approved:true,phase:'done',id:'batch',steps:[{},{}],done:[{},{}],receipts:[],expected:4};
 for(const id of [101,102]){
  const t={id,text:'练习 '+id,status:'todo',category:'全部',createdAt:1};
  const save=(name,args,fn)=>{const operationId=w.id+'/'+w.receipts.length,r=f.store.write({name,args,operationId},()=>{fn();f.env.saveTodos();return {ok:true,message:name,rows:[{id}]};});w.receipts.push({name,versionId:r.versionId,changes:[{kind:'todo',id,after:JSON.parse(JSON.stringify(t)),...(name==='set_reminder'?{alarm:t.reminderAt}:{})}]});};
  save('create_todo',{},()=>f.todos.push(t));save('set_reminder',{id},()=>t.reminderAt=Date.now()+3600000);
 }
 return {...f,w};
}
test('recent creation batch previews exact journal and undoes selected record plus reminder without deleting unrelated data',()=>{
 const f=creationFixture(),p=f.store.previewCreationUndo(f.w);
 a.equal(p.length,2);a.equal(f.todos.length,2);
 const r=f.store.undoCreationBatch(f.w,p,[101]);
 a.equal(r.count,1);a.equal(r.marked,true);a.deepEqual(f.todos.map(x=>x.id),[102]);a.deepEqual(JSON.parse(f.storage.getItem('todo')).map(x=>x.id),[102]);
 a.ok(f.calls.some(x=>Array.isArray(x)&&x[0]==='cancel'&&x[1]==='101'));
 a.equal(f.store.list().filter(x=>x.undone).length,2);
 a.throws(()=>f.store.undoCreationBatch(f.w,p,[101]));
});
test('recent creation batch undo rejects a later edit and mismatching scope before any write',()=>{
 const f=creationFixture(),p=f.store.previewCreationUndo(f.w);
 a.throws(()=>f.store.undoCreationBatch(f.w,p,[999]));a.equal(f.todos.length,2);
 f.todos[1].text='后来修改';f.env.saveTodos();
 a.throws(()=>f.store.undoCreationBatch(f.w,p,[101,102]));a.equal(f.todos.length,2);a.equal(f.store.list().filter(x=>x.undone).length,0);
});
test('all recent creation records are removed with original version journal marking and rollback on save failure',()=>{
 const f=creationFixture(),p=f.store.previewCreationUndo(f.w);f.fail();a.throws(()=>f.store.undoCreationBatch(f.w,p,[101,102]));a.equal(f.todos.length,2);a.equal(f.store.list().filter(x=>x.undone).length,0);
 const r=f.store.undoCreationBatch(f.w,p,[101,102]);a.equal(r.count,2);a.equal(f.todos.length,0);a.equal(f.store.list().filter(x=>x.undone).length,4);
});
test('native choice and recent undo reuse original dock and do not introduce a text-confirmation parser',()=>{
 a.match(j,/choose:form=>nativeChoose\(form,token\)/);a.match(j,/choiceForm\(form,answers=>/);a.match(j,/versions\.undoCreationBatch\(w,preview,ids\)/);a.match(j,/confirmLabel:'确认撤销'/);
});
