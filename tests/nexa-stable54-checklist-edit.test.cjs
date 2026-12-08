const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const h=fs.readFileSync('ui/todo.html','utf8');
test('checklist clicks dispatch text editing, checkbox toggle and delete independently',()=>{
 const start=h.indexOf("  const subItem = e.target.closest('.todo-subitem');");
 const end=h.indexOf('  const checklistAdd',start);
 const code=h.slice(start,end);
 const run=new Function('kind',String.raw`
 const actions=[];
 const row={getAttribute:()=>11,closest:()=>({getAttribute:()=>1})};
 const entry={id:11,text:'original',done:false};
 const todos=[{id:1,checklist:[entry]}];
 const e={stopPropagation(){},target:{closest(sel){return sel==='.todo-subitem'?row:sel===kind?{}:null}}};
 const deleteChecklistItem=()=>actions.push('delete');
 const toggleChecklistItem=()=>actions.push('toggle');
 const startEdit=(el,item)=>actions.push(item===entry?'edit':'wrong');
 `+code.replace('    return;', '    return actions;')+'return actions;');
 a.deepEqual(run('.todo-subitem__text'),['edit']);
 a.deepEqual(run('.todo-subcheck'),['toggle']);
 a.deepEqual(run('.todo-subitem__delete'),['delete']);
 a.deepEqual(run('padding'),[]);
});
test('commit updates only child text, keeps completion and never deletes parent on blank',()=>{
 const start=h.indexOf('function commitEdit() {');
 const end=h.indexOf('// ===== Checklist todo helpers',start);
 const code=h.slice(start,end);
 const run=new Function('value','fail',String.raw`
 const todo={id:1,text:'parent',status:'in-progress',checklist:[{id:11,text:'original',done:true},{id:12,text:'other',done:false}]};
 const todos=[todo];let saves=0,deletes=0;
 let editingEl={textContent:value,contentEditable:'true',classList:{remove(){}},closest(sel){return {getAttribute(){return sel==='.todo-subitem'?11:1}}}};
 const el=editingEl;
 const window={getSelection(){return {removeAllRanges(){}}}};
 function persistTodosWithoutRender(){if(fail)throw Error('storage');saves++;}
 function showToast(){} function deleteTodoById(){deletes++;}
 `+code+'commitEdit();return {todo,saves,deletes,text:el.textContent};');
 const v=run('new child',false);
 a.equal(v.todo.text,'parent');a.equal(v.todo.status,'in-progress');
 a.deepEqual(v.todo.checklist,[{id:11,text:'new child',done:true},{id:12,text:'other',done:false}]);
 a.equal(v.saves,1);a.equal(v.deletes,0);
 for(const [value,fail] of [['   ',false],['new child',true]]){
  const result=run(value,fail);
  a.equal(result.todo.checklist[0].text,'original');a.equal(result.text,'original');a.equal(result.deletes,0);
 }
});
test('Android mirror matches and editing keeps the original Lab text style',()=>{
 a.equal(h,fs.readFileSync('android/app/src/main/assets/todo.html','utf8'));
 a.match(h,/\.todo-subitem__text\.editing \{/);
 a.match(h,/editingEl\.closest\('\.todo-subitem'\) && \(e\.isComposing \|\| e\.keyCode === 229\)/);
});
