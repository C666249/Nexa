const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {groupHistoryDates}=require('../ui/nexa-agent-core.js');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('newest pin first across dates; ordinary sessions return to date grouping',()=>{
 const d=(day)=>new Date(2026,11,day).getTime(),hits=[{session:{id:'a',updated:d(10)}},{session:{id:'b',updated:d(6),pinned:true,pinnedAt:20}},{session:{id:'c',updated:d(9),pinned:true,pinnedAt:10}},{session:{id:'d',updated:d(6)}}];
 const order=xs=>groupHistoryDates(xs,new Date(2026,11,10)).flatMap(g=>g.hits.map(h=>h.session.id));
 assert.deepEqual(order(hits),['b','c','a','d']);hits[1].session.pinned=false;assert.deepEqual(order(hits),['c','a','b','d']);
});
test('pin shares SVG geometry, moves by stable ID and only after persistence',()=>{
 assert.doesNotThrow(()=>new Function(a));assert.match(a,/pin:historyPinInk/);assert.match(a,/marker.innerHTML=.*historyPinInk/);assert.match(a,/svg=targetSvg;body=svg.firstElementChild/);assert.doesNotMatch(a,/ghost.innerHTML=.*historyPinInk/);
 assert.match(a,/row.dataset.sessionId,row.getBoundingClientRect\(\)/);assert.match(a,/if\(!persistArchive\(next\)\)\{feedback\(historyWarning\);return;\}\s+sessions=next;/);assert.match(a,/paintHistory\(false,\{scrollTop:pinning\?0:scrollTop,keepPinMotion:true\}\)/);
 assert.match(a,/targetSvg=marker.querySelector\('svg'\),target=targetSvg.getBoundingClientRect\(\)/);assert.match(a,/size:historyPinSize\(targetSvg\)/);assert.match(a,/anchor.size-sourceSize/);assert.match(a,/rotate\('\+\(45\*\(1-t\)\)/);assert.match(a,/historyPinFillStops\(t\)/);assert.match(a,/body.style.fillOpacity=String\(Math.min\(1,t\*5\)\)/);
 assert.match(a,/pinnedAt:previous\?\.pinned/);assert.doesNotMatch(a,/'置顶 · '/);assert.match(a,/if\(!pinning\)\{marker.style.opacity=String\(1-t\);return;\}/);assert.match(c,/nexa-history-pin-marker svg path:first-child\{fill:currentColor\}/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});