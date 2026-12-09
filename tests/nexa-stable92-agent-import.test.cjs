const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {parseReply,validateImportSelection,selectedImportCandidates,importWriteRequiresSelection}=require('../ui/nexa-agent-core.js');
const proposal={title:'筛选图片信息',candidates:[{id:'t',tool:'create_todo',args:{text:'集队',items:['黑着装']},recommended:true},{id:'n',tool:'create_note',args:{title:'通知',content:'真实正文',topic_id:null},recommended:false}]};
test('import schema is inert, validated and selected-only',()=>{
 const parsed=parseReply(JSON.stringify({import_selection:proposal})).import_selection;
 assert.equal(parsed.candidates[0].args.category,'全部');
 assert.deepEqual(selectedImportCandidates(parsed,['n']).map(x=>x.id),['n']);
 assert.deepEqual(selectedImportCandidates(parsed,[]),[]);
 assert.throws(()=>selectedImportCandidates(parsed,['invented']));
 assert.throws(()=>validateImportSelection({...proposal,candidates:[{...proposal.candidates[0],tool:'merge_todos'}]}));
 assert.throws(()=>validateImportSelection({...proposal,candidates:[proposal.candidates[0],{...proposal.candidates[0],id:'other'}]}));
 assert.equal(importWriteRequiresSelection('create_todo',true),true);
 assert.equal(importWriteRequiresSelection('create_todo',false),false);
 assert.equal(importWriteRequiresSelection('search_todos',true),false);
});
test('local picker, real path and compact composer are wired',()=>{
 const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
 assert.doesNotThrow(()=>new Function(a));
 assert.match(a,/selectedImportCandidates\(currentProposal,answers.flatMap/);
 assert.match(a,/for\(const item of selected\)/);
 assert.match(a,/runtime.prepare\(item.tool,item.args\)/);
 assert.match(a,/controls.append\(cancel,confirm\)/);
 assert.match(a,/path.getTotalLength\(\)/);
 assert.match(a,/selected\?280:210/);
 assert.match(c,/--agent-sky:#09b3f0/);
 assert.match(c,/nexa-agent-confirm-actions\{justify-content:flex-end/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});