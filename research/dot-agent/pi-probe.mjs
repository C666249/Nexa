// DOT independent research. Only test code; no third-party source vendored.
// Input: fresh earendil-works/pi checkout at e029fe4c21d86dd47947e925aac775eab91bb0bd.
// Node 24.24.0. Example: node --permission --allow-fs-read="$PI" --allow-fs-read=./pi-probe.mjs pi-probe.mjs "$PI"
// Non-network fixture: direct import of the pinned TS agent loop and validator; not a production provider test.
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
if(!process.argv[2]) throw Error('Provide the pinned Pi checkout directory');
const source = p=>pathToFileURL(resolve(process.argv[2],'packages',p)).href;
const modules = new Map([
 ['@earendil-works/pi-schema',source('schema/src/index.ts')],
 ['@earendil-works/pi-schema/formats',source('schema/src/formats/index.ts')],
 // Resolve just the symbols used by agent-loop.ts through Pi's real implementations; no bundled model catalog.
 ['@earendil-works/pi-ai','data:text/javascript,'+encodeURIComponent(['event-stream','identity','transcript','validation']
   .map(n=>'export * from '+JSON.stringify(source('ai/src/utils/'+n+'.ts'))+';').join('\n'))]
]);
registerHooks({resolve(name,ctx,next){return modules.has(name)?{url:modules.get(name),shortCircuit:true}:next(name,ctx)}});
const {runAgentLoop,runToolCall}=await import(source('agent/src/agent-loop.ts'));
const {compile}=await import(source('schema/src/index.ts'));
const {createAssistantMessageEventStream}=await import(source('ai/src/utils/event-stream.ts'));
const schema={type:'object',properties:{todoId:{type:'string'},offsetMinutes:{type:'integer'},allow:{type:'boolean'}},
 required:['todoId','offsetMinutes'],additionalProperties:false};
const okay={todoId:'001',offsetMinutes:60};
let writes=[];
const tool={name:'shift',description:'fixture only',label:'shift',parameters:schema,
 async execute(id,params){writes.push(params);return {content:[{type:'text',text:'fixture'}],details:{id}}}};
const context={tools:[tool],messages:[]};
const call=(id,args=okay,name=tool.name)=>({type:'toolCall',name,id,arguments:args});
const response=(content,stopReason)=>({role:'assistant',content,stopReason,provider:'fixture',api:'fixture',model:'fixture',timestamp:10});
const opts={context,tools:[tool],assistantMessage:response([call('a')],'toolUse')};
const suite=[okay,{todoId:1,offsetMinutes:'60',allow:'true'},{todoId:'001',offsetMinutes:0,allow:null},
 {todoId:'001',offsetMinutes:true},{...okay,debug:true}];
const strict=compile(schema), rows=[];
for(const input of suite){
 const out=await runToolCall(call('t',input),opts);
 rows.push({input,strict:strict.check(input),pi:out.isError?false:writes.at(-1)});
}
assert.deepEqual(rows.map(x=>x.strict),[true,false,false,false,false]);
assert.deepEqual(rows.map(x=>x.pi),[okay,{todoId:'1',offsetMinutes:60,allow:true},{todoId:'001',offsetMinutes:0},{todoId:'001',offsetMinutes:1},false]);
writes=[];
await runToolCall(call('hook'),{...opts,beforeToolCall:async ({args})=>{args.offsetMinutes='not-an-integer'}});
assert.equal(writes[0].offsetMinutes,'not-an-integer');
const controller=new AbortController();
const cancelled=await runToolCall(call('blocked'),{...opts,signal:controller.signal,beforeToolCall: async()=>{controller.abort()}});
assert(cancelled.isError && writes.length===1);
const hookMutation=writes[0];
const last=response([{type:'text',text:'已完成'}],'stop');
async function replay(script,extra={}){
 writes=[]; let cursor=0; const events=[],requests=[];
 const messages=await runAgentLoop([{role:'user',content:'fixture only',timestamp:1}],context,
  {model:{provider:'fixture'},convertToLlm:x=>x,...extra},event=>events.push(event.type),undefined,
  (_model,ctx)=>{
   requests.push(ctx.messages.filter(m=>m.role==='toolResult').map(m=>m.toolCallId));
   const message=script[cursor++]; assert(message,'unexpected model turn');
   const stream=createAssistantMessageEventStream();
   stream.push({type:'done',message,reason:message.stopReason}); return stream;
  });
 const receipts=messages.filter(m=>m.role==='toolResult').map(m=>[m.toolCallId,m.isError]);
 return {requests,starts:events.filter(e=>e==='tool_execution_start').length,receipts,writes:writes.length,ended:events.at(-1)==='agent_end'};
}
const cut=await replay([response([call('c1'),call('c2')],'length'),last]);
assert.deepEqual(cut,{requests:[[],['c1','c2']],starts:2,receipts:[['c1',true],['c2',true]],writes:0,ended:true});
const repair=await replay([response([call('u',okay,'unavailable')],'toolUse'),response([call('good')],'toolUse'),last]);
assert.deepEqual(repair,{requests:[[],['u'],['u','good']],starts:2,receipts:[['u',true],['good',false]],writes:1,ended:true});
const bare=await replay([last]);
assert.equal(bare.writes,0); assert(bare.ended);
let forced=false;
const guard=await replay([last,response([call('fixed')],'toolUse'),last],{
 finishTurn:({toolResults})=>{if(!forced && !toolResults.length){forced=true;return {action:'continue'}}}
});
assert(guard.ended && guard.writes===1 && guard.requests.length===3);
console.log(JSON.stringify({node:process.version,rows,hookMutation,cancelBlocked:cancelled.isError,cut,repair,bare,guard},null,2));
