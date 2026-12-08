const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const h=fs.readFileSync('ui/todo.html','utf8');
const src=fs.readFileSync('ui/nexa-motion.js','utf8');
const native=fs.readFileSync('android/app/src/main/java/com/nexa/app/NexaStableUpdater.kt','utf8');
const task=(id,text,checklist=[])=>({id,text,status:'todo',createdAt:1000+id,category:'全部',checklist});
test('merge hit covers expanded checklist body and preserves edge gaps',()=>{
 const rows=[{el:'list',top:100,bottom:340,left:20,right:320},{el:'next',top:355,bottom:430,left:20,right:320}];
 a.equal(m.findTodoMergeTarget(rows,230,160).el,'list');
 a.equal(m.findTodoMergeTarget(rows,104,160),null);
 a.equal(m.findTodoMergeTarget(rows,350,160),null);
 a.equal(m.findTodoMergeTarget(rows,230,5),null);
 a.equal(m.findTodoMergeTarget(rows,390,160).el,'next');
});
test('single-to-checklist and checklist-to-checklist retain target and all unique children',()=>{
 const t=task(10,'target',[{id:11,text:'T',done:true}]);
 const s=task(20,'source',[{id:21,text:'S',done:false},{id:22,text:'S2',done:true}]);
 const one=m.mergeTodoPairData(task(30,'single'),t,99);
 a.equal(one.id,10);a.deepEqual(one.checklist.map(x=>x.id),[11,30]);
 const both=m.mergeTodoPairData(s,t,99);
 a.equal(both.id,10);a.deepEqual(both.checklist.map(x=>[x.id,x.done]),[[11,true],[21,false],[22,true]]);
 a.equal(t.checklist.length,1);a.equal(s.checklist.length,2);
});
test('completion uses immediate FLIP with retained nodes and adaptive duration',()=>{
 a.ok(m.completionFlightDuration(500)>m.completionFlightDuration(50));
 a.equal(m.completionFlightDuration(10000),620);
 a.match(h,/render\(rows\)/);a.match(h,/motion\.animateTodoCompletion\(before,todoListEl,id/);
 const toggle=h.slice(h.indexOf('function toggleTodo(id)'),h.indexOf('// ===== DOM helpers: surgical updates'));
 a.doesNotMatch(toggle,/softSettle\(el|setTimeout\(reflowTodoRender/);
 a.match(src,/findTodoMergeTarget\(state\.mergeRows,localY,x\)/);
});
test('app-owned update surfaces are custom while Android installer still owns confirmation',()=>{
 a.doesNotMatch(native,/AlertDialog\.Builder|import androidx\.appcompat\.app\.AlertDialog/);
 a.match(native,/class NexaUpdateDialog/);a.match(native,/setDownloadProgress\(tenths\)/);
 a.match(native,/PackageInstaller\.SessionParams\.USER_ACTION_REQUIRED/);
 a.match(native,/STATUS_PENDING_USER_ACTION/);
 a.doesNotMatch(h,/var k = prompt\(/);
});
