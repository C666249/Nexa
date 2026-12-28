const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const H=require('../ui/agent-harness'),N=require('../ui/nexa-agent-native'),C=require('../ui/nexa-agent-client');
const j=fs.readFileSync('ui/nexa-agent.js','utf8');
const json=(message,finish_reason='stop')=>Response.json({choices:[{message,finish_reason}]});
test('multimodal payload has a separate encoded image cap without relaxing text/control budget',async()=>{
 for(const name of ['agnes','deepseek']){
  const cfg=C.nativeProfile({name,key:'fixture'});let sent=0;
  const fetcher=async()=>{sent++;return json({content:'图片分析'});};
  const msg=(url,text='查看图片')=>[{role:'user',content:[{type:'text',text},{type:'image_url',image_url:{url}}]}];
  const url='data:image/jpeg;base64,'+'A'.repeat(200000);
  a.equal((await H.request(cfg,{messages:msg(url),tools:[],fetcher})).content,'图片分析');
  await a.rejects(H.request(cfg,{messages:msg(url,'x'.repeat(160000)),tools:[],fetcher}),{code:'budget'});
  await a.rejects(H.request(cfg,{messages:msg('data:image/jpeg;base64,'+'A'.repeat(8000000)),tools:[],fetcher}),{code:'media'});
  await a.rejects(H.request(cfg,{messages:msg('https://example.com/p.jpg'),tools:[],fetcher}),{code:'media'});
  a.equal(sent,1);
 }
});
test('legacy specialist decision conversion uses only native ask_user, validated semantic options',async()=>{
 const form={title:'请选择',questions:[{id:'q',label:'选哪个方案',multiple:false,options:[{id:'a',label:'手动改'},{id:'b',label:'重新操作'}]}]};
 for(const name of ['agnes','deepseek']){
  let count=0;const cfg=C.nativeProfile({name,key:'fixture'}),fetcher=async(_,init)=>{
   count++;const b=JSON.parse(init.body);a.deepEqual(b.tools.map(t=>t.function.name),['ask_user']);
   return json({tool_calls:[{id:'choice',type:'function',function:{name:'ask_user',arguments:JSON.stringify(form)}}]},'tool_calls');
  };
  const result=await N.choiceFromReply(cfg,'帮我处理笔记','方案一：手动改。方案二：重新操作。告诉我选 1 还是 2。',{fetcher});
  a.deepEqual(result.questions[0].options.map(o=>o.label),['手动改','重新操作']);
  a.equal(await N.choiceFromReply(cfg,'比较两种方法','方案一成本低，方案二更灵活。',{fetcher}),null);a.equal(count,1);
 }
});
test('UI connects live image content and native import preview, keeps photo bytes out of persisted history',()=>{
 a.match(j,/content:owner.inputParts\?\.length\?owner.inputParts:owner.text/);
 a.match(j,/const dedicated=!packet&&!turn.importMode&&/);
 a.match(j,/importSelection\(result.proposal,cfg,token\);handedOff=true/);
 a.match(j,/if\(active\(\)&&!handedOff\)/);
 a.match(j,/NexaNative.choiceFromReply\(NexaAgentClient.nativeProfile/);
 a.match(j,/function displaySent\(row,items\)\{if\(!items.length\)return;const names=items.map\(x=>\(\{name:String\(x.name\),note:String\(x.note\|\|''\)\}\)\)/);
 for(const p of ['nexa-agent.js','nexa-agent-native.js','agent-harness.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});

test('open-ended content questions are not finite-choice recovery triggers',()=>{
 for(const q of ['请告诉我新的标题。','请告诉我你的想法。','请确认具体内容。','请提供要修改的正文。'])a.equal(N.choiceNeeded(q),false,q);
 for(const q of ['告诉我选 1 还是 2。','请选择一种方案。','请确认是否执行。','回复编号即可。'])a.equal(N.choiceNeeded(q),true,q);
});

test('162 ordinary alternatives use semantic recovery without forcing an open-ended question into a panel',()=>{
 for(const q of ['你更倾向于保留原版，还是采用新版？','你希望用红色还是蓝色？','Would you prefer A or B?','你想选择纸质版还是电子版？'])a.equal(N.choiceNeeded(q),true,q);
 for(const q of ['请告诉我新的标题。','你觉得这篇文章的主题是什么？','建议先读原文，再整理笔记。'])a.equal(N.choiceNeeded(q),false,q);
});
test('162 explicit user attachment write intent, not data or automatic approval',()=>{
 for(const q of ['请分析这些附件','看看这张图片','只分析图片，不要写入'])a.equal(N.attachmentWriteIntent(q),false,q);
 for(const q of ['将图片内容新建待办','帮我把图片里的信息提炼成待办','根据图片设置待办提醒'])a.equal(N.attachmentWriteIntent(q),true,q);
});
test('162 mixed choice and write calls cannot dispatch either before the actual reply',async()=>{
 const schema={type:'object',properties:{},required:[],additionalProperties:false};let executions=0,n=0;
 const registry=['ask_user','write'].map((name,i)=>({name,description:name,parameters:schema,access:i?'write':'interaction',execute:()=>{executions++;return {ok:true};}}));
 const result=await H.run({cfg:C.nativeProfile({name:'agnes',key:'fixture'}),registry,messages:[],fetcher:async(_,init)=>{
  const b=JSON.parse(init.body);
  if(n++===0)return json({tool_calls:['write','ask_user'].map(name=>({id:name,type:'function',function:{name,arguments:'{}'}}))},'tool_calls');
  a.deepEqual(b.messages.slice(-2).map(m=>JSON.parse(m.content).code),['interaction_exclusive','interaction_exclusive']);
  return json({content:'请重新选择'});
 }});
 a.equal(result.state,'answer');a.equal(executions,0);
});
