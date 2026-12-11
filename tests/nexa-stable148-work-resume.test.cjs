const test = require('node:test');
const assert = require('node:assert/strict');
const work = require('../ui/nexa-agent-work.js');

test('retry a failed final checkpoint without executing a receipted step again', async () => {
  const state = work.make('查询主题', {title:'任务', steps:[{tool:'list_topics', label:'查询主题'}]});
  let executions = 0, storageAvailable = false;
  const saved = [];
  const io = {
    active: () => true,
    paint() {},
    execute: async () => { executions++; return {ok:true}; },
    save() {
      if (state.done.length && !storageAvailable) return false;
      saved.push(JSON.parse(JSON.stringify(state)));
      return true;
    }
  };
  await work.run(state, io);
  assert.equal(state.phase, 'failed');
  assert.equal(state.done.length, 1);
  storageAvailable = true;
  await work.run(state, io);
  assert.equal(executions, 1);
  assert.equal(state.phase, 'done');
  assert.equal(saved.at(-1).phase, 'done');
});
