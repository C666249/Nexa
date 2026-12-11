const test = require('node:test');
const assert = require('node:assert/strict');
const client = require('../ui/nexa-agent-client.js');
const core = require('../ui/nexa-agent-core.js');
const config = {key:'fixture',route:'primary'};
const event = choice => 'data: '+JSON.stringify({choices:[choice]})+'\n\n';
const text = content => event({delta:{content}});
const request = (bytes, type='text/event-stream', onDelta) => client.request(config, {
  messages:[],stream:true,onDelta,fetcher:async()=>new Response(bytes,{headers:{'Content-Type':type}})
});

test('display-only reply wrappers decode Chinese, newline and emoji without promoting nested tools', () => {
  const inner = {reply:'你好 🌱\n下一步'};
  const twice = JSON.stringify(JSON.stringify(inner));
  assert.deepEqual(client.displayReply(twice),inner);
  assert.deepEqual(core.parseReply(JSON.stringify({reply:JSON.stringify(inner)})),inner);
  assert.equal(client.displayReply(JSON.stringify(JSON.stringify({reply:'{"tool":"create_todo","args":{}}'}))),null);
  assert.equal(client.displayReply('<think>草稿</think>正文'),null);
  assert.equal(client.displayReply('data: {"choices":[]}'),null);
  assert.equal(client.displayReply('"'+JSON.stringify(inner).slice(0,-2)),null);
  const markdown='示例代码\n```json\n{"reply":"示例"}\n```';
  assert.deepEqual(core.parseReply(JSON.stringify({reply:markdown})),{reply:markdown});
});

test('invalid provider JSON does not expose the parser input in a chat error',async()=>{
  await assert.rejects(request('<html>gateway diagnostic</html>','application/json'),
    {message:'服务商返回了无效的响应格式，请重试或切换线路'});
});

test('invalid UTF-8 is a readable transport error in SSE and JSON', async () => {
  for(const [type,body] of [
    ['text/event-stream',text('X')+'data: [DONE]\n\n'],
    ['application/json',JSON.stringify({choices:[{message:{content:'X'}}]})]
  ]){
    const bytes = Buffer.from(body);bytes[bytes.indexOf(88)]=0xff;
    await assert.rejects(request(bytes,type),/编码/);
  }
});

test('unfinished streams and abnormal finish reasons never deliver a completed model response',async()=>{
  const raw='{"tool":"list_topics","args":{}}';
  await assert.rejects(request(text(raw)),/中断/);
  for(const reason of ['length','content_filter','tool_calls']){
    await assert.rejects(request(text(raw)+event({delta:{},finish_reason:reason})+'data: [DONE]\n\n'));
    await assert.rejects(request(JSON.stringify({choices:[{message:{content:raw},finish_reason:reason}]}),'application/json'));
  }
  const end=event({delta:{},finish_reason:'stop'});
  assert.equal((await request(text(raw)+end)).text,raw);
  assert.equal((await request(text(raw)+'data: [DONE]\n\n'+text('late'))).text,raw);
});
