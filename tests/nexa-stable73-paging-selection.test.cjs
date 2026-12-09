const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8');
test('five-record local pager preserves tool batch and uses in-place rendering',()=>{
 assert.match(a,/PAGE_SIZE=5/);assert.match(a,/items\.replaceChildren\(\);addRecords\(items,rows\)/);
 assert.match(a,/runtime\.read\(name,\{\.\.\.a,offset\}\)/);
 assert.match(a,/gesture\.axis==='x'/);assert.match(a,/suppressClickUntil/);
 assert.doesNotThrow(()=>new Function(a));
});
test('opening selection correction intersects toolbar and viewport and reserves handle space',()=>{
 const start=h.indexOf('function noteSelectionSafeBox'),end=h.indexOf('function revealNoteOpeningSelection',start);
 const {noteSelectionOpeningDelta:delta,noteSelectionSafeBox:safe}=new Function(h.slice(start,end)+';return {noteSelectionOpeningDelta,noteSelectionSafeBox}')();
 const box={top:100,bottom:400};
 assert.deepEqual(safe(box,{top:370},390),{top:100,bottom:370});
 assert.deepEqual(safe(box,{top:420},390),{top:100,bottom:390});
 assert.deepEqual(safe(box,null,500),box);
 assert.equal(delta({top:250,bottom:270},box,{y:250},250),0);
 assert.equal(delta({top:40,bottom:65},box,{y:40},250),0);
 assert.equal(delta({top:340,bottom:360},box,{y:340},250),4);
 assert.equal(delta({top:340,bottom:360},safe(box,{top:370},390),{y:340},250),34);
 assert.equal(delta({top:420,bottom:440},box,{y:420},250),84);
 assert.equal(delta({top:800,bottom:820},box,{y:800},250),238);
 assert.equal(delta({top:800,bottom:820},box,{y:110},250),0);
 assert.match(h,/if\(noteCaretGesture\)return/);assert.match(h,/getClientRects\(\)/);
 assert.match(h,/box\.top\+point\.contentY-body\.scrollTop/);
 assert.match(h,/if\(noteImeSelectionPending&&!sel\.isCollapsed&&!noteCaretGesture\)scheduleNoteOpeningSelection/);
});
