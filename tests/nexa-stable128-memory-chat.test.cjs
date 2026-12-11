const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),M=require('../ui/nexa-agent-memory.js'),Core=require('../ui/nexa-agent-core.js'),Client=require('../ui/nexa-agent-client.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('local memory inventory and explicit mutations route before model; no guessing',()=>{
 a.deepEqual(M.command('我现在记忆空间里有啥'),{action:'list',file:null});
 a.deepEqual(M.command('打开 USER.md'),{action:'read',file:'USER.md'});
 a.deepEqual(M.command('记住：AGENT.md：先给结论'),{action:'add',file:'AGENT.md',text:'先给结论'});
 a.deepEqual(M.command('把 USER.md 里“回答简短”改成“先给结论”'),{action:'replace',file:'USER.md',query:'回答简短',text:'先给结论'});
 a.deepEqual(M.command('删除记忆：回答简短'),{action:'delete',file:null,query:'回答简短'});
 a.equal(M.command('清空记忆空间').action,'help');a.equal(M.command('今天有什么待办'),null);
 a.match(j,/if\(memoryCmd\)\{runMemoryCommand\(memoryCmd,token\);return;\}/);a.match(j,/!memoryCmd&&!cfg.key/);a.match(j,/memoryListPanel\(files\)/);a.match(j,/choiceForm\(\{title:cmd.action/);a.match(j,/memory.change\(hits\[idx\]/);
});
test('memory mutations use actual storage, preserve other entries, reject stale and failed writes',()=>{
 let raw='';const adapter={load:()=>raw,save:x=>{raw=x;return true;}};const store=M.createStore(adapter);
 store.remember('USER.md','回答简短');store.remember('MEMORY.md','回答简短');store.remember('AGENT.md','先给结论');
 const hits=store.matches('回答简短');a.equal(hits.length,2);const h=store.matches('回答简短','USER.md')[0];store.change(h,'先给结论，再给过程');
 a.throws(()=>store.change(h,null));a.equal(store.matches('回答简短').length,1);store.change(store.matches('回答简短')[0],null);a.equal(store.matches('回答简短').length,0);
 const loaded=M.createStore(adapter);a.match(loaded.snapshot().docs['USER.md'],/先给结论，再给过程/);a.match(loaded.snapshot().docs['AGENT.md'],/先给结论/);a.doesNotMatch(loaded.snapshot().docs['MEMORY.md'],/回答简短/);
 a.throws(()=>loaded.change(loaded.matches('先给结论','USER.md')[0],'密码：123'));
});
test('control leakage blocked in plain, quoted and wrapped cases, valid readonly dispatch unchanged',()=>{
 const cmd={tool:'list_topics',args:{query:'',offset:0}},raw=JSON.stringify(cmd);
 for(const value of [raw,JSON.stringify(raw),JSON.stringify({reply:JSON.stringify(raw)}),'“'+raw+'”','"'+raw,raw.slice(0,-2)]){a.equal(Client.displayReply(value),null);a.equal(Client.controlLike(value),true);}
 a.deepEqual(Core.parseReply(JSON.stringify({reply:JSON.stringify(raw)})),cmd);a.equal(Client.replyPrefix(JSON.stringify({reply:JSON.stringify(raw)})),'');a.deepEqual(Client.displayReply('"操作完成"'),{reply:'操作完成'});
 a.match(j,/v.reply&&NexaAgentClient.controlLike\?\.\(v.reply\)/);
});
test('real mounted SVG arrow, state-driven rotation, reader cards and mirrored assets',()=>{
 a.match(j,/disclosureChevron\('nexa-memory-audit-chevron'\)/);a.match(j,/setDisclosureTarget\(more,expanded\)/);a.match(j,/motion\?\.cancel\(\);expanded=!expanded/);a.match(c,/aria-expanded=true\]>\.nexa-fmv-disclosure-chevron\{transform:rotate\(180deg\)/);
 a.match(j,/type:'memory',files:mem.files/);a.match(j,/openMemoryDoc\(file,'chat'\)/);a.match(j,/openMemoryDoc\(file,'workspace',1\)/);
 for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa-agent-core.js','nexa-agent-client.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});