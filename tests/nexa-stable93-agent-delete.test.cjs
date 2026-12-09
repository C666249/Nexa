const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createRuntime,validate,canAutoExecute,historicalKnownRows,compactToolResult}=require('../ui/nexa-agent-core.js');
test('deletion only exact remembered single target, stale guard and one execution',()=>{
 let calls=0,guard='a';const rt=createRuntime({prepare:()=>({guard,summary:'delete',rows:[]}),execute:()=>{calls++;return {ok:true,rows:[{kind:'todo',id:1,deleted:true}]};}});
 assert.throws(()=>validate('delete_todo',{ids:[1,2]}));assert.throws(()=>rt.prepare('delete_todo',{id:1}));rt.remember([{kind:'todo',id:1}]);
 const p=rt.prepare('delete_todo',{id:1});assert.equal(canAutoExecute(p,'删除刚才的待办'),false);guard='b';assert.throws(()=>rt.execute(p));assert.equal(calls,0);
 const q=rt.prepare('delete_todo',{id:1});assert.equal(rt.execute(q).ok,true);assert.equal(calls,1);assert.throws(()=>rt.execute(q));assert.throws(()=>rt.prepare('delete_todo',{id:1}));
 const history=[{role:'user',source:'tool',content:compactToolResult('create_todo',{ok:true,rows:[{kind:'todo',id:1}]})},{role:'user',source:'tool',content:compactToolResult('delete_todo',{ok:true,rows:[{kind:'todo',id:1,deleted:true}]})}];assert.deepEqual(historicalKnownRows(history),[]);
});
test('existing deletion owners and truthful receipt paths',()=>{
 const host=fs.readFileSync('ui/nexa-agent-host.js','utf8'),a=fs.readFileSync('ui/nexa-agent.js','utf8'),html=fs.readFileSync('ui/todo.html','utf8');
 assert.match(host,/deleteTodoById\(a.id,\{immediate:true,silent:true\}\)/);assert.match(host,/deleteNoteFromList\(a.id,\{immediate:true,skipMotion:true\}\)/);assert.match(host,/localStorage.getItem\(NOTE_DOCS_KEY\)/);assert.match(host,/localStorage.getItem\(RECYCLE_KEY\)/);
 assert.match(a,/if\(!r.deleted\)\{const link/);assert.match(a,/writeFailure\(plan.summary,r.message\)/);
 assert.match(html,/if\(options.immediate\)\{finish\(\);return;\}/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa-agent-host.js','todo.html','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});