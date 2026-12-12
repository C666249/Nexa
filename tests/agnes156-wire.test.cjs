const {test}=require('node:test'),a=require('node:assert/strict');
const H=require('../ui/agent-harness'),C=require('../ui/nexa-agent-client');
const ag=C.nativeProfile({name:'agnes',key:'fixture'}),ds=C.nativeProfile({name:'deepseek',key:'fixture'});
const tool={name:'look',description:'read',parameters:{type:'object',properties:{},required:[]},access:'read'};
const call={id:'real-id',type:'function',function:{name:'look',arguments:'{}'}};
const json=(message,finish_reason='stop')=>Response.json({choices:[{index:0,message,finish_reason}]});
const sse=(...packets)=>new Response(packets.map(x=>'data: '+(typeof x==='string'?x:JSON.stringify(x))+'\n\n').join(''),{headers:{'content-type':'text/event-stream'}});
const p=(delta,finish_reason=null)=>({choices:[{index:0,delta,finish_reason}]});
const end=p({tool_calls:[{index:0,...call}]},'tool_calls');
const options={messages:[],tools:[]};
test('Agnes defaults to nonstream native calls, verifies original tool ID and full second turn',async()=>{
 let n=0,writes=0;const r=await H.run({cfg:ag,registry:[{...tool,execute:()=>{writes++;return {ok:true,value:'test-receipt'};}}],messages:[],fetcher:async(_,init)=>{
  const b=JSON.parse(init.body);a.equal(b.stream,false);a.equal(b.tool_choice,'auto');
  if(!n++)return json({tool_calls:[call]},'tool_calls');
  a.equal(b.messages.at(-1).tool_call_id,'real-id');a.equal(JSON.parse(b.messages.at(-1).content).value,'test-receipt');return json({content:'完成'});
 }});
 a.equal(r.text,'完成');a.equal(n,2);a.equal(writes,1);
});
test('Agnes alternate transport after a protocol error, no repeat on same wire',async()=>{
 const modes=[],events=[];let n=0;
 const r=await H.request(ag,{...options,event:e=>events.push(e),fetcher:async(_,init)=>{
  modes.push(JSON.parse(init.body).stream);return n++===0?json({content:''}):sse(end);
 }});
 a.deepEqual(modes,[false,true]);a.equal(r.tool_calls[0].id,'real-id');a.ok(events.some(e=>e.type==='transport_switch'&&e.detail==='P_EMPTY'));
 n=0;await a.rejects(H.run({cfg:ag,registry:[],messages:[],fetcher:async()=>{n++;return json({content:''});}}),{code:'protocol',detail:'P_EMPTY'});a.equal(n,2);
});
test('Agnes accepts clean EOF only with valid semantic terminal, DeepSeek unchanged',async()=>{
 const r=await H.request(ag,{...options,exact:true,fetcher:async()=>sse(end)});a.equal(r.tool_calls[0].type,'function');
 await a.rejects(H.request(ds,{...options,exact:true,fetcher:async()=>sse(end)}),{detail:'P_DONE_MISSING'});
 for(const bad of [sse(p({tool_calls:[{index:0,...call}]})),sse(p({tool_calls:[{index:0,...call}]},'stop')),sse(end,'[DONE]',end),sse(p({tool_calls:[{index:0,...call}]},'length'))]){
  await a.rejects(H.request(ag,{...options,exact:true,fetcher:async()=>bad}));
 }
});
test('Agnes buffered calls may omit redundant index or function type, never ID/name/arguments or explicit wrong type',async()=>{
 const noType={id:call.id,function:call.function};
 const r=await H.request(ag,{...options,exact:true,fetcher:async()=>sse(p({tool_calls:[noType]}),{choices:[{index:0,finish_reason:'tool_calls'}]},'[DONE]')});
 a.equal(r.tool_calls[0].id,call.id);a.equal(r.tool_calls[0].type,'function');
 for(const bad of [{...call,id:''},{...call,type:'custom'},{...call,function:{name:'look'}},{...call,function:{name:'',arguments:'{}'}}]){
  await a.rejects(H.request(ag,{...options,exact:true,fetcher:async()=>json({tool_calls:[bad]},'tool_calls')}));
 }
 await a.rejects(H.request(ds,{...options,exact:true,fetcher:async()=>json({tool_calls:[noType]},'tool_calls')}),{detail:'P_CALL_TYPE'});
});
test('Agnes malformed or textual tool markup cannot dispatch; diagnostics contain no response contents',async()=>{
 const raw='<tool_call>private-secret-sample</tool_call>';let n=0;
 await a.rejects(H.run({cfg:ag,registry:[{...tool,execute(){throw Error('must not execute');}}],messages:[],fetcher:async()=>{n++;return json({content:raw});}}),e=>e.code==='protocol'&&e.detail==='P_TEXT_TOOL'&&!e.message.includes(raw));
 a.equal(n,2);
});
test('Agnes exact canary remains two requests, 429 never alternates',async()=>{
 let n=0;await a.rejects(H.request(ag,{...options,fetcher:async()=>{n++;return new Response('',{status:429});}}),{code:'rate_limit'});a.equal(n,1);
 n=0;await a.rejects(H.probe(ag,{fetcher:async()=>{n++;return json({content:''});}}),{code:'protocol'});a.equal(n,1);
});
