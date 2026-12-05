const {test}=require('node:test');
const assert=require('node:assert/strict');
const Todo=require('../ui/nexa-todo.js');
const Motion=require('../ui/nexa-motion.js');

test('status control uses the same cycle and checklist rules on both surfaces',()=>{
  const item={status:'todo'};
  assert.equal(Todo.advanceStatus(item),'in-progress');
  assert.equal(Todo.advanceStatus(item),'completed');
  assert.equal(Todo.advanceStatus(item),'todo');
  const list={status:'in-progress',checklist:[{done:true},{done:false}]};
  assert.equal(Todo.advanceStatus(list),'completed');
  assert.ok(list.checklist.every(x=>x.done));
  assert.equal(Todo.advanceStatus(list),'todo');
  assert.ok(list.checklist.every(x=>!x.done));
});

test('Space compact header has a stable band between enter and exit thresholds',()=>{
  assert.equal(Motion.spaceHeaderCompact(false,120),true);
  assert.equal(Motion.spaceHeaderCompact(true,50),true);
  assert.equal(Motion.spaceHeaderCompact(false,50),false);
  assert.equal(Motion.spaceHeaderCompact(true,0),false);
});

test('list reveal follows the lower third of the effective viewport',()=>{
  assert.equal(Motion.lowerThirdProgress(800,200,800),0);
  assert.equal(Motion.lowerThirdProgress(700,200,800),.5);
  assert.equal(Motion.lowerThirdProgress(600,200,800),1);
  assert.equal(Motion.lowerThirdProgress(750,450,750),0);
  assert.equal(Motion.lowerThirdProgress(650,450,750),1);
});
