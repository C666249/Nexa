const test = require('node:test');
const assert = require('node:assert/strict');
const client = require('../ui/nexa-agent-client.js');
const config = {key:'fixture',route:'primary'};
const record = data => 'data: '+JSON.stringify(data);
const choice = ({content,finish_reason}) => ({choices:[{delta:{content},finish_reason}]});
const ok = '正常工具外回复🌱';
const crPacket = record(choice({content:ok}))+'\r\r'+record(choice({finish_reason:'stop'}))+'\r\r';
const send = (fetcher, options={}) => client.request(config,{fetcher,messages:[],stream:true,...options});
const headers = {'Content-Type':'text/event-stream'};
const delay = (ms,value) => new Promise(resolve=>setTimeout(resolve,ms,value));

test('production SSE path accepts split UTF-8 and CR-only frames', async () => {
 const enc = new TextEncoder().encode(crPacket);
 const body = new ReadableStream({start(c){for(let i=0;i<enc.length;i+=2)c.enqueue(enc.slice(i,i+2));c.close();}});
 assert.equal((await send(async()=>new Response(body,{headers}))).text,ok);
});

test('actively cancelled request cannot publish a delayed model response or delta', async () => {
 const controller = new AbortController(), deltas=[];
 const completion = send(async()=>{await delay(60);return new Response(record(choice({content:ok}))+'\n\ndata: [DONE]\n\n',{headers});},
  {signal:controller.signal,onDelta:s=>deltas.push(s)});
 const check = assert.rejects(completion,/请求已取消/);
 controller.abort();await check;
 await delay(70);
 assert.deepEqual(deltas,[]);
});

test('absolute deadline stops a continuously active incomplete stream', async () => {
 let interval;
 const completion = send(async()=>new Response(new ReadableStream({
  start(c){interval=setInterval(()=>c.enqueue(new TextEncoder().encode(': heartbeat\n\n')),5);setTimeout(()=>{if(interval){clearInterval(interval);interval=null;c.close();}},120);},
  cancel(){clearInterval(interval);interval=null;}
 }),{headers}),{idle:35,totalTimeout:40});
 await assert.rejects(completion,/超过总时间/);
});

test('reader cancellation cannot hold an already completed model reply', async () => {
 let used=false;
 const fake={ok:true,status:200,headers:{get:()=>headers['Content-Type']},body:{getReader:()=>({
  read:async()=>used?{done:true}:{done:false,value:(used=true,new TextEncoder().encode(record(choice({content:ok}))+'\n\ndata: [DONE]\n\n'))},
  cancel:()=>delay(60)
 })}};
 const result=await Promise.race([send(async()=>fake),delay(25,'blocked')]);
 assert.equal(result.text,ok);
});

test('single oversized JSON or multi-line SSE event is rejected before parsing or preview', async () => {
 const noDelta=()=>assert.fail('invalid oversized payload reached preview');
 const big='x'.repeat(1100000);
 const whole=JSON.stringify({choices:[{message:{content:ok}}],padding:big});
 await assert.rejects(send(async()=>new Response(whole,{headers:{'Content-Type':'application/json'}}),
       {onDelta:noDelta}),/过大/);
 const multi=Array.from({length:60},()=> 'data: '+'Q'.repeat(1800)).join('\n');
 await assert.rejects(send(async()=>new Response(new ReadableStream({start(c){
   multi.split('\n').forEach(s=>c.enqueue(new TextEncoder().encode(s+'\n')));c.close();
 }}),{headers}),{onDelta:noDelta}),/过大/);
});
