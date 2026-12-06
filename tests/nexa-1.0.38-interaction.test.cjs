const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../ui/nexa-core.js');
const motion=fs.readFileSync('ui/nexa-motion.js','utf8');
const timeline=fs.readFileSync('ui/nexa-timeline.js','utf8');

test('Timeline remains a first-class route',()=>{
  assert.equal(core.route('timeline'),'timeline');
  assert.equal(core.back('timeline'),'home');
});

test('Todo long press arms Lab.8 reorder, movement lifts the proxy, and no Todo Peek opens',()=>{
  const drag=motion.slice(motion.indexOf(' function enableTodoReorder('),motion.indexOf(' let chipReorderBinding'));
  assert.match(drag,/hold=setTimeout\(\(\)=>\{hold=0;if\(state!==s\)return;s\.ready=true;row\.classList\.add\('nexa-longpress-ready'\);[^}]*\}catch\(e\)\{\}\},330\)/);
  assert.match(drag,/if\(!state\.ready\)\{if\(Math\.hypot\(x-state\.startX,y-state\.startY\)>9\)\{cancelHold\(\);state=null;\}return;\}/);
  assert.match(drag,/if\(!state\.dragging&&Math\.hypot\(x-state\.startX,y-state\.startY\)>8\)startDrag\(\);/);
  assert.match(drag,/if\(s\.drop\)document\.dispatchEvent/);
  assert.doesNotMatch(drag,/showPeek\(/);
  assert.doesNotMatch(drag,/container\.insertBefore|\.after\(state\.row\)/);
  assert.doesNotMatch(motion,/showPeek\(row,'todo'/);
  assert.doesNotMatch(motion,/showPeek\(s\.row,'todo'/);
  assert.doesNotMatch(motion,/peekShown/);
});

test('Timeline disclosure uses FMV geometric chevron',()=>{
  assert.match(timeline,/timeline-fmv-chevron/);
  assert.doesNotMatch(timeline,/timeline-event-chevron">('\+)?icon\('chev'\)/);
});
