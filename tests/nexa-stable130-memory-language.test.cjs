const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),M=require('../ui/nexa-agent-memory.js'),Core=require('../ui/nexa-agent-core.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8');
test('natural language tool is available in model protocol and strictly validated',()=>{
 const p=Core.systemPrompt('now');a.match(p,/memory_manage/);a.match(p,/理解自然语言而非要求固定句式/);
 const cmd={tool:'memory_manage',args:{action:'read',file:'USER.md'}};
 a.deepEqual(Core.parseReply(JSON.stringify(cmd)),cmd);
 a.deepEqual(Core.parseReply(JSON.stringify({tool:'memory_manage',args:{action:'list'}})),{tool:'memory_manage',args:{action:'list',file:null}});
 a.throws(()=>Core.validate('memory_manage',{action:'delete',file:'USER.md'}));
 a.throws(()=>Core.validate('memory_manage',{action:'add',file:'unknown.md',text:'x'}));
 a.throws(()=>Core.validate('memory_manage',{action:'read',file:'USER.md',text:'x'}));
 a.throws(()=>Core.validate('memory_manage',{action:'list',file:'USER.md'}));
 a.match(j,/v.tool==='memory_manage'.*runMemoryCommand\(v.args,token,\{model:true\}\)/);
 a.match(j,/if\(memoryCmd\?\.action==='help'&&cfg.key\)memoryCmd=null/);
 a.match(j,/if\(!options.model\)\{save\(finish\);return;\}/);
 a.match(j,/title:'确认新增记忆'/);
});
test('real persisted text summary, empty templates, full file, visible truncation and links below prose',()=>{
 let raw='';const m=M.createStore({load:()=>raw,save:x=>{raw=x;return true;}});
 let overview=M.summarize(m.snapshot());a.match(overview,/5 份文档/);a.match(overview,/尚未添加个人记忆/);a.match(overview,/工作原则/);
 m.remember('USER.md','回答要先给结论');m.remember('MEMORY.md','项目名称是晨星');overview=M.summarize(m.snapshot());
 a.match(overview,/回答要先给结论/);a.match(overview,/项目名称是晨星/);a.match(overview,/USER.md/);
 m.edit('USER.md','# 偏好\n'+Array.from({length:30},(_,i)=>'- 习惯 '+i).join('\n'));
 a.match(M.summarize(m.snapshot()),/未在概览中展开/);a.match(M.summarize(m.snapshot(),['USER.md']),/习惯 29/);
 a.match(j,/bubble\('ai',overview\);memoryListPanel\(files\);setBusy\(false\)/);
 for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa-agent-core.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});