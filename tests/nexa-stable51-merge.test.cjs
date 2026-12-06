const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const src=fs.readFileSync('ui/nexa-motion.js','utf8');
const h=fs.readFileSync('ui/todo.html','utf8');
const w=fs.readFileSync('ui/nexa-workspace.js','utf8');
const task=(id,text,status='todo',extra={})=>({id,text,status,createdAt:1000+id,category:'全部',...extra});
test('merge two tasks without losing IDs, completion or source data',()=>{
 const s=task(1,'A','completed'),t=task(2,'B');const raw=JSON.stringify([s,t]);
 const v=m.mergeTodoPairData(s,t,9,100);
 a.equal(v.id,9);a.equal(v.createdAt,t.createdAt);a.equal(v.status,'in-progress');
 a.deepEqual(v.checklist.map(x=>[x.id,x.done]),[[2,false],[1,true]]);
 a.equal(JSON.stringify([s,t]),raw);
 a.deepEqual(m.restoreTodoPairData(s,t,v).map(x=>[x.id,x.text,x.status]),[[1,'A','completed'],[2,'B','todo']]);
});
test('existing checklist is retained and additional item is appended',()=>{
 const t=task(2,'List','todo',{checklist:[{id:3,text:'child',done:false}]});
 const v=m.mergeTodoPairData(task(1,'A'),t,9);
 a.equal(v.id,2);a.deepEqual(v.checklist.map(x=>x.id),[3,1]);
});
test('do not silently lose native reminders or duplicate child IDs',()=>{
 a.equal(m.mergeTodoPairData(task(1,'A','todo',{reminderAt:12345}),task(2,'B'),9),null);
 const t=task(2,'List','todo',{checklist:[{id:1,text:'child',done:false}]});
 a.equal(m.mergeTodoPairData(task(1,'A'),t,9),null);
});
test('center dwell merge and gap reorder are separate release paths, metadata and undo are present',()=>{
 a.match(src,/s\.armed=true/);a.match(src,/\},280\)/);
 a.match(src,/nexa:todo-merge/);a.match(src,/if\(s\.drop\)document\.dispatchEvent/);
 a.match(h,/showUndoToast\(\{kind:'todo-merge'/);a.match(h,/mergeTodoMetadata/);a.match(w,/function mergeTodoMetadata/);
});
