const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),css=fs.readFileSync('ui/nexa.css','utf8');
const section=(from,to)=>a.slice(a.indexOf(from),a.indexOf(to,a.indexOf(from)+from.length));
test('model stages reflect actual request events, and do not claim unseen tools or reasoning',async()=>{
 const {request}=require('../ui/nexa-agent-client.js');
 const enc=new TextEncoder(),events=[];
 const response=new Response(new ReadableStream({start(controller){
  for(const chunk of ['data: {"choices":[{"delta":{"reasoning_content":"private"}}]}\n\n','data: {"choices":[{"delta":{"content":"{}"}}]}\n\n','data: [DONE]\n\n'])controller.enqueue(enc.encode(chunk));
  controller.close();
 }}),{headers:{'content-type':'text/event-stream'}});
 await request({name:'deepseek',key:'fixture-only'},{stream:true,messages:[],fetcher:async()=>response,onRoute:()=>events.push('send'),onPhase:p=>events.push(p),onDelta:()=>events.push('stream')});
 assert.deepEqual(events,['send','response','reasoning','stream']);
 const labels=[],scope={turn:{modelRound:2,items:[]},statusText:s=>labels.push(s)};
 vm.runInNewContext(section(' function requestProgress(',' // Stable physical button')+';this.progress=requestProgress;',scope);
 scope.progress('send');scope.turn.items.push({kind:'tool',state:'success'});scope.progress('send');
 assert.match(labels[0],/发送请求.*第 2 轮/);assert.match(labels[1],/工具结果交给模型/);assert.doesNotMatch(labels.join(''),/百分比|预计|private/);
 assert.match(a,/clearInterval\(statusTimer\)/);
});
function fileHarness({host=true,throws=false}={}){
 const log=[],callbacks=new Map(),timers=[],turn={success:0},line={},node=()=>({dataset:{},classList:{add(){}},append(){},prepend(){},querySelector(k){return k==='p'?line:{};}});
 let requestId;
 const messages={},statusNode=null,bridge=host?{createAgentFile(id){requestId=id;if(throws)throw Error('fixture');}}:null;
 const env={Date,Math,JSON,Number,Promise,String,turn,messages,statusNode,fileCallbacks:callbacks,window:{AndroidBridge:bridge},AndroidBridge:bridge,closed:false,fileSeq:0,
  panel:node,artifactMeta:new WeakMap(),document:{createElement:node},
  setTimeout:f=>{timers.push(f);return 0;},clearTimeout(){},promoteBrowseIfSettled(){},scroll(){},saveSession(){},statusText:t=>log.push(t),beginTool:label=>state=>log.push([label,state]),fileControls:()=>log.push('controls'),fileSuccess:(p,f)=>log.push('success:'+f)};
 vm.runInNewContext(section(' function fileCard(',' const outputHooks=')+';this.create=fileCard;',env);
 const promise=env.create('假数据','docx','合成文本',{track:true});
 return {callbacks, get id(){return requestId;},log,timers,promise,turn,line,deliver(data){const cb=callbacks.get(requestId);callbacks.delete(requestId);cb?.(data);}};
}
test('Word output waits for native success; success attaches one short completion only then',async()=>{
 const h=fileHarness();let complete=false;h.promise.then(()=>{complete=true;});await Promise.resolve();
 assert.equal(complete,false);assert.ok(!h.log.includes('success:docx'));
 h.deliver({ok:true,id:'fixture-file',name:'测试.docx',format:'docx',size:4096});
 h.deliver({ok:true,id:'fixture-file',name:'测试.docx',format:'docx',size:4096});
 assert.equal(await h.promise,true);assert.equal(h.turn.success,1);
 assert.equal(h.log.filter(x=>x==='success:docx').length,1);assert.match(h.line.textContent,/4 KB/);
 assert.match(a,/await renderOutput\(v.output,token\);if\(token!==generation\|\|closed\)return/);
 assert.match(a,/restoreFile[\s\S]*fileControls\(actions,meta\);if\(meta.file\)fileSuccess/);
 assert.match(a,/snapshotRows[\s\S]*\.nexa-agent-file-success/);
});
test('Word failure, missing host, bad acknowledgement, and timeout never show completion',async()=>{
 for(const [options,action] of [[{},h=>h.deliver({ok:false,error:'fixture failure'})],[{},h=>h.deliver({ok:true,id:'fixture',name:'test',format:'pdf',size:4})],[{},h=>{h.timers[0]();h.deliver({ok:true,id:'late',name:'late',format:'docx',size:4});}],[{host:false},()=>{}],[{throws:true},()=>{}]]){
  const h=fileHarness(options);action(h);assert.equal(await h.promise,false);assert.equal(h.turn.success,0);assert.ok(!h.log.includes('success:docx'));assert.ok(h.line.textContent);
 }
});
test('larger high-contrast typography applies to assistant replies, not user bubbles',()=>{
 const style=css.slice(css.indexOf('/* Stable 105'));
 assert.match(style,/\.ai-chat__msg--ai \.ai-chat__bubble\{color:#15181b;font-size:16px/);
 assert.doesNotMatch(style,/\.ai-chat__msg--user/);
 assert.match(style,/h2\{font-size:1\.32em/);
 for(const p of ['nexa-agent.js','nexa-agent-client.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
