const { test }=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const h=fs.readFileSync('ui/todo.html','utf8');
function runtime(){
 const work=[{id:1,status:'todo',createdAt:1},{id:2,status:'todo',createdAt:2}];
 const timers=new Map(), reflows=[], writes=[];
 let seq=0;
 const actions=h.slice(h.indexOf('function toggleTodo(id)'),h.indexOf('// Status-specific reflow keeps'));
 const filter=h.slice(h.indexOf('function filterTodos()'),h.indexOf('// ===== Render ====='));
 const globals=h.match(/^const pendingTodoTapHolds.*\nconst PENDING_TODO_TAP_GRACE_MS.*$/m)[0];
 const state={todo:false}, shell={page:'todo'};
 const run=new Function('todos','setTimeout','clearTimeout','window','reflowTodoCompletion','saveTodos','nexaSurfaceState',`
 let currentTab='pending', selectedCategory='全部', searchQuery='';
 const todoListEl={querySelector:()=>({})};
 const refreshTodoItemDOM=()=>{},updateStats=()=>{};
 ${globals}
 ${filter}
 ${actions}
 return {tap:toggleTodo,visible:()=>filterTodos().map(t=>t.id),tab:k=>{for(const id of pendingTodoTapHolds.keys())clearPendingTodoTapHold(id);currentTab=k;}};
 `)(work,(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},id=>timers.delete(id),{NexaShell:shell},(...args)=>reflows.push(args),()=>writes.push(work.map(x=>x.status)),()=>state);
 return {...run,work,reflows,timers,writes,state,shell,expire(){for(const [id,t] of [...timers]){timers.delete(id);t.fn();}}};
}
test('pending single tap saves immediately but allows a second tap on the same card',()=>{
 const x=runtime();x.tap(1);
 a.deepEqual(x.writes,[['in-progress','todo']]);a.ok(x.visible().includes(1));a.deepEqual(x.reflows,[]);
 a.equal([...x.timers.values()][0].ms,1400);
 x.tap(1);x.expire();
 a.equal(x.work[0].status,'completed');a.ok(!x.visible().includes(1));a.deepEqual(x.reflows,[[1,true]]);
});
test('timeout only updates visibility and does not mutate saved state; pending holds are per task',()=>{
 const x=runtime();x.tap(1);x.tap(2);a.equal(x.visible().length,2);x.tap(1);a.deepEqual(x.visible(),[2]);x.expire();
 a.deepEqual(x.work.map(t=>t.status),['completed','in-progress']);a.equal(x.writes.length,3);a.deepEqual(x.visible(),[]);a.deepEqual(x.reflows,[[1,true],[2,false]]);
});
test('changing tabs clears the grace; delayed expiry while on another screen never reflows that screen',()=>{
 const x=runtime();x.tap(1);x.tab('in-progress');a.deepEqual(x.visible(),[1]);x.tab('pending');a.deepEqual(x.visible(),[2]);x.expire();a.deepEqual(x.reflows,[]);
 x.tap(2);x.shell.page='notes';x.expire();a.ok(x.state.todo);a.deepEqual(x.reflows,[]);
});
