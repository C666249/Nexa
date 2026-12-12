const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa-agent-work.css','utf8');
test('chat reader goes directly back, workspace remains hierarchical, editing and history keep origin',()=>{
 const source=j.slice(j.indexOf(' function readerGoBack('),j.indexOf(' function openMemoryHome('));
 const calls=[];
 const f=new Function('closeReaderConfirm','closeReader','openDrawer','openMemoryDoc','openMemoryHome','confirmReader','let memoryPage,memoryEditing,memoryOrigin;'+source+';return (p,e,o)=>{memoryPage=p;memoryEditing=e;memoryOrigin=o;readerGoBack();}')(()=>false,()=>calls.push('chat'),()=>calls.push('drawer'),(p,o)=>calls.push([p,o]),()=>calls.push('home'),(t,b,ok)=>ok());
 f('USER.md',false,'chat');a.deepEqual(calls.splice(0),['chat']);
 f('USER.md',false,'workspace');a.deepEqual(calls.splice(0),['home']);
 f('home',false,'workspace');a.deepEqual(calls.splice(0),['chat','drawer']);
 f('versions/USER.md',false,'chat');a.deepEqual(calls.splice(0),[['USER.md','chat']]);
 f('versions',false,'chat');a.deepEqual(calls.splice(0),['chat']);
 f('versions',false,'workspace');a.deepEqual(calls.splice(0),['chat','drawer']);
 f('USER.md',true,'chat');a.deepEqual(calls.splice(0),[['USER.md','chat']]);
 a.match(j,/openMemoryDoc\(file,'chat'\)/);a.match(j,/memoryOrigin=origin==='chat'\?'chat':'workspace'/);a.match(j,/memory\.edit\(file,editor\.value\);editor\.blur\(\);openMemoryDoc\(file,memoryOrigin\)/);
});
test('receipt card retains actual counters, state and conditional continuation',()=>{
 const src=j.slice(j.indexOf(' function mountWork('),j.indexOf(' function pauseWork('));
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.textContent='';}append(...xs){this.children.push(...xs);}replaceChildren(...xs){this.children=xs;this.textContent='';}insertBefore(x,y){this.children.splice(this.children.indexOf(y),0,x);}setAttribute(k,v){this.attrs[k]=v;}get firstChild(){return this.children[0]}get firstElementChild(){return this.children[0]}get lastChild(){return this.children.at(-1)}}
 const messages=new Node('messages'),meta=new WeakMap();
 const make=new Function('NexaWork','document','messages','button','makeTraceStateIcon','setTraceStateIcon','reduceMotion','workMeta',src+';return mountWork')({validateSaved:()=>true},{createElement:t=>new Node(t)},messages,(t,fn)=>Object.assign(new Node('button'),{textContent:t,fn}),()=>new Node('state'),(s,state,live)=>Object.assign(s.dataset,{state,live}),()=>false,meta);
 const w={phase:'running',title:'复习计划',steps:[],done:[]};
 const card=make(w),head=card.children[0];
 const shell=card=>card.children[3].children[1];
 const rows=card=>shell(card).firstChild.firstChild.children;
 const row=()=>rows(card);
 a.equal(shell(card).dataset.open,'false');a.equal(card.children[1].lastChild.textContent,'规划中');
 w.steps.push({label:'检索'},{label:'写入'});meta.get(card).paint();
 a.equal(shell(card).dataset.open,'true');const original=row()[0];
 a.equal(head.firstChild.dataset.state,'running');a.equal(row()[0].dataset.phase,'running');a.equal(row()[1].dataset.phase,'queued');a.equal(card.children[1].lastChild.textContent,'0 / 2');
 w.done.push({ok:true});meta.get(card).paint();a.equal(row()[0].dataset.phase,'done');a.equal(row()[0].firstChild.firstChild.dataset.live,true);a.equal(card.children[1].lastChild.textContent,'1 / 2');
 w.phase='failed';w.error='写入失败';meta.get(card).paint();a.equal(row()[1].dataset.phase,'failed');a.equal(card.lastChild.hidden,false);
 w.done.push({ok:true});w.phase='done';meta.get(card).paint();a.equal(head.firstChild.dataset.state,'success');a.equal(card.lastChild.hidden,true);a.equal(card.children[1].lastChild.textContent,'2 / 2');
 a.equal(row()[0],original);
 w.steps[0].display={date:'2026-12-13',time:'20:00',text:'完整任务标题'};meta.get(card).paint();
 const structured=row()[0].children[1];a.equal(structured.className,'nx-step-content');a.deepEqual(structured.children[0].children.map(x=>x.textContent),['2026-12-13','提醒 20:00']);a.equal(structured.children[1].textContent,'完整任务标题');a.equal(row()[0],original);
 const restored=make(JSON.parse(JSON.stringify(w)),true);a.equal(rows(restored)[0].firstChild.firstChild.dataset.live,false);
 a.match(c,/\.nx-plan\{[\s\S]*border-radius:18px/);a.match(c,/nx-plan-rule/);a.match(c,/nexa-trace-success circle\{fill:currentColor;stroke:none\}/);
 for(const p of ['nexa-agent.js','nexa-agent-work.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
