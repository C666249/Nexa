const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const h=fs.readFileSync('ui/todo.html','utf8'),s=fs.readFileSync('ui/nexa-motion.js','utf8');
test('merge carrier uses fixed geometry and preserves exact opaque arrival for different aspect ratios',()=>{
 for(const [from,to] of [[{left:20,top:200,width:300,height:64},{left:30,top:60,width:260,height:42}],[{left:12,top:40,width:320,height:80},{left:25,top:180,width:280,height:620}]]){
  const p=m.todoMergeLandingFrames(from,to);
  a.ok(p.frames.every(k=>Object.keys(k).every(key=>['offset','transform','opacity','easing'].includes(key))));
  a.equal(p.width,to.width);a.equal(p.height,to.height);
  a.ok(Math.abs(p.width/p.sourceScaleX-from.width)<1e-7);
  a.ok(Math.abs(p.height/p.sourceScaleY-from.height)<1e-7);
  a.ok(p.frames.every(k=>k.opacity===1));a.equal(p.frames[1].transform,p.frames[2].transform);
  a.ok(Math.abs((1-p.arrival)*p.duration-64)<.01);
 }
});
test('offscreen neighbours skip reflow; near screen entries retain motion',()=>{
 a.equal(m.todoMergeNearViewport({top:2000,height:60},0,800),false);
 a.equal(m.todoMergeNearViewport({top:-500,height:60},0,800),false);
 a.equal(m.todoMergeNearViewport({top:850,height:60},0,800),true);
 a.match(s,/if\(merge&&!todoMergeNearViewport\(old/);
 a.match(s,/for\(const \{el,dx,dy\} of shifts\)\{if\(liquid\)play\(el,todoLiquidLayoutFrames/);
});
test('manual order ranking stays equivalent with legacy order, duplicate and unranked IDs',()=>{
 const code=h.slice(h.indexOf('function sortTodoGroup('),h.indexOf('// New records join the head'));
 const run=new Function('records','map','const todoOrderMap=()=>map;'+code+'return sortTodoGroup(records,"today").map(t=>t.id)');
 const records=[{id:5,status:'todo',createdAt:300},{id:2,status:'todo',createdAt:90},{id:1,status:'in-progress',createdAt:100},{id:4,status:'completed',createdAt:700},{id:3,status:'completed',createdAt:900}];
 a.deepEqual(run(records.slice(),{'today:active':['2',1,2],'today:completed':[4,3]}),[2,1,5,4,3]);
 a.deepEqual(run(records.slice(),{today:[1,2,4,3]}),[1,2,5,4,3]);
 a.deepEqual(run(records.slice(),{}),[5,1,2,3,4]);
});
test('merge retains unrelated cards and avoids double write without skipping native sync',()=>{
 a.match(h,/const retained=landing\?new Map/);
 a.match(h,/todos=next;saveTodos\(true\);render\(retained\)/);
 const save=h.slice(h.indexOf('function saveTodos('),h.indexOf('function syncToAndroid('));
 a.match(save,/if\(alreadyStored!==true\)localStorage\.setItem/);
 a.match(save,/syncToAndroid\(\)/);
 for(const p of ['todo.html','nexa-motion.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
