const test=require('node:test'), assert=require('node:assert/strict');
const Work=require('../ui/nexa-agent-work.js'), Versions=require('../ui/nexa-agent-versions.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(name='create_todo'){
 const w=Work.make('复习计划',{title:'复习计划',steps:[{tool:name,label:'写入'}]});
 let stored='[]', rows=[], writes=0, scheduled=false;
 const store=new Map();
 global.AndroidBridge={loadAgentVersions:()=>stored,saveAgentVersions:x=>{stored=x;return true;}};
 global.todos=rows;global.STORAGE_KEY='fixture-todo';
 global.NOTE_DOCS_KEY="fixture-notes";global.NOTE_TOPICS_KEY="fixture-topics";global.RECYCLE_KEY="fixture-bin";
 global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const versions=Versions.create(()=>{});
 const args=name==='set_reminder'?{id:11,time:'延后一小时'}:{text:'完成练习',category:'全部'};
 if(name==='set_reminder')rows.push({id:11,text:'完成练习',reminderAt:50});
 store.set(STORAGE_KEY,JSON.stringify(rows));
 const flight=Work.beginWrite(w,name,'step0',args);
 const saved=clone(w);
 function run(deny=false){
  return versions.write({name,args},()=>{
   writes++;if(name==='create_todo')rows.push({id:11,text:'完成练习'});else {rows[0].reminderAt=100;scheduled=!deny;}
   store.set(STORAGE_KEY,JSON.stringify(rows));
   return {ok:!deny,message:deny?'调度未核验':'已完成',rows:[{kind:'todo',id:11,title:'完成练习'}]};
  },flight);
 }
 function recover(input=saved,entries=Versions.create(()=>{}).list()){
  return Work.reconcileWrite(input,{entries,snapshot:Versions.snapshot,verify:Versions.verify,
   canonical:Versions.canonical,resolve:(kind,id)=>{const live=Versions.snapshot(kind,id).value;return {kind,id,title:live.text,reminderAt:live.reminderAt,rev:'live-revision'};},verifyAlarm:(id,alarm)=>scheduled&&id===11&&alarm===100});
 }
 return {w,flight,saved,rows,run,recover,writes:()=>writes,store};
}

test('durable receipt reopens a committed Work step without submitting it twice',()=>{
 const f=fixture();f.run();
 const receipt=f.recover();
 assert.equal(receipt.key,'step0');assert.equal(receipt.rows[0].id,11);
 assert.equal(f.saved.inflight,null);assert.equal(f.saved.receipts.length,1);
 assert.equal(f.writes(),1);assert.equal(f.recover(),null);
});

test('partial write or uncorrelated legacy marker never retries, including reminders',()=>{
 const f=fixture('set_reminder');f.run(true);
 assert.throws(()=>f.recover(),/未自动重放/);
 assert.equal(f.writes(),1);
 assert.throws(()=>f.recover({...f.saved,inflight:'step0'}),/未自动重放/);
 assert.equal(f.writes(),1);
});

test('alarm recovery verifies the exact original timestamp, never recomputes a relative offset',()=>{
 const f=fixture('set_reminder');f.run();
 const receipt=f.recover();
 assert.equal(receipt.changes[0].alarm,100);
 assert.equal(receipt.rows[0].reminderAt,100);assert.equal(receipt.rows[0].rev,'live-revision');
 assert.equal(f.writes(),1);
});

test('readback drift, undone and ambiguous receipts keep Work pending',()=>{
 const f=fixture();f.run();
 const entries=Versions.create(()=>{}).list();
 for(const rejected of [[entries[0],entries[0]],[{...entries[0],undone:true}],[]]){
  assert.throws(()=>f.recover(clone(f.saved),rejected),/未自动重放/);
 }
 f.rows[0].text='手动改过';
 assert.throws(()=>f.recover(),/发生变化/);assert.equal(f.saved.receipts.length,0);
 assert.equal(f.writes(),1);
});
