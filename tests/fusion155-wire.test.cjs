const {test}=require('node:test'),a=require('node:assert/strict');
const H=require('../ui/agent-harness'),C=require('../ui/nexa-agent-client');
const cfg=C.nativeProfile({name:'deepseek',key:'synthetic'});
const call={type:'function',id:'first',function:{name:'probe_receipt',arguments:'{}'}};
const response=(message,finish_reason='stop')=>Response.json({choices:[{index:0,message,finish_reason}],usage:{total_tokens:17}});
const first=()=>response({content:null,tool_calls:[call],reasoning_content:'do-not-display'},'tool_calls');
const stream=(...data)=>new Response(data.map(x=>'data: '+x+'\n\n').join(''),{headers:{'content-type':'text/event-stream'}});
const opts={messages:[],tools:[]};
test('phone settings expose the isolated diagnostic and never downgrade native errors to legacy write parsing',()=>{
 const ui=require('node:fs').readFileSync('ui/nexa-agent.js','utf8');
 a.match(ui,/AgentHarness\.probe\(/);a.match(ui,/probeController\?\.abort/);a.doesNotMatch(ui,/owner\.nativeFallback=true/);
});
test('SSE needs semantic finish AND DONE, rejects extra frames, malformed call metadata and invalid UTF8',async()=>{
 const end=JSON.stringify({choices:[{delta:{tool_calls:[{index:0,...call}]},finish_reason:'tool_calls'}]});
 for(const r of [stream(end),stream(end,'[DONE]',end),response({tool_calls:[{...call,type:undefined}]},'tool_calls'),new Response(Uint8Array.of(0xc3,0x28))]){
  await a.rejects(H.request(cfg,{...opts,fetcher:async()=>r}),{code:'protocol'});
 }
});
test('absolute task timeout and cancellation settle even when fetch ignores abort',async()=>{
 const never=()=>new Promise(()=>{}),controller=new AbortController();
 const request=H.run({cfg,...opts,registry:[],fetcher:never,ttl:30});
 await a.rejects(request,{code:'budget'});
 const other=H.run({cfg,...opts,registry:[],fetcher:never,signal:controller.signal});
 setTimeout(()=>controller.abort(),10);await a.rejects(other,{code:'cancelled'});
});
test('budget counts actual HTTP attempts, context cap before request, 503 once, 429 never retries',async()=>{
 let n=0;
 const run=extra=>H.run({cfg,registry:[],messages:[{role:'user',content:'x'.repeat(50)}],fetcher:async()=>{n++;return new Response('',{status:415});},...extra});
 await a.rejects(run({maxRequests:1}),{code:'budget'});a.equal(n,1);
 await a.rejects(run({maxChars:30}),{code:'budget'});a.equal(n,1);
 n=0;const r=await run({fetcher:async()=>++n===1?new Response('',{status:503}):response({content:'OK'})});
 a.equal(n,2);a.equal(r.text,'OK');
 n=0;await a.rejects(run({fetcher:async()=>{n++;return new Response('',{status:429});}}),{code:'rate_limit'});a.equal(n,1);
});
test('two rounds on both profiles use only a fresh post-call receipt and original id; no reasoning or identifiers in report',async()=>{
 const receipts=new Set();
 for(const name of ['agnes','deepseek']){
  const requests=[];
  const result=await H.probe(C.nativeProfile({name,key:'synthetic'}),{fetcher:async(url,init)=>{
   const body=JSON.parse(init.body);requests.push(body);
   a.equal(body.tools.length,1);a.equal(body.tools[0].function.name,'probe_receipt');
   if(requests.length===1)return first();
   const m=body.messages.at(-1);a.equal(m.role,'tool');a.equal(m.tool_call_id,'first');
   a.equal(body.messages.at(-2).reasoning_content,name==='deepseek'?'do-not-display':undefined);
   const value=JSON.parse(m.content).receipt;a.match(value,/^[a-f0-9]{24}$/);receipts.add(value);
   a.ok(!JSON.stringify(requests[0]).includes(value));return response({content:value});
  }});
  a.equal(result.requests,2);a.equal(result.tokens,34);a.equal(result.ok,true);
  a.doesNotMatch(JSON.stringify(result),/synthetic|do-not-display|first|[a-f0-9]{24}/);
 }
 a.equal(receipts.size,2);a.equal(C.modelFor('deepseek','deepseek-chat'),'deepseek-flash');
});
test('canary refuses fake success, arbitrary tools, multiple calls or malformed arguments',async()=>{
 for(const bad of [[call,call],[{...call,function:{name:'delete_todo',arguments:'{}'}}],[{...call,function:{name:'probe_receipt',arguments:'{"extra":1}'}}],[call]]){
  let n=0;
  await a.rejects(H.probe(cfg,{fetcher:async()=>++n===1?response({tool_calls:bad},'tool_calls'):response({content:'OK'})}));
  a.equal(n,bad[0]===call&&bad.length===1?2:1);
 }
});
