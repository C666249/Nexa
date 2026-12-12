const {test}=require('node:test'), assert=require('node:assert/strict');
const W=require('./chat-wire');
const call={id:'p0',type:'function',function:{name:'search',arguments:'{"q":"六级🙂"}'}};
const terminal=(msg,finish)=>({choices:[{index:0,message:msg,finish_reason:finish}]});
const pkt=(delta, finish_reason=null)=>({choices:[{index:0,delta,finish_reason}]});
const ev=x=>'data: '+(typeof x==='string'?x:JSON.stringify(x))+'\r\n\r\n';
const body=(text,n=1)=>{const b=new TextEncoder().encode(text);let i=0;return new ReadableStream({pull(s){if(i>=b.length)s.close();else{s.enqueue(b.slice(i,i+n));i+=n;}}});};
test('free Chinese and markdown never parse as actions',()=>{
 assert.equal(W.json(terminal({content:'**你好🙂**\n{"tool":"delete"}'},'stop')).content,'**你好🙂**\n{"tool":"delete"}');
});
test('Chat Completions intentional null content and native calls are accepted',()=>{
 assert.deepEqual(W.json(terminal({content:null,tool_calls:[call]},'tool_calls')).tool_calls,[call]);
});
test('abnormal finish and duplicate IDs reject whole bundle',()=>{
 for(const code of ['length','content_filter','aborted','insufficient_system_resource',null,'stop'])
   assert.throws(()=>W.json(terminal({content:'貌似完成',tool_calls:[call]},code)));
 assert.throws(()=>W.json(terminal({tool_calls:[call,call]},'tool_calls')),/bad_call_bundle/);
});
test('SSE Chinese and emoji split at every byte, two interleaved tool indices, args and DeepSeek reasoning',async()=>{
 const fragments=[pkt({reasoning_content:'推理🙂'}),pkt({tool_calls:[{index:1,id:'p1',type:'function',function:{name:'search',arguments:'{"q":"'}}]}),
 pkt({tool_calls:[{...call,index:0},{index:1,function:{arguments:'写作"}'}}]}),pkt({},'tool_calls'),'[DONE]'];
 const r=await W.sse(body(fragments.map(ev).join('')));
 assert.equal(r.reasoning_content,'推理🙂'); assert.deepEqual(r.tool_calls,[call,{...call,id:'p1',function:{name:'search',arguments:'{"q":"写作"}'}}]);
});
test('heartbeat, bare [DONE], EOF, terminal contradiction and invalid UTF8 do not permit tool execution',async()=>{
 const start=ev(pkt({tool_calls:[{...call,index:0}]}));
 for(const text of [start,': pulse\n\n'+start+ev('[DONE]'),start+ev(pkt({},'tool_calls')),start+ev(pkt({},'length'))+ev('[DONE]'),
   start+ev(pkt({tool_calls:[{index:0,id:'changed'}]}))+ev(pkt({},'tool_calls'))+ev('[DONE]'),
   start+ev(pkt({},'tool_calls'))+ev(pkt({content:'extra'}))+ev('[DONE]')])await assert.rejects(W.sse(body(text,7)));
 await assert.rejects(W.sse(new ReadableStream({start(c){c.enqueue(new Uint8Array([0xc3,0x28]));c.close();}})));
});
test('profile-only reasoning echo and explicit low-cost non-thinking profile',()=>{
 const m=[{role:'assistant',content:null,reasoning_content:'ephemeral',tool_calls:[call]},
          {role:'tool',tool_call_id:'p0',content:'{}'}];
 const d=W.payload(W.profiles.deepseekThinking,'deepseek-flash',m,[{}],true);
 const a=W.payload(W.profiles.agnes,'agnes-3.0-flash',m,[{}],true);
 assert.equal(d.messages[0].reasoning_content,'ephemeral'); assert.equal(d.messages[1].tool_call_id,'p0');
 assert.equal(d.tool_choice,undefined); assert.equal(a.tool_choice,'auto'); assert.ok(!('reasoning_content' in a.messages[0]));
 assert.equal(W.payload(W.profiles.deepseekPlain,'deepseek-flash',m,[],false).thinking.type,'disabled');
});
test('HTTP 429 is explicit, malformed JSON UTF-8 rejected',async()=>{
 const input={endpoint:'https://fixture.invalid/v1/chat/completions',key:'synthetic',model:'fixture',messages:[],tools:[],profile:W.profiles.agnes};
 await assert.rejects(W.ask({...input,fetcher:async()=>new Response('',{status:429})}),e=>e.code==='rate_limit');
 await assert.rejects(W.ask({...input,fetcher:async()=>new Response(new Uint8Array([0xc3,0x28]))}));
});
test('cancel wakes a stalled SSE read',async()=>{
 const c=new AbortController(), p=W.sse(new ReadableStream({}),c.signal);
 c.abort(); await assert.rejects(p,/cancelled/);
});
