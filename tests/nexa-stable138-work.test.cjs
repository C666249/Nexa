const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const W=require('../ui/nexa-agent-work.js'),M=require('../ui/nexa-agent-memory.js'),V=require('../ui/nexa-agent-versions.js'),C=require('../ui/nexa-agent-core.js');
const sample='帮我整理最近的英语学习笔记，制定三天复习计划，并设置每日提醒。';
test('study route, daily scope, generic compound route and local-only date authority',()=>{
 const w=W.intent(sample);a.equal(w.count,3);a.equal(w.subject,'英语');
 a.deepEqual(w.steps.map(s=>s.tool),['notes','memory','compose','tasks','alarms']);
 a.equal(W.intent('请先检索待办，然后按分类统计').steps.length,0);
 a.equal(W.intent('查看所有待办'),null);a.equal(W.intent('最近怎么样？'),null);
 a.equal(W.intent('根据数学笔记安排两天复习计划').create,false);
 a.throws(()=>C.parseReply(JSON.stringify({tool:'create_todo',args:{text:'a',plannedAt:1}})));
 a.throws(()=>C.validateImportSelection({title:'t',candidates:[{id:'a',tool:'create_todo',args:{text:'a',plannedAt:1},recommended:true}]}));
});
test('proposal cannot smuggle status or claim missing write steps',()=>{
 const proposal=steps=>JSON.stringify({title:'整理',steps:steps.map(tool=>({tool,purpose:'处理',ok:true,args:{id:91}}))});
 a.throws(()=>W.blueprint(proposal(['search_notes','evil']),'整理'));
 a.throws(()=>W.blueprint(proposal(['search_notes','compose']),sample));
 const plan=W.blueprint(proposal(['search_todos','rename_todo']),'查找并改名');
 a.equal(plan.steps.at(-1).tool,'verify');a.equal(plan.steps[1].args,undefined);
 a.equal(W.make('test',plan).done.length,0);
 a.throws(()=>W.syllabus('{"summary":"没有具体计划","days":[]}',3));
});
test('failed step stays incomplete, serialized resume only executes unfinished work',async()=>{
 const w=W.make(sample,W.intent(sample)),calls=[];let fail=true,saved;
 const io={active:()=>true,paint(){},save(){saved=JSON.stringify(w);return true;},execute:async s=>{calls.push(s.tool);return {ok:!fail||s.tool!=='tasks'};}};
 await W.run(w,io);a.equal(w.done.length,3);a.equal(w.phase,'failed');
 const next=JSON.parse(saved);a.ok(W.validateSaved(next));fail=false;
 await W.run(next,io);a.equal(next.phase,'done');a.equal(next.done.length,5);
 a.deepEqual(calls,['notes','memory','compose','tasks','tasks','alarms']);
 next.done[0].ok=false;a.ok(!W.validateSaved(next));
});
test('cancellation, missing result and archive failure cannot earn ticks',async()=>{
 for(const reason of ['stop','missing','archive']){
  const w=W.make(sample,W.intent(sample));let active=true,calls=0;
  await W.run(w,{active:()=>active,paint(){},save:()=>reason!=='archive',execute:async()=>{calls++;if(reason==='stop'){active=false;return {ok:true};}}});
  a.equal(w.done.length,0);a.equal(calls,reason==='archive'?0:1);
 }
});
test('three distinct calendar days across year boundary and no past alarms',()=>{
 const d=W.calendar('2030-12-31','20:30',3,1);a.deepEqual(d.map(x=>x.time),['2030年12月31日20:30','2031年1月1日20:30','2031年1月2日20:30']);
 a.throws(()=>W.calendar('2025-02-29','10:00',1,0));a.throws(()=>W.calendar('2020-01-01','10:00',1,Date.UTC(2021,1,1)));
});
test('semantic ranking returns exact source, excludes candidates, secrets and disabled docs',()=>{
 let raw='';const m=M.createStore({load:()=>raw,save:r=>{raw=r;return true;}});
 m.edit('CONTEXT.md','# 课程\n- 六级每天清晨背词\n- 午饭后跑步\n- 运动后看书');
 m.suggest('我喜欢在睡前复习英语');const found=m.recall('早上英语怎么学？');
 a.equal(found.hits[0].file,'CONTEXT.md');a.equal(found.hits[0].line,2);
 a.doesNotMatch(found.text,/睡前复习英语|跑步/);a.match(found.text,/CONTEXT.md L2/);
 const state=m.snapshot();state.docs['MEMORY.md']='密码：英语六级';a.doesNotMatch(M.retrieve(state,'英语').text,/密码：/);
 m.setting('enabled',false);a.deepEqual(M.semantic(m.snapshot(),'英语'),[]);
});
test('confirmed memory revision recorded after successful persistence only',()=>{
 let raw='',versions='',fail=false;
 const adapter={load:()=>versions,save:s=>{versions=s;return true;}};
 const journal=V.journal(adapter);
 const m=M.createStore({load:()=>raw,save:s=>{if(fail)return false;raw=s;return true;},changed:(id,before,after)=>journal.add('保存',[{id,before,after}])});
 m.remember('USER.md','早上学习');m.remember('USER.md','早上学习');fail=true;
 a.throws(()=>m.edit('USER.md','变化'));const restored=V.journal(adapter);a.equal(restored.list().length,1);
 const e=restored.list()[0];a.equal(e.changes[0].before,M.defaults['USER.md']);restored.mark(e.id);a.ok(V.journal(adapter).list()[0].undone);
});
test('bounded journal protects failed saves and corrupt history',()=>{
 let raw='',fail=false;
 const v=V.journal({load:()=>raw,save:s=>{if(fail)return false;raw=s;return true;}});
 for(let i=0;i<105;i++)v.add(String(i),[{id:i}]);a.equal(v.list().length,100);fail=true;
 a.throws(()=>v.mark(v.list()[0].id));a.ok(!v.list()[0].undone);
 const bad=V.journal({load:()=>'{oops',save:()=>a.fail()});a.ok(bad.blocked());a.throws(()=>bad.clear());
});
test('new modules, mirrors and isolated native version storage',()=>{
 for(const f of ['nexa-agent-work.js','nexa-agent-work.css','nexa-agent-versions.js'])a.deepEqual(fs.readFileSync('ui/'+f),fs.readFileSync('android/app/src/main/assets/'+f));
 const k=fs.readFileSync('android/app/src/main/java/com/nexa/app/MainActivity.kt','utf8');
 a.match(k,/nexa_agent_versions_v1.json/);a.match(k,/ReminderStore.get\(this@MainActivity, id\)/);
});
