const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const C=require('../ui/nexa-agent-core.js');

test('strict model protocol rejects unknown tools, invented parameters and malformed IDs',()=>{
 assert.deepEqual(C.parseReply('{"tool":"search_todos","args":{"query":"英语"}}'),{tool:'search_todos',args:{query:'英语',offset:0,status:'all'}});
 assert.deepEqual(C.parseReply('{"reply":"需要确认具体任务"}'),{reply:'需要确认具体任务'});
 for(const raw of ['{"tool":"eval","args":{"code":"alert(1)"}}','{"tool":"merge_todos","args":{"source_id":1,"target_id":1}}','{"tool":"set_todo_status","args":{"ids":["1"],"status":"completed"}}','{"tool":"search_todos","args":{"arbitrary":true}}','not JSON'])assert.throws(()=>C.parseReply(raw));
});
test('writes require retrieved IDs and a single-use prepared plan; stale records cannot change',()=>{
 let rev=0,executed=0;
 const R=C.createRuntime({read:()=>({rows:[{kind:'todo',id:1}]}),prepare:()=>({guard:String(rev),summary:'确认'}),execute:()=>{executed++;return {ok:true,rows:[]}}});
 assert.throws(()=>R.prepare('rename_todo',{id:1,text:'新'}));
 R.read('search_todos',{});
 const p=R.prepare('rename_todo',{id:1,text:'新'});
 assert.equal(executed,0);rev++;
 assert.throws(()=>R.execute(p),/已变化/);assert.equal(executed,0);
 const q=R.prepare('rename_todo',{id:1,text:'新'});
 assert.equal(R.execute(q).ok,true);assert.equal(executed,1);
 assert.throws(()=>R.execute(q));
 R.clear();assert.throws(()=>R.prepare('rename_todo',{id:1,text:'新'}));
});
test('app tool adapter searches real records and delegates merge, move and persistence',()=>{
 const todos=[{id:1,text:'数学',category:'学习',status:'todo',createdAt:Date.now()},{id:2,text:'英语',category:'学习',status:'todo',createdAt:Date.now()}];
 const notes=[{id:3,title:'复习',content:'公式',topicId:null}],topics=[{id:4,title:'课程'}];let saved=0,moved=0,merged=0;
 const win={NexaShell:{page:'home'},NexaMotion:{mergeTodoPairData:(a,b,id)=>({id,checklist:[a,b]})}};
 const env={NexaAgentCore:C,window:win,todos,notes,noteTopics:topics,getTopicPath:id=>topics.filter(x=>x.id===id),getNoteById:id=>notes.find(x=>x.id===id),getTopicById:id=>topics.find(x=>x.id===id),getDateKey:()=>1,saveTodos:()=>saved++,saveNotes:()=>saved++,render:()=>{},renderNoteList:()=>{},updateStats:()=>{},checklistProgress:t=>({done:t.checklist.filter(x=>x.done).length,total:t.checklist.length}),syncChecklistStatus:t=>{t.status=t.checklist.every(x=>x.done)?'completed':'todo'},prependNewTodoOrder:()=>{},normalizeNoteRecord:n=>n,nextNoteEntityId:()=>5,escapeHtml:s=>s.replaceAll('<','&lt;'),createTopic:(title,parentTopicId)=>{const t={id:6,title,parentTopicId};topics.push(t);return t},moveNoteToTopic:(id,topicId)=>{moved++;notes.find(n=>n.id===id).topicId=topicId;return true},mergeStableTodoPair:(a,b,landing)=>{merged++;todos.splice(0,2,{id:7,text:'学习清单',status:'todo',checklist:[{id:a},{id:b}]});landing.id=7;return true}};
 new Function(...Object.keys(env),read('ui/nexa-agent-host.js'))(...Object.values(env));
 const R=C.createRuntime(win.NexaAgentHost),run=(n,a)=>R.execute(R.prepare(n,a));
 assert.equal(R.read('search_todos',{query:'数学'}).total,1);
 assert.equal(R.read('search_todos',{category:'学习'}).total,2);
 assert.equal(run('set_todo_status',{ids:[1,2],status:'in-progress'}).ok,true);
 assert.equal(todos[1].status,'in-progress');
 R.read('search_notes',{query:'公式'});R.read('list_topics',{});
 assert.equal(run('move_note',{note_id:3,topic_id:4}).ok,true);assert.equal(moved,1);
 assert.equal(run('create_note',{title:'新笔记',content:'<script>',topic_id:4}).ok,true);
 assert.equal(notes[1].content,'<div>&lt;script></div>');
 assert.equal(run('merge_todos',{source_id:1,target_id:2}).rows[0].id,7);assert.equal(merged,1);
 assert.ok(saved>=2);
});
test('home entry, tool-result links and keyboard-aware bottom sheet are wired; Android mirrors match',()=>{
 const shell=read('ui/nexa-shell.js'),html=read('ui/todo.html'),ui=read('ui/nexa-agent.js'),css=read('ui/nexa.css');
 assert.match(shell,/nexa-agent-entry.*data-nexa-action="ai".*data-nexa-action="search"/);
 assert.match(html,/if\(window\.NexaAgent\)\{window\.NexaAgent\.send\(event\?\.type==='click'\);return;\}/);
 assert.match(html,/<script src="nexa-agent-core\.js"><\/script>\s*<script src="nexa-agent-host\.js"><\/script>\s*<script src="nexa-agent-memory\.js"><\/script>\s*<script src="nexa-agent-selection\.js"><\/script>\s*<script src="nexa-agent\.js"><\/script>/);
 assert.match(ui,/runtime\.prepare\(v\.tool,v\.args\)/);
 assert.match(ui,/确认执行/);assert.match(ui,/runtime\.execute\(plan\)/);
 assert.match(ui,/b\.dataset\['nexa'\+kind\]/);assert.match(css,/clip-path 480ms cubic-bezier\(\.16,\.78,\.20,1\)/);
 for(const p of ['nexa-agent-core.js','nexa-agent-host.js','nexa-agent.js','nexa-shell.js','nexa-workspace.js','nexa.css','todo.html'])assert.equal(read('ui/'+p),read('android/app/src/main/assets/'+p),p);
});
