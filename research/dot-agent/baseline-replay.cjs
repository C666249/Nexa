'use strict';
// DOT independent forensic replay. Node >=20, from the Nexa checkout.
// Requires both immutable release objects (fetch tags nexa-stable-153 and nexa-stable-154).
// Executes the pinned production JS modules and selected Work controller functions.
// No network: fake HTTP provider, empty local fixture, confirmation deliberately cancelled.
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const sha153='c3a9dc371bd8ec593c9db4d6177c0582260be165';
const sha154='365134fefd1f4e3b5d549550d7ae7cd2ef32994a';
const q='帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。';
const noop=()=>{};
function load(sha) {
  const src=file=>execFileSync('git',['show',sha+':ui/nexa-agent'+file+'.js'],{encoding:'utf8'});
  const cache={};
  function mod(name) {
    assert.ok(['-client','-output','-core','-work'].includes(name));
    if(!cache[name]){
      const m={exports:{}};
      new Function('module','require',src(name))(m,path=>mod(path.match(/^\.\/nexa-agent(-\w+)\.js$/)[1]));
      cache[name]=m.exports;
    }
    return cache[name];
  }
  const agent=src(''),start=agent.indexOf(' async function workRequest('),end=agent.indexOf(' function send(fromButton',start);
  assert.ok(start>=0&&end>start);
  return {W:mod('-work'),C:mod('-core'),client:mod('-client'),host:src('-host'),controller:agent.slice(start,end)};
}
async function replay({W,C,client,host,controller},mode) {
  const events=[],confirmations=[],answers=[],win={},todos=[];
  new Function('NexaAgentCore','window','todos','notes','noteTopics',host)(C,win,todos,[],[]);
  const runtime=C.createRuntime(win.NexaAgentHost);
  runtime.beginTurn?.(q);
  const route=W.intent(q),state=W.make(q,route);
  assert.deepEqual(route.steps,[]);
  const pairs=[1,2,3].flatMap(i=>[{tool:'create_todo',purpose:'创建第'+i+'天待办'},{tool:'set_reminder',purpose:'提醒第'+i+'天'}]);
  assert.deepEqual(W.blueprint(JSON.stringify({steps:pairs.slice(0,2)}),q).steps.map(s=>s.tool), ['create_todo','set_reminder','verify']);
  const plan={steps:[{tool:'search_notes',purpose:'可选参考资料'},{tool:'compose',purpose:'拟定计划'},...pairs]};
  const fetcher=async(url,init)=>{
    const body=JSON.parse(init.body),p=body.messages[0].content;
    assert.ok(!('tools' in body));
    let value;
    if(p.includes(W.protocol)){events.push('plan');value=plan;}
    else if(p.includes('仅为当前检索')){events.push('rewrite');value=mode==='valid'?{tool:'search_notes',args:{query:'阅读'}}:'没有参考笔记，可以直接制定计划。';}
    else if(p.includes('生成一个 search_notes')){events.push('search_notes');value={tool:'search_notes',args:{query:'六级阅读'}};}
    else if(p.includes('只完成当前步骤的分析')){events.push('compose');value={reply:'第一天精读，第二天计时，第三天复盘。'};}
    else if(p.includes('生成一个 create_todo')){events.push('create_todo proposal');value={tool:'create_todo',args:{text:'第一天精读'}};}
    else throw new Error('unexpected request');
    const content=typeof value==='string'?value:JSON.stringify(value);
    return Response.json({choices:[{message:{role:'assistant',content},finish_reason:'stop'}]});
  };
  const env={
    ...C,turn:{modelRound:0},history:[],generation:0,closed:false,lastWriteReceipt:null,aborter:null,
    NexaAgentClient:{...client,request:(cfg,opts)=>client.request(cfg,{...opts,fetcher})},
    NexaAgentMemory:{contextMessage:()=>null},NexaWork:W,window:win,runtime,
    config:()=>({name:'deepseek',key:'offline-fixture'}),memory:{blocked:()=>false,recall:()=>({count:0})},
    setBusy:noop,mountWork:noop,workMeta:{get:()=>({paint:noop})},beginTool:()=>noop,requestTrace:noop,
    finishRequestStage:noop,saveSession:()=>true,pendingOnly:()=>false,appendMemorySources:noop,
    bubble:(_,s)=>answers.push(s),showRead:noop,recordResult:noop,
    workConsent:async(_,summary)=>{confirmations.push(summary);throw Object.assign(Error('fixture cancelled'),{cancelled:true});}
  };
  const launch=new Function(...Object.keys(env),controller+';return launchWork;')(...Object.values(env));
  await launch(state);
  assert.equal(todos.length,0);
  return {events,phase:state.phase,approved:0,confirmationPanels:confirmations.length,completed:state.done.map(s=>s.tool),error:state.error,writes:todos.length};
}
(async()=>{
  const a=load(sha153),b=load(sha154);
  const versions=[a,b];
  for(const {client} of versions){
    await assert.rejects(client.request({name:'deepseek',key:'offline-fixture'},{
      messages:[{role:'user',content:q}],
      fetcher:async()=>Response.json({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'call_01',type:'function',function:{name:'search_todos',arguments:'{}'}}]},finish_reason:'tool_calls'}]})
    }),/当前协议不支持/);
  }
  const old=await replay(a,'plain'),next=await replay(b,'plain'),control=await replay(b,'valid');
  console.log(JSON.stringify({researcher:'Dot',sha153,sha154,nativeRejectedBoth:true,undercoverageAcceptedBoth:true,old,next,control},null,2));
  assert.deepEqual(old.events,['plan','search_notes','compose','create_todo proposal']);
  assert.deepEqual(next.events,['plan','search_notes','rewrite','rewrite']);
  assert.deepEqual(control.events,['plan','search_notes','rewrite','rewrite','compose','create_todo proposal']);
  assert.equal(old.phase,'paused');assert.equal(old.confirmationPanels,1);
  assert.equal(next.phase,'failed');assert.match(next.error,/有效 JSON/);assert.equal(next.confirmationPanels,0);
  assert.equal(control.phase,'paused');assert.equal(control.confirmationPanels,1);
})().catch(error=>{console.error(error);process.exitCode=1;});
