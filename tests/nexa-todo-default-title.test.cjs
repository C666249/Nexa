const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const h=fs.readFileSync('ui/todo.html','utf8');
function extract(name,next){return h.slice(h.indexOf('function '+name+'('),h.indexOf('function '+next+'('))}
test('checklist fallback title uses local date and period; title only fallback for checklist',()=>{
 const src=extract('defaultTodoChecklistTitle','setTodoCreateMode');
 const f=new Function(src+';return defaultTodoChecklistTitle;')();
 for(const [hour,name] of [[0,'早'],[11,'早'],[12,'中'],[17,'中'],[18,'晚'],[23,'晚']])a.equal(f(new Date(2026,11,27,hour,0)), '12.27'+name);
 a.equal(f(new Date(2027,0,1,8,0)),'1.1早');
});
function run(mode,input,items,placeholder='12.27晚'){
 const todos=[],toasts=[],order=[],saves=[],focus=[];
 const title={value:input,placeholder,focus:()=>focus.push('title')};
 const children={value:items,focus:()=>focus.push('items')};
 const src=h.slice(h.indexOf('function submitTodoCreate()'),h.indexOf("document.querySelectorAll('[data-todo-create-mode]').forEach(function(btn) {",h.indexOf('function submitTodoCreate()')));
 const f=new Function('todoCreateTitle','todoCreateItems','todoCreateMode','todos','showToast','prependNewTodoOrder','saveTodos','closeTodoCreateComposer','render','syncChecklistStatus','requestAnimationFrame',
 "let todoCreateSelectedCategory='全部',todoCreateReminderAt=null;const todoCreateReminderCurtainIsOpen=()=>false;"+src+";return submitTodoCreate;")
 (title,children,mode,todos,x=>toasts.push(x),x=>order.push(x.id),()=>saves.push(1),()=>{},()=>{},()=>{},()=>{});
 f();return {todos,toasts,saves,focus};
}
test('real submit accepts blank checklist title from visible hint and retains typed titles; never allows blank single nor empty checklist',()=>{
 let x=run('checklist','','一\n二');a.equal(x.todos[0].text,'12.27晚');a.deepEqual(x.todos[0].checklist.map(y=>y.text),['一','二']);a.equal(x.saves.length,1);
 x=run('checklist','  自己标题  ','一');a.equal(x.todos[0].text,'自己标题');
 x=run('single','','');a.equal(x.todos.length,0);a.deepEqual(x.focus,['title']);
 x=run('checklist','','\n ');a.equal(x.todos.length,0);a.deepEqual(x.focus,['items']);
});
