const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const h=fs.readFileSync('ui/todo.html','utf8');
function fixture(ime=false){
 let focusCalls=0,blurCalls=0;const classes=new Set(),attrs=new Map(),buttons=['single','checklist'].map(mode=>({getAttribute:()=>mode,classList:{toggle:(_,v)=>{}}}));
 const title={value:'保留事项',focus(o){a.equal(o.preventScroll,true);focusCalls++;doc.activeElement=title;}};
 const items={value:'衣服\n袜子',blur(){blurCalls++;doc.activeElement=null;}};
 const doc={activeElement:title,querySelectorAll:()=>buttons};
 const fields={classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k)},toggleAttribute:(k,v)=>v?attrs.set(k,''):attrs.delete(k),setAttribute:(k,v)=>attrs.set(k,v)};
 const overlay={classList:{contains:k=>k==='todo-ime-visible'&&ime}};
 const src=h.slice(h.indexOf('function defaultTodoChecklistTitle(date = new Date()) {'),h.indexOf('function openTodoCreateComposer(mode) {'));
 const run=new Function('document','todoCreateTitle','todoCreateItems','todoCreateChecklistFields','todoCreateOverlay','let todoCreateMode="single";'+src+';return setTodoCreateMode;')(doc,title,items,fields,overlay);
 return {run,doc,title,items,classes,attrs,calls:()=>[focusCalls,blurCalls]};
}
test('natural grid height and bottom anchor, no fixed maximum on checklist',()=>{
 a.match(h,/\.todo-create-overlay\s*\{[^}]*align-items:flex-end/);
 a.match(h,/\.todo-create-sheet\s*\{[^}]*overflow-anchor:none/);
 a.match(h,/\.todo-create-checklist-fields\s*\{[^}]*grid-template-rows:0fr[^}]*360ms cubic-bezier\(\.20,\.80,\.20,1\)/);
 a.match(h,/\.todo-create-checklist-fields\.active\s*\{[^}]*grid-template-rows:1fr/);
 a.match(h,/\.todo-create-checklist-inner\s*\{[^}]*min-height:0[^}]*overflow:hidden/);
 a.match(h,/prefers-reduced-motion:reduce\)\s*\{\s*\.todo-create-checklist-fields\s*\{\s*transition:none/);
 a.equal(h,fs.readFileSync('android/app/src/main/assets/todo.html','utf8'));
});
test('real mode handler preserves draft and focus through rapid reversals',()=>{
 const f=fixture();for(let i=0;i<6;i++){f.run('checklist');a.ok(f.classes.has('active'));a.ok(!f.attrs.has('inert'));f.run('single');a.ok(!f.classes.has('active'));a.ok(f.attrs.has('inert'));}
 a.equal(f.attrs.get('aria-hidden'),'true');a.equal(f.title.value,'保留事项');a.equal(f.items.value,'衣服\n袜子');a.equal(f.doc.activeElement,f.title);a.deepEqual(f.calls(),[0,0]);
});
test('collapse focused textarea transfers focus only with visible IME',()=>{
 for(const ime of [true,false]){const f=fixture(ime);f.run('checklist');f.doc.activeElement=f.items;f.run('single');a.deepEqual(f.calls(),ime?[1,0]:[0,1]);a.equal(f.attrs.get('aria-hidden'),'true');}
});
