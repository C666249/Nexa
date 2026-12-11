const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const m=fs.readFileSync('ui/nexa-motion.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8'),j=fs.readFileSync('ui/nexa-agent.js','utf8');
test('added subtree discovery ignores text, detached nodes, nested duplicate roots',()=>{
 const source=m.slice(m.indexOf(' function visitAddedElements('),m.indexOf(' function scanSheets('));
 const f=new Function(source+';return visitAddedElements')(),seen=[],scans=[];
 const make=(name,parent=null,match=true)=>({nodeType:1,isConnected:true,parentElement:parent,matches:()=>match,querySelectorAll:()=>{scans.push(name);return [];},name});
 const root=make('root'),child=make('child',root),detached=make('gone');detached.isConnected=false;
 f([{addedNodes:[{nodeType:3},root,child,detached]},{addedNodes:[root]}],'x',x=>seen.push(x.name));a.deepEqual(seen,['root']);a.deepEqual(scans,['root']);
 a.match(m,/new MutationObserver\(records=>visitAddedElements\(records,sheetSelector,bindSheet\)\)/);a.match(m,/visitAddedElements\(records,selector,bind\)/);
});
test('FLIP geometry reads are all before writes, original duration and easing retained',()=>{
 const source=m.slice(m.indexOf(' function animateReflow('),m.indexOf(' function departureTrace(')),events=[];
 const nodes=[1,2,3].map(id=>({dataset:{id},getBoundingClientRect(){events.push('read'+id);return {left:0,top:20*id}},animate(frames,options){events.push('animate'+id);a.ok(options.duration>0);return {finished:new Promise(()=>{}),cancel(){}}}}));
 const before=new Map(nodes.map(el=>[el.dataset.id,{left:0,top:0}]));
 const f=new Function('flowRows','motionKey','reduced','ease','clamp','setTimeout','clearTimeout',source+';return {animateReflow,animateTodoCompletion}')(()=>nodes,e=>e.dataset.id,()=>false,{spring:'spring'},(x,l,r)=>Math.min(r,Math.max(l,x)),()=>1,()=>{});
 f.animateReflow(before,{});a.deepEqual(events,['read1','read2','read3','animate1','animate2','animate3']);events.length=0;
 f.animateTodoCompletion(before,{},2,()=>{});a.deepEqual(events,['read1','read2','read3','animate1','animate2','animate3']);a.match(m,/duration:430,easing:ease.spring/);a.match(m,/moving\?'cubic-bezier\(\.27,\.12,\.20,1\)'/);
});
test('IME duplicate geometry does not write styles or force message layout; changed geometry still pins',()=>{
 const source=h.slice(h.indexOf('function applyAiImeSpace('),h.indexOf('function syncAiImeLayout(')),style=new Map();let writes=0,reads=0,rich=0,open=true;const classes=new Set(),msgs={scrollTop:477,get scrollHeight(){reads++;return 777},clientHeight:300};
 const modal={style:{getPropertyValue:k=>style.get(k),setProperty(k,v){writes++;style.set(k,v)}},classList:{contains:k=>classes.has(k),toggle(k,v){if(v)classes.add(k);else classes.delete(k)}}};
 const f=new Function('document','window','aiChatIsOpen','var aiNativeAnimating=false,aiAppliedImeSpacePx=0,aiImeBaseHeight=900;'+source+';return applyAiImeSpace')({documentElement:{clientHeight:900},getElementById:id=>id==='aiChatModal'?modal:msgs},{innerHeight:900,NexaAgentRich:{schedule(){rich++}}},()=>open);
 f(300);a.equal(writes,2);a.equal(msgs.scrollTop,777);const n=reads;f(300);a.equal(writes,2);a.equal(reads,n);a.equal(rich,1);
 f(200);a.equal(writes,4);open=false;f(200);a.equal(style.get('--ai-ime-space'),'0px');style.set('--ai-ime-space','99px');f(200);a.equal(style.get('--ai-ime-space'),'0px');
});
test('only identical successful archive writes are skipped; failed changes are retried',()=>{
 const source=j.slice(j.indexOf(' let lastPersistedArchive='),j.indexOf(" input.addEventListener('input',()=>{clearTimeout(draftTimer)"));let calls=0,fail=false;
 const bridge={saveAgentHistory(){calls++;return !fail}};
 const f=new Function('window','AndroidBridge','let historyBlocked=false,historyWarning="";const MAX_SESSIONS=500,MAX_HISTORY_BYTES=8000000;'+source+';return persistArchive')({AndroidBridge:bridge},bridge);
 a.equal(f([{id:1}]),true);a.equal(f([{id:1}]),true);a.equal(calls,1);fail=true;a.equal(f([{id:2}]),false);a.equal(calls,2);fail=false;a.equal(f([{id:2}]),true);a.equal(calls,3);a.equal(f([{id:2}]),true);a.equal(calls,3);
 for(const p of ['nexa-motion.js','todo.html','nexa-agent.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});