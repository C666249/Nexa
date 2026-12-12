const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const H=require('../ui/agent-harness'),N=require('../ui/nexa-agent-native'),C=require('../ui/nexa-agent-client');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),k=fs.readFileSync('android/app/src/main/java/com/nexa/app/AgentInputStore.kt','utf8');
const response=(message,finish_reason='stop')=>Response.json({choices:[{message,finish_reason}]});
const call=(name,args)=>({id:name,type:'function',function:{name,arguments:JSON.stringify(args)}});
const ref='a'.repeat(32),url='data:image/jpeg;base64,'+'A'.repeat(1000);
test('native visual recall adds real pixels after matching tool receipt only when model calls the tool',async()=>{
 for(const name of ['agnes','deepseek']){
  let reads=0,round=0;const events=[],wire=[];
  const io={cfg:C.nativeProfile({name,key:'fixture'}),goal:'再看看刚才那张照片',messages:[{role:'user',content:'再看看刚才那张照片'}],now:Date.now,active:()=>true,requireAlarm:false,runtime:{},versions:{},imageRefs:[{ref,name:'photo.jpg'}],loadImage:id=>{reads++;a.equal(id,ref);return url;},event:e=>events.push(e),fetcher:async(_,init)=>{
   const b=JSON.parse(init.body);wire.push(b);
   if(!round++){a.ok(!init.body.includes(url));a.ok(b.tools.some(t=>t.function.name==='view_session_image'));return response({tool_calls:[call('view_session_image',{ref})]},'tool_calls');}
   const receipt=b.messages.at(-2);a.equal(receipt.role,'tool');a.equal(receipt.tool_call_id,'view_session_image');a.equal(JSON.parse(receipt.content).ok,true);a.ok(!receipt.content.includes(url));
   a.equal(b.messages.at(-1).content[1].image_url.url,url);return response({content:'这是图片的描述'});
  }};
  const result=await N.run(io);a.equal(result.state,'answer');a.equal(reads,1);a.equal(round,2);
  a.ok(events.some(e=>e.type==='media_request'&&e.count===1));
 }
});
test('unrelated chat, unknown refs and absent cached images never send image bytes',async()=>{
 for(const requested of [null,'b'.repeat(32),ref]){
  let reads=0,round=0;const result=await N.run({cfg:C.nativeProfile({name:'agnes',key:'fixture'}),goal:'解释一下',messages:[{role:'user',content:'解释一下'}],now:Date.now,active:()=>true,requireAlarm:false,runtime:{},versions:{},imageRefs:[{ref,name:'photo.jpg'}],loadImage:()=>{reads++;return '';},fetcher:async(_,init)=>{
   a.ok(!init.body.includes(url));
   if(!round++&&requested)return response({tool_calls:[call('view_session_image',{ref:requested})]},'tool_calls');
   return response({content:'没有原图时无法确认'});
  }});
  a.equal(result.state,'answer');a.equal(reads,requested===ref?1:0);
 }
});
test('media and write calls in same round never dispatch; invalid oversized recalled bytes stay out of subsequent requests',async()=>{
 let n=0,dispatched=0;const schema={type:'object',properties:{},required:[],additionalProperties:false};
 const registry=[{name:'image',access:'media',parameters:schema,execute:()=>{dispatched++;return {ok:true,media:'data:image/jpeg;base64,'+'A'.repeat(8000000)};}},{name:'write',access:'write',parameters:schema,execute:()=>{throw Error('must not write');}}];
 const r=await H.run({cfg:C.nativeProfile({name:'agnes',key:'fixture'}),registry,messages:[],fetcher:async(_,init)=>{
  const b=JSON.parse(init.body);
  if(n++===0)return response({tool_calls:[call('image',{}),call('write',{})]},'tool_calls');
  if(n===2){a.deepEqual(b.messages.slice(-2).map(m=>JSON.parse(m.content).code),['interaction_exclusive','interaction_exclusive']);return response({tool_calls:[call('image',{})]},'tool_calls');}
  a.equal(JSON.parse(b.messages.at(-1).content).code,'media');a.ok(init.body.length<100000);return response({content:'没有图片'});
 }});a.equal(r.state,'answer');a.equal(dispatched,1);
});
test('private cache uses references, same conversation and same provider; initial input unchanged',()=>{
 const source=j.slice(j.indexOf(' function imageRefsFor('),j.indexOf(' function openSentImage('));
 const list=new Function(source+';return imageRefsFor')(),p={url:'provider-a'};
 const rows=[{type:'message',role:'user',attachments:[{name:'a.jpg',imageRefs:[ref],imageProvider:'provider-a'},{name:'b.jpg',imageRefs:['b'.repeat(32)],imageProvider:'provider-b'}]}];
 a.deepEqual(list(rows,p),[{ref,name:'a.jpg'}]);a.deepEqual(list(rows,{url:'other'}),[]);
 a.match(j,/saveAgentImage\?\.\(currentSessionId,ref,url\)/);a.match(j,/deleteAgentImages\?\.\(id\)/);
 a.match(j,/content:owner.inputParts\?\.length\?owner.inputParts:owner.text/);
 a.match(k,/noBackupFilesDir/);a.match(k,/64L \* 1024 \* 1024/);a.match(k,/AtomicFile/);
 for(const p of ['nexa-agent.js','nexa-agent-native.js','agent-harness.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
