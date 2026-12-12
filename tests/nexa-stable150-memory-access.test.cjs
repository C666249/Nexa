const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),M=require('../ui/nexa-agent-memory.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8');
function store(){let raw='';const m=M.createStore({load:()=>raw,save:x=>{raw=x;return true;}});return {m,reload:()=>M.createStore({load:()=>raw,save:()=>false})};}
test('screenshot commands resolve locally with automatic recall disabled',()=>{
 const {m,reload}=store();m.setting('enabled',false);
 const cmd=M.command('user. md里加一句每段先回复 xuanhao 你好');
 a.deepEqual(cmd,{action:'add',file:'USER.md',text:'每段先回复 xuanhao 你好'});
 a.deepEqual(M.command('我的记忆空间有啥'),{action:'list',file:null});
 a.deepEqual(M.command('现在你看不到我的记忆空间吗'),{action:'list',file:null});
 a.equal(m.remember(cmd.file,cmd.text),true);a.equal(m.remember(cmd.file,cmd.text),false);
 a.match(reload().snapshot().docs['USER.md'],/每段先回复 xuanhao 你好/);
 a.equal(reload().snapshot().enabled,false);a.equal(m.recall('回复').text,'');
 a.deepEqual(M.semantic(m.snapshot(),'xuanhao'),[]);
 a.equal(M.semantic(m.snapshot(),'xuanhao',true)[0].file,'USER.md');
 a.match(M.summarize(m.snapshot()),/xuanhao 你好/);
});
test('one-turn file-scoped consent permits evidence without changing recall or other turns',()=>{
 const {m}=store();m.remember('USER.md','晨间背英语');m.remember('MEMORY.md','另一个事实');m.setting('enabled',false);
 a.deepEqual(M.requestedFiles('分析 user. md 的习惯'),['USER.md']);
 a.equal(M.analysisIntent('分析 user. md 的习惯'),true);
 const no=M.createEvidence(m);a.throws(()=>no.read('USER.md'));
 const yes=M.createEvidence(m,0,['USER.md']);a.deepEqual(yes.inventory().files.map(f=>f.file),['USER.md']);
 a.equal(yes.read('USER.md').ok,true);a.match(yes.message().content,/晨间背英语/);
 a.throws(()=>yes.read('MEMORY.md'));a.doesNotMatch(yes.message().content,/另一个事实/);
 a.equal(m.snapshot().enabled,false);a.throws(()=>M.createEvidence(m).read('USER.md'));
});
test('actual authorization helper does not request model until local confirmation, never writes switch',()=>{
 const {m}=store();m.setting('enabled',false);const turn={text:'分析 USER.md 的习惯'};let calls=0,form,confirm,cancel,reply;
 const src=j.slice(j.indexOf(' function authorizeMemoryAnalysis('),j.indexOf(' function runMemoryCommand('));
 const env={turn,memory:m,NexaAgentMemory:M,generation:1,closed:false,choiceForm:(f,c,x)=>{form=f;confirm=c;cancel=x;},loop:()=>calls++,bubble:(_,s)=>reply=s,setBusy(){}};
 const authorize=new Function(...Object.keys(env),src+';return authorizeMemoryAnalysis;')(...Object.values(env));
 authorize({},1);a.equal(calls,0);a.equal(form.title,'仅本轮读取记忆');cancel();a.equal(calls,0);a.match(reply,/未授权/);
 authorize({},1);confirm([{id:'memoryAccess',selected:['allow']}]);a.equal(calls,1);a.deepEqual(turn.memoryGrant,['USER.md']);a.equal(m.snapshot().enabled,false);
 a.match(j,/if\(turn.memoryNeedsRead&&!memory.snapshot\(\).enabled\)\{authorizeMemoryAnalysis/);
});
test('mirrors remain byte identical',()=>{for(const p of ['nexa-agent.js','nexa-agent-memory.js','nexa-agent-core.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));});
