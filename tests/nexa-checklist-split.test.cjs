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
test('invalid target, self, missing child, reminder and duplicate child IDs are rejected without mutation',()=>{
 const r=base();for(const [sid,cid,d] of [[1,12,{kind:'list',id:1}],[1,99,{kind:'standalone'}],[1,12,{kind:'list',id:999}],[1,12,{kind:'none'}]])a.ok(!planSplit(r,sid,cid,d,now).ok);
 r[1].checklist.push({id:12,text:'duplicate',done:false});a.ok(!planSplit(r,1,12,{kind:'list',id:2},now).ok);r[0].checklist[1].reminderAt=now+10000;a.ok(!planSplit(r,1,12,{kind:'standalone'},now).ok);
});

test('standalone can land on a different real calendar day and rejects malformed date keys',()=>{
 const r=base(),p=planSplit(r,1,12,{kind:'standalone',dateKey:'2026-11-28',anchorId:2,before:true},now);
 a.ok(p.ok);a.equal(new Date(p.targetAfter.createdAt).getDate(),28);
 a.equal(new Date(p.targetAfter.createdAt).getMonth(),11);
 a.ok(!planSplit(r,1,12,{kind:'standalone',dateKey:'2026-01-31'},now).ok);
 a.ok(!planSplit(r,1,12,{kind:'tomorrow'},now).ok);
});
test('no split tray, direct insertion and original merge event remain separate',()=>{
 const fs=require('node:fs'),h=fs.readFileSync('ui/todo.html','utf8'),js=fs.readFileSync('ui/nexa-checklist-split.js','utf8');
 a.doesNotMatch(js,/nexa-split-tray|splitDrop|移到明早清单/);
 a.match(js,/hitRect\(s.parent.getBoundingClientRect\(\),s.x,s.y\)\)return null/);
 a.match(js,/kind:'standalone',dateKey:near.el.dataset.dateKey/);
 a.match(h,/document.addEventListener\('nexa:todo-merge',e=>mergeStableTodoPair/);
 a.match(h,/peers.splice\(at,0,Number\(card.id\)\)/);
});
