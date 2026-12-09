/* Keyboard-aware Agent sheet and bounded model/tool loop. */
(function(){
 'use strict';
 const {createRuntime,parseReply,systemPrompt,readOnly,own}=NexaAgentCore;
 const runtime=createRuntime(NexaAgentHost),$=id=>document.getElementById(id);
 const modal=$('aiChatModal'),messages=$('aiChatMessages'),input=$('aiChatInput'),sendBtn=$('aiChatSend'),providerBtn=$('aiProviderBtn');
 if(!modal||!messages||!input||!sendBtn||!providerBtn)return;
 modal.classList.add('nexa-agent');
 const title=modal.querySelector('.ai-chat__title');title.textContent='Nexa Agent';
 const sub=document.createElement('span');sub.className='nexa-agent-subtitle';sub.textContent='理解意图 · 调用工具';title.append(sub);
 input.placeholder='告诉我你想查找或处理什么…';sendBtn.textContent='↑';providerBtn.title='配置模型与 API Key';
 const suggest=$('aiChatSuggestions');suggest.replaceChildren();
 const button=(text,fn,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=text;if(primary)b.className='primary';b.onclick=fn;return b;};
 ['列出未完成待办','搜索我的笔记','列出所有主题','帮我创建待办'].forEach(t=>{const b=button(t,()=>{input.value=t;input.focus();});b.className='ai-chat__chip';suggest.append(b);});
 messages.replaceChildren();
 let history=[],generation=0,busy=false,aborter=null,pending=null,closed=true,statusNode=null;
 const cfgPanel=document.createElement('div');cfgPanel.className='nexa-agent-settings';cfgPanel.hidden=true;
 const modelSelect=document.createElement('select');[['agnes','Agnes'],['deepseek','DeepSeek']].forEach(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;modelSelect.append(o);});
 modelSelect.setAttribute('aria-label','AI 模型');
 const keyInput=document.createElement('input');keyInput.type='password';keyInput.placeholder='API Key（留空保留已有密钥）';keyInput.autocomplete='off';keyInput.setAttribute('aria-label','API Key');
 const privacy=document.createElement('p');privacy.textContent='使用你自己的 API Key。模型提供商会收到你的消息和本次检索返回的必要数据；密钥保存在本机，不进入聊天历史。';
 const settingsActions=document.createElement('div');settingsActions.className='nexa-agent-controls';
 settingsActions.append(button('保存',()=>{
  if(busy)return;const name=modelSelect.value,k=keyInput.value.trim();
  if(k){try{localStorage.setItem('todo_ai_'+name+'_key',k);}catch(e){bubble('ai','密钥保存失败');return;}}
  setAiProvider(name);keyInput.value='';cfgPanel.hidden=true;history=[];runtime.clear();bubble('ai','已切换到 '+providerBtn.textContent+'，可以继续对话。');
 },true),button('取消',()=>{keyInput.value='';cfgPanel.hidden=true;}),button('清空密钥',()=>{
  if(busy)return;localStorage.removeItem('todo_ai_'+modelSelect.value+'_key');keyInput.value='';bubble('ai','已清除该模型的本机密钥。');
 }));
 cfgPanel.append(modelSelect,keyInput,privacy,settingsActions);suggest.after(cfgPanel);
 function config(){const name=getAiProvider()==='deepseek'?'deepseek':'agnes',p=AI_PROVIDERS[name];return {name,endpoint:p.endpoint,model:p.model,key:localStorage.getItem('todo_ai_'+name+'_key')||p.apiKey||''};}
 const scroll=()=>{messages.scrollTop=messages.scrollHeight;};
 function bubble(role,text){
  const row=document.createElement('div');row.className='ai-chat__msg ai-chat__msg--'+role;
  const box=document.createElement('div');box.className='ai-chat__bubble';box.textContent=String(text);row.append(box);messages.append(row);scroll();return row;
 }
 function panel(title,body){
  const p=document.createElement('section');p.className='nexa-agent-tool-panel';const h=document.createElement('strong');h.textContent=title;p.append(h);
  if(body){const t=document.createElement('p');t.textContent=body;p.append(t);}messages.append(p);scroll();return p;
 }
 function addRecords(p,rows){
  (rows||[]).forEach(r=>{
   const kind=({todo:'Todo',note:'Note',topic:'Topic'})[r.kind];if(!kind)return;
   const b=document.createElement('button');b.className='nexa-agent-record';b.type='button';
   const text=document.createElement('span');text.textContent=r.title||'未命名';
   const small=document.createElement('small');small.textContent=r.detail||r.kind;text.append(small);
   b.append(text,document.createTextNode('›'));b.dataset['nexa'+kind]=String(r.id);b.onclick=()=>{closeAiChat();};p.append(b);
  });
 }
 function showRead(name,a,result){
  const label={search_todos:'Todo 检索结果',search_notes:'Note 检索结果',list_topics:'主题列表'}[name];
  const p=panel(label,'共 '+result.total+' 项 · 当前显示 '+result.rows.length+' 项');addRecords(p,result.rows);
  if(result.next_offset!==null){
   const controls=document.createElement('div');controls.className='nexa-agent-controls';
   const b=button('查看更多',()=>{if(busy)return;try{b.disabled=true;const next={...a,offset:result.next_offset};const r=runtime.read(name,next);showRead(name,next,r);recordResult(name,r);}catch(e){bubble('ai',e.message);b.disabled=false;}});
   controls.append(b);p.append(controls);
  }
  scroll();
 }
 function setBusy(on,text){
  busy=on;sendBtn.disabled=on;providerBtn.disabled=on;
  if(statusNode){statusNode.remove();statusNode=null;}
  if(on&&text){statusNode=document.createElement('div');statusNode.className='nexa-agent-status';statusNode.textContent=text;messages.append(statusNode);}
  scroll();
 }
 function recordResult(name,result){history.push({role:'user',content:JSON.stringify({tool_result:name,result})});}
 async function request(cfg,token){
  if(token!==generation||closed)throw Error('已取消');
  const controller=new AbortController();aborter=controller;const timeout=setTimeout(()=>controller.abort(),45000);
  try{
   const resp=await fetch(cfg.endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+cfg.key},body:JSON.stringify({model:cfg.model,messages:[{role:'system',content:systemPrompt(new Date().toLocaleString('zh-CN'))},...history.slice(-32)],max_tokens:1800,temperature:.1,stream:false}),signal:controller.signal});
   if(!resp.ok)throw Error('模型请求失败 HTTP '+resp.status+'，请检查网络、API Key 或账户额度。');
   const data=await resp.json();return parseReply(data?.choices?.[0]?.message?.content);
  }finally{clearTimeout(timeout);if(aborter===controller)aborter=null;}
 }
 function confirmPlan(plan,cfg,token,remaining){
  const p=panel('确认工具操作',plan.summary);addRecords(p,plan.rows);
  const controls=document.createElement('div');controls.className='nexa-agent-controls';let decided=false;
  function settle(){if(decided)return false;decided=true;controls.querySelectorAll('button').forEach(b=>b.disabled=true);pending=null;return true;}
  pending={cancel:()=>{if(settle()){p.append(document.createTextNode('已取消'));recordResult(plan.name,{ok:false,cancelled:true});}}};
  controls.append(button('确认执行',()=>{
   if(token!==generation||closed||!settle())return;
   try{
    const r=runtime.execute(plan);const p2=panel(r.ok?'工具执行完成':'工具执行结果',r.message);addRecords(p2,r.rows);recordResult(plan.name,r);
    if(r.ok&&remaining>0)loop(cfg,token,remaining);else setBusy(false);
   }catch(e){const error={ok:false,message:e.message||'执行失败，请检查实际数据'};recordResult(plan.name,error);panel('未确认成功',error.message);setBusy(false);}
  },true),button('取消',()=>{if(pending){pending.cancel();setBusy(false);}}));
  p.append(controls);setBusy(true,'等待你的确认');
 }
 async function loop(cfg,token,remaining=10){
  try{
   while(remaining-->0&&token===generation&&!closed){
    setBusy(true,'模型正在理解与规划…');const v=await request(cfg,token);if(token!==generation||closed)return;
    history.push({role:'assistant',content:JSON.stringify(v)});
    if(own(v,'reply')){bubble('ai',v.reply);setBusy(false);return;}
    if(readOnly(v.tool)){try{const r=runtime.read(v.tool,v.args);showRead(v.tool,v.args,r);recordResult(v.tool,r);}catch(e){recordResult(v.tool,{ok:false,message:e.message});}}
    else{try{const plan=runtime.prepare(v.tool,v.args);confirmPlan(plan,cfg,token,remaining);return;}catch(e){recordResult(v.tool,{ok:false,message:e.message});}}
   }
   if(token===generation&&!closed){bubble('ai','本轮工具调用达到上限。可以继续描述下一步。');setBusy(false);}
  }catch(e){if(token===generation&&!closed){bubble('ai',e.name==='AbortError'?'请求超时，请重试。':e.message||'模型请求失败');setBusy(false);}}
 }
 function settings(){if(busy)return;cfgPanel.hidden=!cfgPanel.hidden;modelSelect.value=getAiProvider()==='deepseek'?'deepseek':'agnes';keyInput.value='';}
 function send(){
  if(busy||closed)return;const text=input.value.trim();if(!text)return;
  if(text.length>12000){bubble('ai','单条消息太长，请分段发送。');return;}
  const cfg=config();if(!cfg.key){bubble('ai','请先点击右上角模型名称，配置有效的 '+providerBtn.textContent+' API Key。');cfgPanel.hidden=false;modelSelect.value=cfg.name;return;}
  cfgPanel.hidden=true;input.value='';bubble('user',text);history.push({role:'user',content:text});if(history.length>48)history=history.slice(-32);loop(cfg,++generation);
 }
 bubble('ai','你好，我可以查询、创建和整理 Todo、Note 与主题。你可以先说“列出未完成待办”，也可以直接描述你要完成的操作。写入前我会展示具体对象，请你确认。');
 window.NexaAgent={send,settings,onOpen(){closed=false;},onClose(){closed=true;generation++;aborter?.abort();aborter=null;if(pending)pending.cancel();setBusy(false);cfgPanel.hidden=true;keyInput.value='';}};
})();
