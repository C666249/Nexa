const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),M=require('../ui/nexa-agent-memory.js');
test('actual persistent memory docs, explicit command, candidate confirmation, dedupe and edit',()=>{
 let raw='';const adapter={load:()=>raw,save:s=>{raw=s;return true;}};let m=M.createStore(adapter);
 a.equal(M.names.length,5);a.match(m.snapshot().docs['AGENT.md'],/工作原则/);
 a.deepEqual(M.explicit('记住：以后笔记标题简洁'),{file:'USER.md',text:'以后笔记标题简洁'});
 a.equal(m.remember('USER.md','以后笔记标题简洁'),true);a.equal(m.remember('USER.md','以后笔记标题简洁'),false);
 a.equal(m.suggest('每次整理待办按紧急程度排序'),true);a.equal(m.suggest('每次整理待办按紧急程度排序'),false);
 a.equal(m.suggest('今天先完成作业'),false);a.equal(m.suggest('我喜欢什么？'),false);
 const p=m.snapshot().pending[0];m.review(p.id,true);m=M.createStore(adapter);a.equal(m.snapshot().pending.length,0);a.match(m.snapshot().docs['SKILLS.md'],/紧急程度/);
 m.edit('MEMORY.md','# 项目\n- Lunaxy 使用 Stable 版');a.match(m.recall('Lunaxy 项目').text,/Lunaxy/);a.doesNotMatch(m.recall('天气怎么样').text,/Lunaxy/);m.setting('enabled',false);a.equal(m.recall('Lunaxy').text,'');m.setting('suggest',false);a.equal(m.suggest('以后用短句回答'),false);
});
test('credential rejection, storage failure and corrupt store are fail-closed',()=>{
 const m=M.createStore({load:()=>'',save:()=>true});a.throws(()=>m.remember('USER.md','API Key: secret'));a.throws(()=>m.edit('AGENT.md','密码：123456'));a.equal(m.suggest('以后 API Key: secret'),false);
 const bad=M.createStore({load:()=>'{oops',save:()=>{throw Error('must not overwrite');}});a.equal(bad.blocked(),true);a.throws(()=>bad.edit('USER.md','x'));a.equal(bad.recall('x').text,'');
 const fail=M.createStore({load:()=>'',save:()=>false});a.throws(()=>fail.remember('USER.md','以后短句'));a.doesNotMatch(fail.snapshot().docs['USER.md'],/以后短句/);
});
test('runtime integration and native atomic store, all assets mirrored',()=>{
 const j=fs.readFileSync('ui/nexa-agent.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8'),k=fs.readFileSync('android/app/src/main/java/com/nexa/app/AgentMemoryStore.kt','utf8');
 a.match(j,/drawerNav.append\(memoryEntry\)/);a.match(j,/openReader\(\{title:file.replace/);a.match(j,/memory.edit\(file,editor.value\)/);a.match(j,/memory.recall\(turn.text\)/);a.match(j,/!remember&&!stats&&!localReminder&&!memoryCmd&&!cfg.key/);a.match(j,/memory.review\(p.id,accept\)/);a.match(k,/AtomicFile/);a.match(k,/file.failWrite/);a.ok(h.indexOf('src="nexa-agent-memory.js"')<h.indexOf('src="nexa-agent.js"'));
 for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa.css','todo.html'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});