/* Keyboard-aware Agent sheet and bounded model/tool loop. */
(function(){
 'use strict';
 const {createRuntime,parseReply,systemPrompt,readOnly,own}=NexaAgentCore;
 const runtime=createRuntime(NexaAgentHost),$=id=>document.getElementById(id);
 const modal=$('aiChatModal'),messages=$('aiChatMessages'),input=$('aiChatInput'),sendBtn=$('aiChatSend'),providerBtn=$('aiProviderBtn');
 if(!modal||!messages||!input||!sendBtn||!providerBtn)return;
 document.body.append(modal);
 modal.classList.add('nexa-agent');modal.setAttribute('aria-hidden','true');
 const sheet=modal.querySelector('.ai-chat-modal__content'),header=sheet.querySelector('.ai-chat__header');
 sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-label','Nexa Agent');sheet.tabIndex=-1;
 sheet.querySelectorAll('.nexa-sheet-grab').forEach(el=>el.remove());
 const grab=document.createElement('div');grab.className='nexa-agent-grab';grab.setAttribute('aria-hidden','true');header.prepend(grab);
 const title=modal.querySelector('.ai-chat__title');title.textContent='Nexa Agent';
 const sub=document.createElement('span');sub.className='nexa-agent-subtitle';sub.textContent='理解意图 · 调用工具';title.append(sub);
 input.placeholder='告诉我你想查找或处理什么…';sendBtn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';$('aiChatClose').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';$('aiChatClose').setAttribute('aria-label','关闭助手');providerBtn.title='点击切换模型 · 长按设置';providerBtn.setAttribute('aria-label','点击切换模型，长按配置');
 const suggest=$('aiChatSuggestions');suggest.replaceChildren();
 const button=(text,fn,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=text;if(primary)b.className='primary';b.onclick=fn;return b;};
 ['列出未完成待办','搜索我的笔记','列出所有主题','帮我创建待办','统计笔记使用','生成思维导图'].forEach(t=>{const b=button(t,()=>{input.value=t;input.focus();});b.className='ai-chat__chip';suggest.append(b);});
 messages.replaceChildren();
 let history=[],generation=0,busy=false,aborter=null,pending=null,closed=true,statusNode=null;
 const cfgPanel=document.createElement('div');cfgPanel.className='nexa-agent-settings';cfgPanel.hidden=true;
 const modelSelect=document.createElement('div');modelSelect.className='nexa-agent-models';modelSelect.setAttribute('role','group');modelSelect.setAttribute('aria-label','AI 模型');
 let selectedModel='agnes';
 const choices=[['agnes','Agnes'],['deepseek','DeepSeek']].map(([value,label])=>{const b=button(label,()=>{modelSelect.value=value;keyInput.value='';refreshChoices();});b.dataset.model=value;modelSelect.append(b);return b;});
 Object.defineProperty(modelSelect,'value',{get:()=>selectedModel,set:value=>{selectedModel=value==='deepseek'?'deepseek':'agnes';choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===selectedModel)));}});
 modelSelect.value='agnes';
 const regions=[['international','国际站'],['china','中国站']],routeChoices=[['auto','自动备用'],['primary','主线路'],['alternate','备用优先']];
 const regionRow=document.createElement('div'),routeRow=document.createElement('div'),modelRow=document.createElement('div');
 let region='international',route='auto',agnesModel='agnes-3.0-flash';
 function choiceRow(el,options,get,set){el.className='nexa-agent-models nexa-agent-config-row';el.replaceChildren();options.forEach(([v,t])=>{const b=button(t,()=>{set(v);refreshChoices();});b.setAttribute('aria-pressed',String(get()===v));el.append(b);});}
 function keySlot(name,r){return name==='agnes'&&r==='china'?'todo_ai_agnes_china_key':'todo_ai_'+name+'_key';}
 function refreshChoices(){const ag=modelSelect.value==='agnes';regionRow.hidden=routeRow.hidden=modelRow.hidden=!ag;routeRow.hidden=!ag||region==='china';
  choiceRow(regionRow,regions,()=>region,v=>{region=v;keyInput.value='';});
  choiceRow(routeRow,routeChoices,()=>route,v=>{route=v;});
  choiceRow(modelRow,NexaAgentClient.models.map(m=>[m,m.replace('agnes-','').replace('-flash',' Flash')]),()=>agnesModel,v=>{agnesModel=v;});
  const stored=localStorage.getItem(keySlot(modelSelect.value,region));keyInput.placeholder=stored?'API Key（已保存，留空保留）':'请输入当前站点的 API Key';
 }
 function loadChoices(){region=localStorage.getItem('todo_ai_agnes_region')==='china'?'china':'international';route=localStorage.getItem('todo_ai_agnes_route')||'auto';agnesModel=NexaAgentClient.modelFor('agnes',localStorage.getItem('todo_ai_agnes_model'));refreshChoices();}
 const keyInput=document.createElement('input');keyInput.type='password';keyInput.placeholder='API Key（留空保留已有密钥）';keyInput.autocomplete='off';keyInput.setAttribute('aria-label','API Key');
 const privacy=document.createElement('p');privacy.textContent='使用你自己的 API Key。模型提供商会收到你的消息和本次检索返回的必要数据；密钥保存在本机，不进入聊天历史。';
 const settingsActions=document.createElement('div');settingsActions.className='nexa-agent-controls';
 settingsActions.append(button('保存',()=>{
  if(busy)return;const name=modelSelect.value,k=keyInput.value.trim();
  if(k){try{localStorage.setItem(keySlot(name,region),k);}catch(e){bubble('ai','密钥保存失败');return;}}
  if(name==='agnes'){localStorage.setItem('todo_ai_agnes_region',region);localStorage.setItem('todo_ai_agnes_route',route);localStorage.setItem('todo_ai_agnes_model',agnesModel);}
  setAiProvider(name);keyInput.value='';cfgPanel.hidden=true;history=[];runtime.clear();bubble('ai','已切换到 '+providerBtn.textContent+'，可以继续对话。');
 },true),button('取消',()=>{keyInput.value='';cfgPanel.hidden=true;}),button('清空密钥',()=>{
  if(busy)return;localStorage.removeItem(keySlot(modelSelect.value,region));refreshChoices();keyInput.value='';bubble('ai','已清除该模型的本机密钥。');
 }));
 const connection=document.createElement('p');connection.className='nexa-agent-connection';connection.setAttribute('role','status');
 const testConnection=button('测试连接',async()=>{if(busy)return;const name=modelSelect.value,cfg={name,region,route,model:agnesModel,key:keyInput.value.trim()||localStorage.getItem(keySlot(name,region))||''};
  testConnection.disabled=true;try{const out=await NexaAgentClient.request(cfg,{maxTokens:16,messages:[{role:'user',content:'只回复 OK'}],onRoute:(url,backup)=>{connection.textContent=(backup?'测试备用线路 · ':'测试 · ')+new URL(url).hostname;}});connection.textContent='连接成功 · '+new URL(out.route).hostname+' · '+out.model;}catch(e){connection.textContent=e.message;}finally{testConnection.disabled=false;}});
 settingsActions.prepend(testConnection);
 cfgPanel.append(modelSelect,regionRow,routeRow,modelRow,keyInput,privacy,settingsActions,connection);suggest.after(cfgPanel);loadChoices();
 function config(){const name=getAiProvider()==='deepseek'?'deepseek':'agnes',r=localStorage.getItem('todo_ai_agnes_region')==='china'?'china':'international';return {name,region:r,route:localStorage.getItem('todo_ai_agnes_route')||'auto',model:NexaAgentClient.modelFor(name,localStorage.getItem('todo_ai_agnes_model')),key:localStorage.getItem(keySlot(name,r))||''};}
 let follow=true,manualScroll=false;
 const atBottom=()=>messages.scrollHeight-messages.clientHeight-messages.scrollTop<32;
 const manual=()=>{manualScroll=true;follow=false;messages.classList.remove('agent-following');};
 messages.addEventListener('touchstart',manual,{passive:true});
 for(const type of ['touchend','touchcancel'])messages.addEventListener(type,()=>{manualScroll=false;follow=atBottom();},{passive:true});
 messages.addEventListener('wheel',()=>{follow=false;messages.classList.remove('agent-following');},{passive:true});
 messages.addEventListener('scroll',()=>{if(!manualScroll&&!messages.classList.contains('agent-following'))follow=atBottom();},{passive:true});
 let scrollFrame=0;const scroll=(force=false)=>{if(force){manualScroll=false;follow=true;}if(scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;if(follow&&!manualScroll){messages.classList.add('agent-following');messages.scrollTop=messages.scrollHeight;requestAnimationFrame(()=>messages.classList.remove('agent-following'));}window.NexaAgentRich?.schedule();});};
 const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 // New output grows in real layout from the previous message's bottom edge.
 // Never scale text, animate the already-existing chat, or replay when data changes.
 function arrive(node){if(closed||!follow||manualScroll||node.matches('.ai-chat__msg--user')||reduceMotion()||!node.animate)return;node.classList.add('agent-arriving');requestAnimationFrame(()=>{if(!node.isConnected)return;const h=node.getBoundingClientRect().height;if(h<1){node.classList.remove('agent-arriving');return;}const anim=node.animate([{maxHeight:'0px',opacity:0,clipPath:'inset(0 0 100% 0)'},{maxHeight:h+'px',opacity:1,clipPath:'inset(0)'}],{duration:Math.min(430,230+h*.35),easing:'cubic-bezier(.18,.78,.24,1)',fill:'none'});let ticking=true;const tick=()=>{if(ticking&&node.isConnected){scroll();requestAnimationFrame(tick);}};tick();const end=()=>{ticking=false;node.classList.remove('agent-arriving');scroll();};anim.onfinish=end;anim.oncancel=end;});}
 const additions=new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes){if(node.nodeType===1&&node.parentNode===messages&&!node.matches('.nexa-agent-status,.nexa-agent-trace,.agent-stream-preview'))arrive(node);}});
 additions.observe(messages,{childList:true});
 let preview=null,previewRaw='',previewFrame=0,previewPending='';
 function discardPreview(){if(previewFrame)cancelAnimationFrame(previewFrame);previewFrame=0;previewPending='';previewRaw='';if(preview){preview.remove();preview=null;}}
 function streamPreview(raw){
  const text=NexaAgentClient.replyPrefix(raw);if(!text||text===previewPending||/^(?:正在|我正在|我将|我会|请稍候|请稍等)/.test(text.trim()))return;
  previewPending=text;if(previewFrame)return;previewFrame=requestAnimationFrame(()=>{previewFrame=0;if(closed||!previewPending)return;
   if(!preview){preview=document.createElement('div');preview.className='ai-chat__msg ai-chat__msg--ai agent-stream-preview';const box=document.createElement('div');box.className='ai-chat__bubble';preview.append(box);messages.append(preview);}
   previewRaw=previewPending;window.NexaAgentRich?.preview(preview.firstElementChild,previewRaw);scroll();
  });
 }
 function pendingOnly(s){const t=String(s).trim();return t.length<180&&/^(?:好的[，,。！! ]*)?(?:我(?:将|会|正在|先|马上)|正在|即将|马上|请稍候|请稍等)/.test(t)&&/(?:请稍候|请稍等|稍后|马上|正在|开始|为你|为您)/.test(t)&&!/[\d]+(?:次|项|篇|条)|已完成|已生成|已创建|结果如下/.test(t);}

 function bubble(role,text){
  const reuse=role==='ai'&&preview&&String(text).startsWith(previewRaw),row=reuse?preview:document.createElement('div');
  const box=reuse?preview.firstElementChild:document.createElement('div');if(reuse){if(previewFrame)cancelAnimationFrame(previewFrame);previewFrame=0;preview=null;previewRaw='';previewPending='';}else if(role==='ai')discardPreview();
  row.className='ai-chat__msg ai-chat__msg--'+role;box.className='ai-chat__bubble';box.textContent=String(text);box.dataset.raw=String(text);
  if(role==='ai')window.NexaAgentRich?.render(box,String(text));else{box.tabIndex=0;box.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();messageActions(box);}});}
  if(!reuse){row.append(box);messages.append(row);}scroll(role==='user');return row;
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
   b.append(text,document.createTextNode('›'));b.dataset['nexa'+kind]=String(r.id);b.onclick=e=>{e.stopPropagation();openRecord(r);};p.append(b);
  });
 }
 function openRecord(row){
  try{const r=runtime.resolveRecord(row.kind,row.id);onClose(()=>window.NexaShell.openAgentRecord(r.kind,r.id));}
  catch(e){bubble('ai',e.message);setBusy(false);}
 }
 function choiceForm(form,onConfirm,onCancel){
  const p=panel(form.title,''),groups=[],selections=new Map();
  p.classList.add('nexa-agent-choice');
  let settled=false;
  for(const q of form.questions){
   const group=document.createElement('fieldset');group.className='nexa-agent-choice-group';
   const legend=document.createElement('legend');legend.textContent=q.label+(q.multiple?'（多选）':'（单选）');group.append(legend);
   const selected=new Set();selections.set(q.id,selected);
   for(const opt of q.options){
    const b=button('',()=>{if(settled)return;if(q.multiple){if(selected.has(opt.id))selected.delete(opt.id);else selected.add(opt.id);}else{selected.clear();selected.add(opt.id);}sync();});
    b.className='nexa-agent-choice-option';b.dataset.choice=opt.id;b.setAttribute('aria-pressed','false');
    const text=document.createElement('span');text.textContent=opt.label;
    if(opt.detail){const d=document.createElement('small');d.textContent=opt.detail;text.append(d);}
    const mark=document.createElement('span');mark.className='nexa-agent-choice-mark';mark.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10 8 14 16 5" pathLength="1"/></svg>';b.append(text,mark);group.append(b);
   }
   groups.push({q,group,selected});p.append(group);
  }
  const controls=document.createElement('div');controls.className='nexa-agent-controls';
  const confirm=button('确认选择',()=>{if(!settle())return;const answers=form.questions.map(q=>({id:q.id,selected:[...selections.get(q.id)]}));p.classList.add('choice-settled');onConfirm(answers);},true);
  const cancel=button('取消',()=>{if(settle())onCancel?.();});
  function sync(){groups.forEach(({group,selected})=>group.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(selected.has(b.dataset.choice)))));confirm.disabled=settled||groups.some(g=>!g.selected.size);}
  function settle(){if(settled)return false;settled=true;pending=null;p.querySelectorAll('button').forEach(b=>b.disabled=true);return true;}
  pending={cancel:()=>{if(settle()){p.classList.add('choice-settled');onCancel?.();}}};controls.append(confirm,cancel);p.append(controls);sync();scroll();return p;
 }
 function clarify(form,cfg,token,remaining){
  setBusy(true);choiceForm(form,answers=>{if(token!==generation||closed)return;recordResult('clarify',{answers});loop(cfg,token,remaining);},()=>{recordResult('clarify',{cancelled:true});if(!closed)setBusy(false);});
 }
 function resolveOpen(args,cfg,token,remaining){
  const result=runtime.resolveOpen(args);recordResult('open_target',result);
  if(result.exact){openRecord(result.rows[0]);return;}
  if(!result.rows.length){bubble('ai','没有找到对应标题，请换一个关键词。');setBusy(false);return;}
  if(result.total>12){showRead(args.kind==='todo'?'search_todos':args.kind==='topic'?'list_topics':'search_notes',{}, {...result,next_offset:null});bubble('ai','匹配结果较多，请直接点击目标或补充更具体的标题。');setBusy(false);return;}
  const candidates=result.rows,form={title:'你想打开哪一项？',questions:[{id:'target',label:'选择目标',multiple:false,options:candidates.map((r,i)=>({id:String(i),label:r.title,detail:({todo:'Todo',note:'Note',topic:'主题'})[r.kind]+' · '+r.detail}))}]};
  setBusy(true);choiceForm(form,answers=>{const row=candidates[Number(answers[0].selected[0])];if(row&&token===generation&&!closed)openRecord(row);},()=>{if(!closed)setBusy(false);});
 }
 // Local file generation is distinct from user-initiated opening, sharing and saving.
 let fileSeq=0;const fileCallbacks=new Map();
 window.__nexaAgentFileResult=(id,result)=>{const cb=fileCallbacks.get(id);if(cb){fileCallbacks.delete(id);cb(result);}};
 function fileCard(title,format,content){
  const p=panel(title+'.'+format,'正在生成实际文件…');p.classList.add('nexa-agent-file');const icon=document.createElement('div');icon.className='nexa-agent-file-icon';icon.textContent=format.toUpperCase();icon.dataset.format=format;p.prepend(icon);
  const line=p.querySelector('p'),actions=document.createElement('div');actions.className='nexa-agent-controls';p.append(actions);
  if(typeof window.AndroidBridge?.createAgentFile!=='function'){line.textContent='此宿主未接入原生文件导出';return;}
  const id='artifact_'+Date.now()+'_'+(++fileSeq);
  const timer=setTimeout(()=>{if(fileCallbacks.delete(id))line.textContent='文件生成响应超时，请重试。';},60000);
  fileCallbacks.set(id,r=>{clearTimeout(timer);if(!r?.ok){line.textContent=r?.error||'生成失败';return;}
   p.classList.add('file-ready');p.querySelector('strong').textContent=r.name;line.textContent='已生成 · '+Math.max(1,Math.round(r.size/1024))+' KB · '+r.format.toUpperCase();
   const act=mode=>{try{const status=AndroidBridge.agentFileAction(r.id,mode);if(status!=='ok')feedback('操作未完成：'+status);}catch(e){feedback('文件操作失败');}};
   actions.append(button('打开',()=>act('open')),button('保存',()=>act('save'),true),button('分享',()=>act('share')));if(!closed)scroll();
  });
  try{AndroidBridge.createAgentFile(id,JSON.stringify({title,format,content}));}catch(e){clearTimeout(timer);fileCallbacks.delete(id);line.textContent='无法启动文件生成';}
  scroll();
 }
 const outputHooks={
  onImage:async(svg,title)=>{try{fileCard(title,'png',await NexaAgentOutput.svgPng(svg));}catch(e){feedback(e.message||'图像生成失败');}},
  onTable:b=>fileCard(b.title,'csv',NexaAgentOutput.csvFor(b))
 };
 function visual(b){
  const block=NexaAgentOutput.renderVisual(b,outputHooks);
  const note=document.createElement('small');note.className='fmv-output-note';note.textContent='模型整理的内容 · 以原始资料为准';block.append(note);
  messages.append(block);scroll();return block;
 }
 let turn=null;
 function startTurn(text){turn={text,reads:new Map(),stats:new Map(),visuals:new Set(),success:0,trace:null,steps:[]};}
 function trace(text){if(!turn||turn.steps.at(-1)===text)return;turn.steps.push(text);
  if(!turn.trace){const d=document.createElement('details');d.className='nexa-agent-trace';const s=document.createElement('summary'),body=document.createElement('div');body.className='nexa-agent-trace-body';d.append(s,body);messages.append(d);turn.trace=d;}
  const d=turn.trace;d.querySelector('summary').textContent=text+(turn.steps.length>1?' · '+turn.steps.length+' 步':'');const row=document.createElement('div');row.textContent=text;d.lastElementChild.append(row);scroll();
 }
 function readLabel(n){return ({note_activity:'统计笔记打开记录',todo_stats:'统计待办',read_note:'读取笔记正文',search_notes:'检索笔记',search_todos:'检索待办',list_topics:'查询主题'})[n]||'查询本地数据';}
 function showStats(name,a,result){
  const p=turn?.stats.get(name)||panel(name==='note_activity'?'笔记使用统计':'待办统计','');p.classList.add('nexa-agent-stat');
  if(turn)turn.stats.set(name,p);
  p.replaceChildren();const title=document.createElement('strong');title.textContent=name==='note_activity'?'笔记使用统计':'待办统计';p.append(title);
  const controls=document.createElement('div'),viewModes=document.createElement('div'),summary=document.createElement('div'),slot=document.createElement('div');controls.className='nexa-agent-stat-tabs';viewModes.className='nexa-agent-stat-tabs secondary';summary.className='nexa-agent-stat-summary';p.append(controls,summary,viewModes,slot);
  const choices=name==='note_activity'?[['today','今天'],['week','近7天'],['month','近30天']]:[['status','按状态'],['category','按分类']];
  let chosen=name==='note_activity'?a.period:a.group,current=result,mode='rank';
  const label=x=>String(x||'未命名').trim().slice(0,80)||'未命名';
  function paint(r){current=r;slot.replaceChildren();summary.replaceChildren();const s=r.stats;
   const total=document.createElement('strong');total.textContent=String(s.total);const unit=document.createElement('span');unit.textContent=name==='note_activity'?' 次打开':' 条顶层待办';summary.append(total,unit);
   const detail=document.createElement('small');detail.textContent=name==='note_activity'?s.unique+' 篇笔记 · 自 '+s.started+' 起记录'+(s.partial?' · 历史不完整':''):'当前实际待办数量';summary.append(detail);
   viewModes.hidden=name!=='note_activity'||!s.total;viewModes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
   if(name==='note_activity'){
    if(!s.total){const empty=document.createElement('p');empty.className='nexa-agent-empty';empty.textContent='尚无已记录的打开行为。升级前的次数无法恢复。';slot.append(empty);return;}
    if(mode==='trend'){const daily=s.daily.filter(d=>!d.date||d.date>=s.started).map(d=>({label:d.label,value:d.value}));const data=daily.length?daily:s.daily.slice(-1).map(d=>({label:d.label,value:d.value}));slot.append(NexaAgentOutput.renderVisual({type:'chart',kind:'line',title:'每日已记录访问趋势',unit:'次',data},outputHooks));return;}
    const list=document.createElement('div');list.className='nexa-agent-rank';const byId=new Map(r.rows.map(x=>[x.id,x]));
    s.entries.forEach((x,i)=>{const row=button('',()=>{const record=byId.get(x.id);if(record)openRecord(record);});row.className='nexa-agent-rank-row';if(!byId.has(x.id))row.disabled=true;
     const name=document.createElement('span');name.textContent=(i+1)+'. '+x.title;const count=document.createElement('b');count.textContent=x.count+' 次';const track=document.createElement('div');track.className='nexa-agent-rank-track';const bar=document.createElement('i');bar.style.width=(x.count/Math.max(1,s.entries[0].count)*100)+'%';track.append(bar);row.append(name,count,track);list.append(row);});
    slot.append(list);const exportBar=document.createElement('div');exportBar.className='fmv-output-actions';exportBar.append(button('导出 CSV',()=>outputHooks.onTable({type:'chart',title:'笔记打开次数',data:s.entries.map(x=>({label:x.title,value:x.count}))})),button('生成 PNG',()=>{const chart={type:'chart',title:'笔记打开次数',kind:'bar',unit:'次',data:s.entries.map(x=>({label:label(x.title),value:x.count}))};outputHooks.onImage(NexaAgentOutput.chartSvg(chart),chart.title);}));slot.append(exportBar);
   }else if(s.data.length)slot.append(NexaAgentOutput.renderVisual({type:'chart',kind:'bar',title:'待办分布',unit:'项',data:s.data.map(x=>({label:label(x.label),value:x.value}))},outputHooks));
   else slot.append(document.createTextNode('暂无待办'));
  }
  function refresh(value){try{const next=name==='note_activity'?{period:value}:{group:value};const r=runtime.read(name,next);chosen=value;controls.querySelectorAll('button').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.period===chosen)));paint(r);window.NexaAgentRich?.schedule();}catch(e){feedback(e.message);}}
  for(const [value,caption] of choices){const b=button(caption,()=>{if(!busy)refresh(value);});b.dataset.period=value;b.setAttribute('aria-pressed',String(value===chosen));controls.append(b);}
  for(const [value,caption] of [['rank','笔记排行'],['trend','每日趋势']]){const b=button(caption,()=>{mode=value;paint(current);window.NexaAgentRich?.schedule();});b.dataset.mode=value;viewModes.append(b);}
  const refreshBtn=button('刷新',()=>{if(!busy)refresh(chosen);});refreshBtn.className='nexa-agent-stat-refresh';p.append(refreshBtn);
  paint(result);scroll();
 }
 function renderOutput(blocks){
  for(const b of blocks){
   if(b.type==='markdown'){const tree=/思维导图|脑图/.test(turn?.text||'')?NexaAgentOutput.treeFromReply(b.text):null;if(tree){visualOnce(tree);continue;}bubble('ai',b.text);}
   else if(b.type==='artifact')fileCard(b.title,b.format,b.content);
   else visualOnce(b);
  }
 }
 function visualOnce(b){const key=NexaAgentOutput.visualKey(b);if(turn?.visuals.has(key))return;
  if(b.type==='chart'&&turn){for(const r of turn.reads.values()){const s=r.stats;if(!s)continue;const data=[s.data,s.daily,s.entries?.map(x=>({label:x.title,value:x.count}))].filter(Boolean);if(data.some(d=>NexaAgentOutput.visualKey({type:'chart',data:d})===key))return;}}
  turn?.visuals.add(key);visual(b);
 }
 // Local presentation paging is independent from the model's bounded 40-record tool batches.
 function addPagedRecords(p,name,a,result){
  const PAGE_SIZE=5,base=Number(a.offset)||0,total=Math.max(0,result.total-base),pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
  const cache=new Map();let nextOffset=result.next_offset,page=0,gesture=null,suppressClickUntil=0;
  function store(r,offset){r.rows.forEach((row,i)=>cache.set(offset+i,row));nextOffset=r.next_offset;}
  store(result,base);
  const summary=document.createElement('p');summary.className='nexa-agent-page-summary';summary.setAttribute('aria-live','polite');
  const viewport=document.createElement('div');viewport.className='nexa-agent-page-viewport';
  const items=document.createElement('div');items.className='nexa-agent-page-items';viewport.append(items);
  const nav=document.createElement('div');nav.className='nexa-agent-page-nav';
  const prev=button('‹',()=>go(page-1));prev.setAttribute('aria-label','上一页');
  const count=document.createElement('span');count.setAttribute('aria-live','polite');
  const next=button('›',()=>go(page+1));next.setAttribute('aria-label','下一页');nav.append(prev,count,next);
  p.append(summary,viewport,nav);nav.hidden=pages<=1;
  function go(target){
   if(target<0||target>=pages)return;
   const from=base+target*PAGE_SIZE,to=Math.min(base+total,from+PAGE_SIZE);
   try{while(nextOffset!==null&&nextOffset<to){const offset=nextOffset,r=runtime.read(name,{...a,offset});if(!r.ok||!Array.isArray(r.rows))throw Error('检索结果已变化');store(r,offset);if(nextOffset!==null&&nextOffset<=offset)throw Error('分页未推进');}
    const rows=[];for(let i=from;i<to;i++)if(cache.has(i))rows.push(cache.get(i));
    if(to>from&&!rows.length)throw Error('结果已变化，请重新检索');
    const direction=target===page?0:target>page?1:-1;page=target;items.replaceChildren();addRecords(items,rows);
    summary.textContent='共 '+result.total+' 项 · 当前显示 '+(rows.length?(from+1)+'–'+(from+rows.length):'0')+' 项';
    count.textContent=(page+1)+' / '+pages;prev.disabled=page===0;next.disabled=page===pages-1;
    if(direction&&!reduceMotion()&&items.animate)items.animate([{opacity:.45,transform:'translateX('+(direction*18)+'px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.18,.78,.24,1)'});
   }catch(e){feedback(e.message||'无法翻页');}
  }
  viewport.addEventListener('touchstart',e=>{if(e.touches.length!==1){gesture=null;return;}const t=e.touches[0];gesture={x:t.clientX,y:t.clientY};},{passive:true});
  viewport.addEventListener('touchmove',e=>{if(!gesture||e.touches.length!==1){gesture=null;return;}const t=e.touches[0],dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;if(!gesture.axis&&Math.max(Math.abs(dx),Math.abs(dy))>10)gesture.axis=Math.abs(dx)>Math.abs(dy)*1.3?'x':'y';if(gesture.axis==='x'&&e.cancelable)e.preventDefault();},{passive:false});
  viewport.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
  viewport.addEventListener('touchend',e=>{if(!gesture||!e.changedTouches.length){gesture=null;return;}const t=e.changedTouches[0],dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;if(gesture.axis==='x'&&Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.3){suppressClickUntil=performance.now()+350;go(page+(dx<0?1:-1));}gesture=null;},{passive:true});
  viewport.addEventListener('click',e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  go(0);
 }
 function showRead(name,a,result){
  if(name==='note_activity'||name==='todo_stats'){showStats(name,a,result);return;}
  if(name==='read_note'){trace('已读取笔记：'+result.title+(result.truncated?'（仅前段）':''));return;}
  const label={search_todos:'Todo 检索结果',search_notes:'Note 检索结果',list_topics:'主题列表'}[name];
  const intermediate=/思维导图|脑图|总结|整理|报告|导出|生成|分析/.test(turn?.text||'');
  const p=intermediate?document.createElement('details'):panel(label,'');
  if(intermediate){p.className='nexa-agent-search-result';const h=document.createElement('summary');h.textContent=label+' · '+result.total+' 项';p.append(h);messages.append(p);}
  addPagedRecords(p,name,a,result);
  scroll();
 }
 function statusText(text){if(statusNode)statusNode.querySelector('span:last-child').textContent=text;}
 function setBusy(on,text){
  busy=on;sendBtn.disabled=on;providerBtn.disabled=on;
  if(!on){statusNode?.remove();statusNode=null;discardPreview();scroll();return;}
  if(!text){statusNode?.remove();statusNode=null;return;}
  if(!statusNode){statusNode=document.createElement('div');statusNode.className='nexa-agent-status';statusNode.setAttribute('role','status');const grid=document.createElement('span');grid.className='fmv-agent-grid';grid.setAttribute('aria-hidden','true');
   const order=[0,1,2,5,8,7,6,3];for(let i=0;i<9;i++){const d=document.createElement('i');const index=order.indexOf(i);if(index<0)d.className='center';else d.style.setProperty('--step',String(index));grid.append(d);}statusNode.append(grid,document.createElement('span'));messages.append(statusNode);}
  if(statusNode!==messages.lastElementChild)messages.append(statusNode);statusText(text);statusNode.classList.toggle('awaiting-choice',/等待你的确认/.test(text));scroll();
 }
 function recordResult(name,result){history.push({role:'user',content:JSON.stringify({tool_result:name,result})});}
 async function request(cfg,token){
  if(token!==generation||closed)throw Error('已取消');
  const controller=new AbortController();aborter=controller;
  try{
   const context=[{role:'system',content:systemPrompt(new Date().toLocaleString('zh-CN'))},...history.slice(-32)];
   let invalid='';
   for(let attempt=0;attempt<2;attempt++){
    const repair=attempt?[{role:'assistant',content:invalid.slice(0,12000)},{role:'user',content:'上一条格式或任务状态未通过校验。若尚未执行请求，请立即调用所需工具，不要只说正在处理。否则修正为合法 JSON，不要重复已完成工具。思维导图使用 output 的 mindmap；已有统计卡片只需简洁 reply。'}]:[];
    discardPreview();
    const out=await NexaAgentClient.request(cfg,{signal:controller.signal,maxTokens:4000,stream:true,messages:[...context,...repair],onRoute:(url,backup)=>{statusText(backup?'正在连接备用线路…':'正在等待模型响应…');},onPhase:phase=>{if(phase==='reasoning')statusText('模型正在分析…');else if(phase==='fallback')statusText('当前接口改用兼容响应…');},onDelta:raw=>{if(token!==generation||closed)return;statusText('正在接收模型响应…');if(!/思维导图|脑图/.test(turn?.text||'')&&!turn?.stats.size&&!lastWriteReceipt)streamPreview(raw);}});
    if(token!==generation||closed)throw Error('已取消');
    const mapWanted=/思维导图|脑图/.test(turn?.text||'');
    try{const v=parseReply(out.text);if(v.reply&&pendingOnly(v.reply)&&!turn?.success)throw Error('仅有等待承诺，未执行任务');if(!v.reply)discardPreview();if(mapWanted&&v.reply){const tree=NexaAgentOutput.treeFromReply(v.reply);if(tree)return {output:[tree]};if(/[├└]─/.test(v.reply))throw Error('导图需结构化');}return v;}
    catch(e){discardPreview();const tree=mapWanted?NexaAgentOutput.treeFromReply(out.text):null;if(tree)return {output:[tree]};if(attempt)throw Object.assign(Error(e.message==='仅有等待承诺，未执行任务'?'模型没有调用所需工具，本轮未执行。':'模型回复格式仍未通过校验'),{format:true});invalid=out.text;trace('正在修正回复格式');}
   }
  }
  finally{if(aborter===controller)aborter=null;}
 }
 let lastWriteReceipt=null;
 function compactReceipt(panel,result){
  panel.replaceChildren();panel.className='nexa-agent-receipt';
  const rows=result.rows||[],label=document.createElement('span');label.textContent=result.message+(rows.length===1?' · '+rows[0].title:'');panel.append(label);
  if(rows.length===1){const r=rows[0],kind=({todo:'Todo',note:'Note',topic:'Topic'})[r.kind];if(kind){const link=button('查看 ›',e=>{e?.stopPropagation();openRecord(r);});link.dataset['nexa'+kind]=String(r.id);panel.append(link);}}
  else if(rows.length>1){const details=document.createElement('div');details.hidden=true;details.className='nexa-agent-receipt-detail';addRecords(details,rows);const link=button('查看 ›',()=>{details.hidden=!details.hidden;link.textContent=details.hidden?'查看 ›':'收起';});panel.append(link,details);}
  lastWriteReceipt=panel;scroll();
 }
 function humanReply(text){return String(text).replace(/（\s*ID\s*[:：]?\s*\d+\s*）|\(\s*ID\s*[:：]?\s*\d+\s*\)|\bID\s*[:：]?\s*\d+/gi,'').replace(/\s+([。！？])/g,'$1').trim();}
 function confirmPlan(plan,cfg,token,remaining){
  const p=panel('确认工具操作',plan.summary);addRecords(p,plan.rows);
  const controls=document.createElement('div');controls.className='nexa-agent-controls';let decided=false;
  function settle(){if(decided)return false;decided=true;controls.querySelectorAll('button').forEach(b=>b.disabled=true);pending=null;return true;}
  pending={cancel:()=>{if(settle()){p.append(document.createTextNode('已取消'));recordResult(plan.name,{ok:false,cancelled:true});}}};
  controls.append(button('确认执行',()=>{
   if(token!==generation||closed||!settle())return;
   try{
    const r=runtime.execute(plan);if(r.ok)compactReceipt(p,r);else{const p2=panel('工具执行结果',r.message);addRecords(p2,r.rows);}recordResult(plan.name,r);if(r.ok&&turn){turn.success++;trace('已完成操作');}
    if(r.ok&&remaining>0)loop(cfg,token,remaining);else setBusy(false);
   }catch(e){const error={ok:false,message:e.message||'执行失败，请检查实际数据'};recordResult(plan.name,error);panel('未确认成功',error.message);setBusy(false);}
  },true),button('取消',()=>{if(pending){pending.cancel();setBusy(false);}}));
  p.append(controls);setBusy(true,'等待你的确认');
 }
 async function loop(cfg,token,remaining=10){
  try{
   while(remaining-->0&&token===generation&&!closed){
    setBusy(true,'模型正在分析…');const v=await request(cfg,token);if(token!==generation||closed)return;
    history.push({role:'assistant',content:JSON.stringify(v)});
    if(own(v,'reply')){const reply=humanReply(v.reply);if(pendingOnly(reply)&&turn?.success){trace('已有结果已展示');setBusy(false);return;}if(turn?.stats.size&&!lastWriteReceipt&&/^(?:已|共|今天|今日|近|最近|当前|本周|截至)/.test(reply)&&reply.length<95){trace('统计结果已展示');setBusy(false);return;}if(lastWriteReceipt){if(reply&&!/^(操作完成|已完成)[。！!]*$/.test(reply)){const extra=document.createElement('div');extra.className='nexa-agent-receipt-extra';extra.textContent=reply;lastWriteReceipt.after(extra);}}else if(reply)bubble('ai',reply);lastWriteReceipt=null;setBusy(false);return;}
    if(own(v,'output')){renderOutput(v.output);lastWriteReceipt=null;setBusy(false);return;}
    if(own(v,'clarify')){clarify(v.clarify,cfg,token,remaining);return;}
    if(v.tool==='open_target'){try{resolveOpen(v.args,cfg,token,remaining);return;}catch(e){recordResult(v.tool,{ok:false,message:e.message});continue;}}
    if(readOnly(v.tool)){try{
     const key=v.tool+JSON.stringify(v.args);if(turn?.reads.has(key)){recordResult(v.tool,turn.reads.get(key));continue;}
     statusText(readLabel(v.tool)+'…');trace(readLabel(v.tool)+'…');const r=runtime.read(v.tool,v.args);turn?.reads.set(key,r);showRead(v.tool,v.args,r);recordResult(v.tool,r);
     if(r.ok&&turn){turn.success++;trace(readLabel(v.tool)+'完成');}
    }catch(e){trace(readLabel(v.tool)+'未完成');recordResult(v.tool,{ok:false,message:e.message});}}
    else{try{const plan=runtime.prepare(v.tool,v.args);confirmPlan(plan,cfg,token,remaining);return;}catch(e){recordResult(v.tool,{ok:false,message:e.message});}}
   }
   if(token===generation&&!closed){if(turn?.success)trace('已有结果已保留 · 后续分析达到上限');else bubble('ai','本轮工具调用达到上限。可以继续描述下一步。');setBusy(false);}
  }catch(e){if(token===generation&&!closed){if(turn?.success)trace('已有结果已保留 · '+(e.format?'后续文字未能生成':'后续请求未完成'));else bubble('ai',e.name==='AbortError'?'请求超时，请重试。':e.message||'模型请求失败');setBusy(false);}}
 }
 function switchProvider(){if(busy||closed)return;const next=getAiProvider()==='agnes'?'deepseek':'agnes';setAiProvider(next);cfgPanel.hidden=true;keyInput.value='';feedback('已切换到 '+providerBtn.textContent);}
 function settings(){if(busy)return;closeMenu();cfgPanel.hidden=!cfgPanel.hidden;modelSelect.value=getAiProvider()==='deepseek'?'deepseek':'agnes';keyInput.value='';connection.textContent='';loadChoices();}
 // Prevent the send button from taking focus away from the active IME editor.
 sendBtn.addEventListener('pointerdown',e=>{if(document.activeElement===input)e.preventDefault();});
 sendBtn.addEventListener('mousedown',e=>{if(document.activeElement===input)e.preventDefault();});
 function send(){
  if(busy||closed)return;const text=input.value.trim();if(!text)return;
  if(text.length>12000){bubble('ai','单条消息太长，请分段发送。');return;}
  const stats=text==='统计笔记使用'?{period:'today'}:NexaAgentOutput.statsIntent(text);const cfg=config();if(!stats&&!cfg.key){bubble('ai','请长按右上角模型名称，配置有效的 '+providerBtn.textContent+' API Key。');cfgPanel.hidden=false;modelSelect.value=cfg.name;loadChoices();return;}
  lastWriteReceipt=null;cfgPanel.hidden=true;closeMenu();clearEdit();const keepIme=document.activeElement===input;input.value='';if(keepIme)input.focus({preventScroll:true});bubble('user',text);history.push({role:'user',content:text});if(history.length>48)history=history.slice(-32);startTurn(text);const token=++generation;if(stats){setBusy(true,'读取最新本地笔记访问记录…');try{trace('读取最新本地笔记访问记录');const r=runtime.read('note_activity',stats);if(!r.ok)throw Error(r.message||'统计失败');turn.success++;showStats('note_activity',stats,r);recordResult('note_activity',r);trace('统计完成');}catch(e){trace('统计未完成 · '+e.message);}setBusy(false);return;}loop(cfg,token);
 }
 bubble('ai','你好，我可以查询、创建和整理 Todo、Note 与主题。你可以先说“列出未完成待办”，也可以直接描述你要完成的操作。写入前我会展示具体对象，请你确认。');
 // UI lifetime is separate from tool execution and supports rapid reversal.
 let lifecycle=0,hideTimer=0,noticeTimer=0,press=null,menu=null,drag=null,previousFocus=null;
 const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 const editBanner=$('aiChatEditBanner');
 editBanner.querySelector('span').textContent='编辑并重新发送 · 原消息保留';
 function clearEdit(clear=false){editBanner.classList.remove('active');editBanner.setAttribute('aria-hidden','true');if(clear)input.value='';}
 $('aiChatEditCancel').addEventListener('click',()=>clearEdit(true));
 const notice=document.createElement('div');notice.className='nexa-agent-notice';notice.setAttribute('role','status');modal.append(notice);
 function feedback(text){notice.textContent=text;notice.classList.add('visible');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('visible'),1700);}
 function cancelPress(){if(press){clearTimeout(press.timer);press=null;}}
 function closeMenu(){cancelPress();if(menu){menu.remove();menu=null;window.NexaAgentRich?.resume();}}
 async function copyMessage(text){
  let ok=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true;}}catch(e){}
  if(!ok){const ta=document.createElement('textarea');ta.value=text;ta.className='nexa-agent-copy-proxy';modal.append(ta);try{ta.select();ok=document.execCommand('copy')===true;}catch(e){}finally{ta.remove();}}
  if(!closed)feedback(ok?'已复制':'复制失败，请重试');
 }
 function messageActions(bubble){
  if(closed||!bubble.isConnected||!bubble.closest('.ai-chat__msg--user')||menu?.anchor===bubble)return;
  closeMenu();window.NexaAgentRich?.suspend();const row=bubble.closest('.ai-chat__msg'),original=bubble.dataset.raw||bubble.textContent,user=row?.classList.contains('ai-chat__msg--user');
  menu=document.createElement('div');menu.className='nexa-agent-message-menu';menu.anchor=bubble;menu.setAttribute('role','group');menu.setAttribute('aria-label','消息操作');
  menu.append(button('复制',()=>{closeMenu();copyMessage(original);}));
  if(user)menu.append(button('编辑',()=>{closeMenu();input.value=original;editBanner.classList.add('active');editBanner.setAttribute('aria-hidden','false');input.focus();try{input.setSelectionRange(original.length,original.length);}catch(e){}}));
  modal.append(menu);
  const r=bubble.getBoundingClientRect(),s=sheet.getBoundingClientRect(),m=modal.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
  const x=Math.max(s.left+10,Math.min(s.right-10-w,user?r.right-w:r.left));
  const y=Math.max(s.top+8,Math.min(s.bottom-h-8,r.top-h-8>=s.top+8?r.top-h-8:r.bottom+8));
  menu.style.left=(x-m.left)+'px';menu.style.top=(y-m.top)+'px';menu.style.transformOrigin=(user?'right':'left')+' '+(y<r.top?'bottom':'top');menu.classList.add('visible');
 }
 messages.addEventListener('pointerdown',e=>{const b=e.target.closest('.ai-chat__msg--user .ai-chat__bubble');if(!b||e.button!==0||e.isPrimary===false)return;cancelPress();const state={id:e.pointerId,x:e.clientX,y:e.clientY,timer:0};press=state;state.timer=setTimeout(()=>{if(press===state){press=null;messageActions(b);}},420);});
 document.addEventListener('pointermove',e=>{if(press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelPress();},{passive:true});
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{if(press?.id===e.pointerId)cancelPress();},{passive:true});
 messages.addEventListener('scroll',closeMenu,{passive:true});
 messages.addEventListener('contextmenu',e=>{const b=e.target.closest('.ai-chat__msg--user .ai-chat__bubble');if(b){e.preventDefault();cancelPress();messageActions(b);}});
 modal.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))closeMenu();},true);
 window.visualViewport?.addEventListener('resize',closeMenu);
 grab.addEventListener('pointerdown',e=>{if(closed||e.button!==0||e.isPrimary===false)return;closeMenu();drag={id:e.pointerId,y:e.clientY,last:e.clientY,t:performance.now(),dy:0,v:0};grab.setPointerCapture?.(e.pointerId);sheet.classList.add('agent-dragging');e.preventDefault();});
 grab.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const t=performance.now(),raw=e.clientY-drag.y;drag.dy=raw<0?-Math.min(12,-raw*.15):raw;drag.v=(e.clientY-drag.last)/Math.max(8,t-drag.t);drag.last=e.clientY;drag.t=t;sheet.style.setProperty('--agent-drag',drag.dy+'px');e.preventDefault();});
 function endDrag(e,cancel){if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;sheet.classList.remove('agent-dragging');if(!cancel&&(d.dy>Math.min(148,sheet.offsetHeight*.25)||(d.dy>28&&d.v>.7&&performance.now()-d.t<100)))closeAiChat();else sheet.style.setProperty('--agent-drag','0px');}
 grab.addEventListener('pointerup',e=>endDrag(e,false));grab.addEventListener('pointercancel',e=>endDrag(e,true));
 function onOpen(){if(!closed)return;closed=false;++lifecycle;clearTimeout(hideTimer);previousFocus=document.activeElement;
  modal.classList.add('active');modal.setAttribute('aria-hidden','false');document.body.classList.add('nexa-agent-visible');
  sheet.style.setProperty('--agent-drag','0px');void sheet.offsetWidth;modal.classList.add('agent-open');sheet.focus({preventScroll:true});window.NexaAgentRich?.start();}
 function onClose(afterClose){
  if(closed)return;closed=true;discardPreview();window.NexaAgentRich?.stop();const token=++lifecycle;generation++;aborter?.abort();aborter=null;if(pending)pending.cancel();setBusy(false);
  closeMenu();clearEdit();cfgPanel.hidden=true;keyInput.value='';clearTimeout(noticeTimer);notice.classList.remove('visible');
  if(modal.contains(document.activeElement))document.activeElement.blur();
  drag=null;sheet.classList.remove('agent-dragging');modal.classList.remove('agent-open');
  const finish=()=>{if(token!==lifecycle||!closed)return;modal.classList.remove('active');modal.setAttribute('aria-hidden','true');document.body.classList.remove('nexa-agent-visible');sheet.style.setProperty('--agent-drag','0px');modal.style.setProperty('--ai-ime-space','0px');modal.classList.remove('ai-ime-visible');if(previousFocus?.isConnected&&document.activeElement===document.body&&!modal.contains(previousFocus))previousFocus.focus?.({preventScroll:true});previousFocus=null;if(typeof afterClose==='function')afterClose();};
  if(reduce())finish();else hideTimer=setTimeout(finish,360);
 }
 function back(){if(menu){closeMenu();return;}if(!cfgPanel.hidden){cfgPanel.hidden=true;keyInput.value='';return;}onClose();}
 modal.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back();return;}if(e.key!=='Tab')return;const els=[...modal.querySelectorAll('button,input,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length&&!el.closest('[hidden]'));if(!els.length)return;const first=els[0],last=els.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===sheet)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===sheet)){e.preventDefault();first.focus();}});
 // Study Hub provider interaction: tap toggles, long press opens settings.
 let providerHold=null,providerBlocked=false;
 function clearProviderHold(){if(providerHold){clearTimeout(providerHold.timer);providerHold=null;}providerBtn.classList.remove('agent-provider-holding');}
 providerBtn.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false||busy)return;clearProviderHold();providerBlocked=false;const p={id:e.pointerId,x:e.clientX,y:e.clientY,timer:0};providerHold=p;providerBtn.classList.add('agent-provider-holding');p.timer=setTimeout(()=>{if(providerHold===p){providerBlocked=true;clearProviderHold();settings();}},500);});
 providerBtn.addEventListener('pointermove',e=>{if(providerHold&&providerHold.id===e.pointerId&&Math.hypot(e.clientX-providerHold.x,e.clientY-providerHold.y)>10){providerBlocked=true;clearProviderHold();}});
 providerBtn.addEventListener('pointerup',clearProviderHold);providerBtn.addEventListener('pointercancel',()=>{providerBlocked=true;clearProviderHold();});
 providerBtn.addEventListener('pointerleave',()=>{if(providerHold){providerBlocked=true;clearProviderHold();}});
 providerBtn.addEventListener('contextmenu',e=>{e.preventDefault();if(!providerBlocked){providerBlocked=true;clearProviderHold();settings();}});
 providerBtn.addEventListener('keydown',e=>{if((e.shiftKey&&e.key==='F10')||(e.altKey&&e.key==='Enter')){e.preventDefault();settings();}});
 function providerTap(){if(providerBlocked){providerBlocked=false;return;}switchProvider();}
 window.NexaAgent={send,settings,providerTap,onOpen,onClose,back,richMenu(id){const box=messages.querySelector('[data-rich-id="'+Number(id)+'"]');if(box)messageActions(box);}};
})();
