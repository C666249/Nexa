const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const h=fs.readFileSync('ui/todo.html','utf8'),src=fs.readFileSync('ui/nexa-motion.js','utf8');
test('release flight geometry is continuous and distance-adaptive',()=>{
 const from={left:20,top:400,width:300},to={left:24,top:100,width:296};
 const p=m.todoLandingPlan(from,to);
 a.equal(p.dx,4);a.equal(p.dy,-300);a.equal(p.startScale,300/296);
 a.ok(p.duration>m.todoLandingDuration(0));a.ok(m.todoLandingDuration(200,true)>m.todoLandingDuration(200));
 a.equal(m.todoLandingDuration(100000,true),620);
});
test('release retains proxy across one synchronous data commit, with cancellation cleanup',()=>{
 const code=src.slice(src.indexOf('  const finish=(cancelled=false,instant=false)'),src.indexOf('  const startDrag='));
 a.match(code,/proxy=clone/);a.match(code,/landingCleanup=landTodoDrag/);
 a.match(code,/if\(!cancelled\)/);a.match(code,/if\(s\.drop\)document\.dispatchEvent/);
 a.match(src,/destination\.classList\.add\('nexa-drop-hidden'\)/);
 a.match(src,/hidden\.forEach\(el=>el\.classList\.remove\('nexa-drop-hidden'\)\)/);
 a.match(h,/if\(landing\)\{landing\.id=Number\(merged\.id\)/);
 a.match(h,/else if\(!detail\.landing\)NexaMotion\.animateReflow/);
});
test('new task is prepended to durable active order, even when peers already have a custom order',()=>{
 const start=h.indexOf('function todoOrderMap()'),end=h.indexOf('function getDefaultTodos()',start);
 const run=new Function('initial', 'records', 'added', 'const TODO_ORDER_KEY="order"; let raw=JSON.stringify(initial); const localStorage={getItem:()=>raw,setItem:(k,v)=>{raw=v}}; const todos=records; const getDateKey=t=>t<100?"old":"today";'+h.slice(start,end)+'prependNewTodoOrder(added);return {map:JSON.parse(raw),order:sortTodoGroup(todos.filter(t=>t.createdAt>=100),"today").map(t=>t.id)};');
 const old={id:1,createdAt:100,status:'todo'},second={id:2,createdAt:200,status:'todo'},added={id:3,createdAt:300,status:'todo'},done={id:4,createdAt:120,status:'completed'};
 const r=run({'today:active':[1,2],'today:completed':[4],'old:active':[9]},[added,second,old,done],added);
 a.deepEqual(r.map['today:active'],[3,1,2]);a.deepEqual(r.order,[3,1,2,4]);a.deepEqual(r.map['old:active'],[9]);a.deepEqual(r.map['today:completed'],[4]);
 a.equal((h.match(/todos\.unshift\(todo\);\n  prependNewTodoOrder\(todo\);/g)||[]).length,2);
});
