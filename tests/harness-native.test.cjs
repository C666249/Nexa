const {test}=require('node:test'),a=require('node:assert/strict');
const C=require('../ui/nexa-agent-core.js'),H=require('../ui/agent-harness.js');
const profile=require('../ui/nexa-agent-client.js').nativeProfile;
const cfg={name:'deepseek',key:'fixture'},goal='查找近期记录';
const call=(id,name,args)=>({id,type:'function',function:{name,arguments:typeof args==='string'?args:JSON.stringify(args)}});
const reply=(text,...calls)=>Response.json({choices:[{finish_reason:calls.length?'tool_calls':'stop',message:{role:'assistant',content:text,...(calls.length?{tool_calls:calls}:{})}}]});
function stream(events){
 const bytes=new TextEncoder().encode(events.map(x=>'data: '+(typeof x==='string'?x:JSON.stringify(x))+'\r\n\r\n').join(''));
 return new Response(new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=5)c.enqueue(bytes.slice(i,i+5));c.close();}}),{headers:{'Content-Type':'text/event-stream'}});
}
const delta=(delta,finish_reason=null)=>({choices:[{index:0,delta,finish_reason}]});
function run(responses,opts={}){
 const sent=[],seen=[],events=[];
 const registry=C.nativeRegistry({read:(name,args)=>{seen.push([name,args]);return {ok:true,rows:[],total:0};}});
 const result=H.run({...opts,cfg:profile(opts.cfg||cfg),registry,messages:[{role:'user',content:goal}],event:e=>events.push(e),
  fetcher:async(url,init)=>{sent.push(JSON.parse(init.body));return responses.shift()();}});
 return result.then(r=>({r,seen,sent,events}));
}
test('ordinary Markdown stays text, control-looking content has no execution authority',async()=>{
 for(const body of ['**建议**\n\n1. 先读原文','{"tool":"search_todos","args":{}}']){
  const {r,seen}=await run([()=>reply(body)]);a.equal(r.text,body);a.equal(seen.length,0);
 }
});
test('DeepSeek interleaved UTF8 fragments -> real registered handlers -> correlated tool results; reasoning is transient',async()=>{
 const {r,sent,events,seen}=await run([()=>stream([
  delta({reasoning_content:'private'}),
  delta({tool_calls:[{index:1,...call('b','search_notes','{')},{index:0,...call('a','search_todos','{"query":"读')}]}),
  delta({tool_calls:[{index:0,function:{arguments:'书"}'}},{index:1,function:{arguments:'}'}}]},'tool_calls'),
  {choices:[],usage:{total_tokens:3}},'[DONE]']),()=>reply('可换个方向。')]);
 a.equal(sent[0].tool_choice,'auto');a.equal(sent[0].model,'deepseek-flash');
 const schema=sent[0].tools.find(x=>x.function.name==='search_todos').function.parameters;
 a.equal(schema.additionalProperties,false);a.equal(schema.properties.today.type,'boolean');
 a.deepEqual(seen.map(([n])=>n),['search_todos','search_notes']);a.equal(seen[0][1].query,'读书');
 const m=sent[1].messages;a.equal(m[1].reasoning_content,'private');a.deepEqual(m.slice(2).map(t=>[t.role,t.tool_call_id,JSON.parse(t.content).code]),[['tool','a','empty'],['tool','b','empty']]);
 a.equal(JSON.stringify({events,r}).includes('private'),false);a.equal(r.text,'可换个方向。');
});
test('Agnes buffered completion, bad arguments, changed query and recovery in one bounded conversation',async()=>{
 const calls=[call('a','guess',{}),call('b','search_notes',{xx:1}),call('c','read_note',{}),call('d','search_todos',{today:1}),call('e','search_notes','{')];
 const {sent,seen,r}=await run([()=>reply(null,...calls),()=>reply(null,call('f','search_notes',{query:'练习'})),()=>reply('建议另行拟定。')],{cfg:{name:'agnes',region:'china',key:'fixture'}});
 a.equal('thinking' in sent[0],false);a.equal(sent[0].model,'agnes-3.0-flash');
 const errors=sent[1].messages.slice(2).map(x=>JSON.parse(x.content));
 a.deepEqual(errors.map(x=>x.code),['unknown_tool','unknown_parameter','required','type','invalid_json']);
 a.equal(errors[1].field,'xx');a.deepEqual(errors[2].schema.required,['id']);a.equal(sent[2].messages[0].content,goal);
 a.equal(seen.length,1);a.equal(r.text,'建议另行拟定。');
});
test('registry hides local-only plannedAt, missing permission and prototype names',()=>{
 const reg=C.nativeRegistry({read(){},write(){}});
 a.ok(!reg.some(x=>x.name==='memory_manage'));a.ok(!reg.find(x=>x.name==='create_todo').parameters.properties.plannedAt);
 a.throws(()=>H.validate(reg,call('1','create_todo',{text:'x',plannedAt:1})),{code:'unknown_parameter'});
 a.throws(()=>H.validate(reg,call('1','constructor',{})),{code:'unknown_tool'});
 a.throws(()=>H.validate(reg,call('1','set_reminder',{id:'5',time:'明早'})),{code:'type'});
});
test('no tools on truncation, missing/duplicate ids, unfinished or malformed frames',async()=>{
 const c=call('x','search_notes',{}),part={tool_calls:[{index:0,...c}]};
 for(const response of [()=>stream([delta(part),'[DONE]']),()=>stream([delta(part,'length')]),()=>reply(null,c,c),()=>reply(null,{...c,id:''}),()=>stream(['{bad']),()=>stream([delta(part,'stop')]),()=>stream([delta(part,'tool_calls'),delta({content:'late'})])]){
  let runs=0;await a.rejects(H.run({cfg:profile(cfg),registry:C.nativeRegistry({read(){runs++;}}),messages:[],fetcher:async()=>response(),maxRounds:1}));
  a.equal(runs,0);
 }
});
test('cancelled late provider response cannot dispatch, repeated no progress stops',async()=>{
 const controller=new AbortController(),bad=()=>reply(null,call('a','search_todos',{}));
 await a.rejects(run([()=>{controller.abort();return bad();}],{signal:controller.signal}),{code:'cancelled'});
 const {sent,r}=await run([bad,bad,bad,bad]);a.ok(sent.length<=3);a.equal(r.state,'stalled');
});
test('429 is classified; explicit streaming refusal retries once without streaming and keeps schema',async()=>{
 await a.rejects(run([()=>new Response('',{status:429})]),{code:'rate_limit'});
 const {sent}=await run([()=>new Response('',{status:415}),()=>reply('正文')]);
 a.equal(sent[1].stream,false);a.deepEqual(sent[0].tools,sent[1].tools);
});
test('wire → 153 real Host ranked search → matching record + reminder evidence → next model step',async()=>{
 const win={},host=require('node:fs').readFileSync('ui/nexa-agent-host.js','utf8');
 const todos=[{id:15,text:'完成明早两篇仔细阅读',status:'todo',reminderAt:1893445200000},{id:16,text:'完成三篇仔细阅读',status:'todo'}];
 new Function('NexaAgentCore','window','todos','notes','noteTopics','getDateKey',host)(C,win,todos,[],[],()=>1);
 const runtime=C.createRuntime(win.NexaAgentHost);
 let turns=0;
 const result=await H.run({cfg:profile(cfg),messages:[{role:'user',content:'查完成两篇仔细阅读'}],registry:C.nativeRegistry({read:runtime.read}),
  fetcher:async(_,init)=>{
   const body=JSON.parse(init.body);
   if(!turns++)return reply(null,call('search-id','search_todos',{query:'完成两篇仔细阅读'}));
   const observed=body.messages.at(-1),r=JSON.parse(observed.content);
   a.equal(observed.tool_call_id,'search-id');a.equal(r.total,1);a.equal(r.rows[0].id,15);
   a.equal(r.rows[0].reminderAt,todos[0].reminderAt);a.equal(r.rows[0].match.mode,'omission');
   return reply('完成明早两篇仔细阅读');
  }});
 a.equal(result.text,todos[0].text);a.equal(turns,2);
});
test('aborting blocked SSE and timing out after first event never release partial calls',async()=>{
 let cancelled=false;
 const response=()=>new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"hello"}}]}\n\n'));},cancel(){cancelled=true;}}),{headers:{'content-type':'text/event-stream'}});
 await a.rejects(H.request({...profile(cfg),deadline:20},{messages:[],tools:[],fetcher:response}),{code:'timeout'});
 a.ok(cancelled);
});
