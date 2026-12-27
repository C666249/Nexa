const {test}=require('node:test'),a=require('node:assert/strict');
const {planSplit}=require('../ui/nexa-checklist-split.js');
const now=new Date(2026,11,27,21,0).getTime();
const base=()=>[{id:1,text:'12.27晚',createdAt:now,category:'学习',status:'in-progress',checklistExpanded:true,checklist:[{id:11,text:'已做',done:true},{id:12,text:'未做',done:false,tag:'keep'},{id:13,text:'另一项',done:false}]},{id:2,text:'其他清单',createdAt:now,category:'工作',status:'todo',checklist:[{id:21,text:'已有',done:false}]}];
test('move child to an existing list without editing other children, status, IDs or input',()=>{
 const rows=base(),before=JSON.stringify(rows),p=planSplit(rows,1,12,{kind:'list',id:2},now);
 a.ok(p.ok);a.equal(JSON.stringify(rows),before);a.deepEqual(p.records[0].checklist.map(x=>x.id),[11,13]);a.deepEqual(p.records[1].checklist.map(x=>x.id),[21,12]);a.equal(p.records[1].checklist[1].tag,'keep');a.equal(p.records[0].status,'in-progress');a.equal(p.records[1].category,'工作');
});
test('make standalone while preserving done and category; retain parent even when last child moved',()=>{
 const r=base(),p=planSplit(r,1,11,{kind:'standalone'},now);
 a.ok(p.ok);a.equal(p.records[0].status,'todo');a.equal(p.records.at(-1).status,'completed');a.equal(p.records.at(-1).category,'学习');a.equal(p.records.at(-1).text,'已做');a.notEqual(p.records.at(-1).id,11);
 r[0].checklist=[r[0].checklist[1]];r[0].status='todo';const q=planSplit(r,1,12,{kind:'standalone'},now);a.equal(q.records[0].text,'12.27晚');a.ok(!q.records[0].checklist);a.equal(q.records[0].status,'todo');
});
test('tomorrow list uses true local next date, creates once then reuses unique matching active or completed checklist',()=>{
 const r=base();let p=planSplit(r,1,12,{kind:'tomorrow'},now);a.ok(p.ok);const dest=p.records.at(-1);a.equal(dest.text,'12.28早');a.equal(new Date(dest.createdAt).getDate(),28);a.equal(dest.checklist[0].id,12);
 let q=planSplit(p.records,1,13,{kind:'tomorrow'},now);a.ok(q.ok);a.equal(q.records.length,p.records.length);a.deepEqual(q.records.find(x=>x.id===dest.id).checklist.map(x=>x.id),[12,13]);a.equal(q.records[0].status,'completed');
 const dup={...dest,id:999,checklist:[{id:998,text:'x',done:false}]};a.ok(!planSplit([...p.records,dup],1,13,{kind:'tomorrow'},now).ok);
});
test('invalid target, self, missing child, reminder and duplicate child IDs are rejected without mutation',()=>{
 const r=base();for(const [sid,cid,d] of [[1,12,{kind:'list',id:1}],[1,99,{kind:'standalone'}],[1,12,{kind:'list',id:999}],[1,12,{kind:'none'}]])a.ok(!planSplit(r,sid,cid,d,now).ok);
 r[1].checklist.push({id:12,text:'duplicate',done:false});a.ok(!planSplit(r,1,12,{kind:'list',id:2},now).ok);r[0].checklist[1].reminderAt=now+10000;a.ok(!planSplit(r,1,12,{kind:'standalone'},now).ok);
});

test('near midnight and hidden matching tomorrow model date reuse; never create for same source day',()=>{
 const late=new Date(2026,11,31,23,50).getTime(),rows=base(),p=planSplit(rows,1,12,{kind:'tomorrow'},late);
 const dest=p.records.at(-1);a.equal(dest.text,'1.1早');a.equal(new Date(dest.createdAt).getFullYear(),2027);a.equal(new Date(dest.createdAt).getHours(),8);
 const hidden={...dest,status:'completed',checklist:[{id:99,text:'已完成',done:true}]};
 const q=planSplit([...rows,hidden],1,13,{kind:'tomorrow'},late);a.equal(q.records.length,3);a.equal(q.targetAfter.id,hidden.id);a.equal(q.targetAfter.status,'in-progress');
 a.ok(!planSplit(q.records,hidden.id,13,{kind:'tomorrow'},late).ok);
});
test('undo captures immutable committed snapshots and original records, not live references',()=>{
 const h=require('node:fs').readFileSync('ui/todo.html','utf8');
 const s=h.slice(h.indexOf('function applyTodoSubitemSplit('),h.indexOf('function checklistProgress('));
 a.match(s,/const committedSource = JSON.stringify\(plan.sourceAfter\), committedTarget = JSON.stringify\(plan.targetAfter\)/);
 a.match(s,/JSON.stringify\(currentSource\)!==committedSource/);
 a.match(s,/JSON.parse\(originalSource\)/);
});
