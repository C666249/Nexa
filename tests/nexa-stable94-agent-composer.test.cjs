const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {composerAction,composerMorphPath,reviseImportCandidates,selectedImportCandidates}=require('../ui/nexa-agent-core.js');
test('composer switches according to draft, one continuous valid path',()=>{
 assert.equal(composerAction(true,''),'stop');assert.equal(composerAction(true,'继续'),'send');assert.equal(composerAction(false,''),'send');assert.equal(composerAction(true,'   '),'stop');
 const paths=Array.from({length:101},(_,i)=>composerMorphPath(i/100));assert.equal(new Set(paths).size,101);assert.ok(paths.every(p=>p.startsWith('M')&&p.endsWith(' Z')&&!/NaN|Infinity/.test(p)));assert.equal(composerMorphPath(-1),paths[0]);assert.equal(composerMorphPath(2),paths[100]);
});
test('candidate edits are validated, preserve identity and selected-only execution',()=>{
 const p={title:'筛选',candidates:[{id:'a',tool:'create_todo',args:{text:'12月10日集合'},recommended:true},{id:'b',tool:'create_note',args:{title:'通知',content:'正文',topic_id:null},recommended:false}]};
 const edited=reviseImportCandidates(p,{a:{text:'12月9日集合'}});
 assert.equal(selectedImportCandidates(edited,['a'])[0].args.text,'12月9日集合');assert.equal(p.candidates[0].args.text,'12月10日集合');
 assert.throws(()=>reviseImportCandidates(p,{b:{topic_id:1}}));assert.throws(()=>reviseImportCandidates(p,{a:{text:''}}));
});
test('one control and local editor wiring',()=>{
 const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
 assert.doesNotThrow(()=>new Function(a));assert.doesNotMatch(a,/const stopBtn=/);assert.match(a,/composer.append\(plus,input,sendBtn\)/);
 assert.match(a,/controls.append\(cancel,editButton,confirm\)/);assert.match(a,/selectedImportCandidates\(currentProposal,answers.flatMap/);
 assert.match(c,/nexa-agent-composer\{[^}]*border-radius:999px/);
 assert.match(c,/\.ai-chat__input-row\{padding-left:14px;padding-right:14px;gap:0;display:flex;align-items:center\}/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa.css','todo.html'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});