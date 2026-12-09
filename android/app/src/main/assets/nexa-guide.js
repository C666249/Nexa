/* Nexa Guide v2: progressive disclosure; no business writes, no provider calls. */
(function(){
 'use strict';
 const KEY='nexa_guide_v2',OLD='todo_glass_onboarding_v1';
 const $=id=>document.getElementById(id);
 const defaults=()=>({intro:'',tips:true,seen:{}});
 function decode(raw){try{const v=JSON.parse(raw||'null');if(v&&typeof v==='object')return {intro:['done','skipped','existing'].includes(v.intro)?v.intro:'',tips:v.tips!==false,seen:v.seen&&typeof v.seen==='object'?v.seen:{}};}catch(_){}return defaults();}
 function existingUser(storage){
  try{if(storage.getItem(OLD))return true;
   for(const k of ['todo_glass_data','todo_glass_note_docs_v2','todo_glass_note_topics_v2','todo_glass_notes','todo_glass_daily_tasks_v1']){
    const raw=storage.getItem(k);if(!raw)continue;const x=JSON.parse(raw);
    if(Array.isArray(x)&&x.length||x&&typeof x==='object'&&['todos','notes','docs','tasks','items'].some(p=>Array.isArray(x[p])&&x[p].length))return true;
   }const chat=storage.getItem('nexa_agent_conversations_v1');if(chat&&Array.isArray(JSON.parse(chat))&&JSON.parse(chat).length)return true;return false;
  }catch(_){return true;}
 }
 let state=defaults();try{state=decode(localStorage.getItem(KEY));if(!state.intro&&existingUser(localStorage)){state.intro='existing';if(localStorage.getItem(OLD)==='skipped')state.tips=false;}}catch(_){}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(_){}}
 const sections=[
  {id:'basics',title:'特色基础',subtitle:'三态 · 左滑分档 · 双指唤醒',lessons:[
   ['states','普通待办有三个状态','轻点普通事项复选框，依次切换未完成、进行中、已完成；再点恢复未完成。子清单则按子项进度计算，主复选框可批量完成或取消完成。'],
   ['todo-swipe','左滑分两档','轻度左滑至提醒反馈，松手打开提醒设置；继续深滑至删除反馈，松手删除。未达到第一档会回弹，试着先看反馈再松手。'],
   ['agent-wake','双指唤醒 Agent','在 Nexa 内两指同时向下滑一段距离，再松开。键盘、选字或阻塞弹层打开时暂不触发。不是手机全局手势。Home 的紫色菱形也可唤醒。']]},
  {id:'todo',title:'Todo · 高效手势',subtitle:'右滑收藏 · 拖曳合并 · 提醒',lessons:[
   ['todo-favorite','右滑收藏','待办向右滑至收藏反馈再松手，可加入或取消收藏；收藏库保留内容入口。'],
   ['todo-drag','拖动重排与合并','长按待办内容，感到反馈后拖动；拖到另一项并短暂停留，出现“松手合并到这里”再松手，可合成清单。未出现合并提示时按排序落点处理。'],
   ['todo-remind','单条事项提醒','设置具体日期和时间后，到点提醒；普通待办不会跨日自动重置。通知需要系统权限。']]},
  {id:'note',title:'Note · 特色编辑与手势',subtitle:'左滑移动 · 主题 · 标题层级',lessons:[
   ['note-swipe','左滑移动笔记','笔记轻度左滑至移动反馈，松手选择主题；继续深滑至删除反馈，松手删除。主题卡片左滑显示重命名和删除入口，和笔记分档操作不同。'],
   ['note-read','阅读与编辑分离','阅读时不必打开键盘；需要修改时进入编辑，点勾保存并回到阅读。'],
   ['note-format','长按横滑选择标题层级','标题工具轻点沿用上次级别，按住后横滑选择 T1 至 T6；松手应用。']]},
  {id:'daily',title:'Daily · 重复与提醒',subtitle:'每日独立 · 日历轨迹 · 提醒区别',lessons:[
   ['daily-main','Daily 与 Todo 的区别','喝水、运动等重复事项适合 Daily。每日完成状态独立，第二天重新记录；一次性任务放 Todo。'],
   ['daily-history','回看单项习惯','每日事项的日历可以查看单项长期完成情况。'],
   ['daily-overview','回看一天的完成轨迹','通过日历选择日期，查看过去一天的完成明细。'],
   ['summary','每日总结提醒','固定时间回顾当天整体进度；不是单条 Todo 的指定日期提醒，也不是 Daily 每日事项。']]},
  {id:'agent',title:'Nexa Agent · 工作台',subtitle:'上下文 · 历史 · 自由高度 · 工具',lessons:[
   ['agent-main','让 Agent 操作真实数据','可以查询待办、笔记和主题，统计笔记使用情况；在笔记页面可尝试“总结这篇笔记”。修改数据时先核对执行确认。'],
   ['agent-history','历史侧栏与会话检索','点 Nexa Agent 标题或在聊天区域合适位置右滑打开历史。可搜索聊天正文，置顶、重命名或删除其他会话。'],
   ['agent-sheet','自由高度与全屏','拖动顶部横杠调整高度；双击横杠全屏，再双击恢复。关闭后回到原页面。'],
   ['agent-attach','多模态输入','选择照片或文件后只在本地暂存，点击发送才交给所选 AI 服务商。图片理解取决于模型，文档可能只提取部分内容。'],
   ['agent-results','真实工具与交互结果','展开工作进程查看实际工具与耗时；结果可交互，文件可预览、保存和分享。停止不会撤销已完成的操作。旧统计文字可按当前数据刷新，不是历史快照。']]},
  {id:'space',title:'Space · 跨内容整理',subtitle:'收藏与共享标签 · 找回内容',lessons:[
   ['space-tools','跨类型内容管理','收藏库统一整理收藏的任务和笔记，共享标签用于关联不同内容；误删的任务可在回收站找回。']]}
 ];
 const lessons=new Map(sections.flatMap(s=>s.lessons.map(([id,title,text])=>[id,{id,title,text,section:s.title}])));
 const intro=[
  {title:'待办有三个状态',text:lessons.get('states').text,demo:'create'},
  {title:'左滑分档，松手执行',text:lessons.get('todo-swipe').text,demo:'swipe'},
  {title:'双指下滑，唤醒 Agent',text:lessons.get('agent-wake').text,demo:'wake'}
 ];
 const welcome=$('onboardingWelcome'),overlay=$('onboardingOverlay'),helpBox=$('helpGuideOverlay'),coach=$('contextCoach'),card=$('contextCoachCard');
 let index=0,activeTip=null,activeTarget=null,tipTimer=0,lastTip=0,shown=0,manual=false,activeDemo=null;
 const attempted=new Set();const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const visible=el=>{if(!el||!el.isConnected||!el.getClientRects().length)return false;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&r.bottom>0&&r.top<(window.visualViewport?.height||innerHeight)&&s.visibility!=='hidden'&&s.display!=='none';};
 const active=id=>$(id)?.classList.contains('active');
 const blocked=()=>document.hidden||active('onboardingWelcome')||active('onboardingOverlay')||active('helpGuideOverlay')||!!document.querySelector('#confirmOverlay.active,#noteImagePreview.active,#noteFileActionsOverlay.active,#noteFileImportOverlay.active')||!!document.querySelector('.ai-ime-visible,.note-ime-visible')||document.activeElement?.matches('input,textarea,[contenteditable=true]');
 const svg=(d)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
 const paths=['M3 11 12 3 21 11V21H14V14H10V21H3Z','M12 3A9 9 0 1 0 21 12A9 9 0 0 0 12 3M8 12l3 3 5-6','M6 3H14L19 8V21H6Z M14 3V8H19 M9 12H16 M9 16H16','M4 6H20V21H4Z M8 3V9 M16 3V9 M4 11H20','M4 4H10V10H4Z M14 4H20V10H14Z M4 14H10V20H4Z M14 14H20V20H14Z'];
 function clearDemo(){activeDemo?.();activeDemo=null;}
 function demo(type){
  clearDemo();const box=$('onboardingDemo');box.replaceChildren();
  if(type==='create'){
   const row=document.createElement('button');row.type='button';row.className='nexa-guide-task';let status=0;const paint=()=>{row.innerHTML=svg(['M4 4H20V20H4Z','M4 4H20V20H4Z M8 12H16','M4 4H20V20H4Z M7 12l3 3 7-7'][status])+'<span>'+['未完成 · 点我体验','进行中 · 再点一次','已完成 · 仅为演示'][status]+'</span>';};row.onclick=()=>{status=(status+1)%3;paint();};paint();box.append(row);
  }else if(type==='swipe'){
   const stage=document.createElement('div');stage.className='nexa-guide-swipe';const under=document.createElement('div');under.className='nexa-guide-swipe-under';under.textContent='向左滑动';const row=document.createElement('div');row.className='nexa-guide-swipe-row';row.innerHTML=svg('M4 4H20V20H4Z')+'<span>练习任务 · 向左滑</span>';stage.append(under,row);const hint=document.createElement('p');hint.textContent='先滑到提醒档，继续滑可体验删除。仅为练习。';box.append(stage,hint);
   let drag=null;
   function resolve(dx){return nexaSwipeResolve(stage,dx,'reminder');}
   function down(e){if(drag||e.button>0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,locked:false};row.setPointerCapture?.(e.pointerId);row.style.transition='none';}
   function move(e){if(!drag||e.pointerId!==drag.id)return;const x=e.clientX-drag.x,y=e.clientY-drag.y;if(!drag.locked){if(Math.abs(x)<6&&Math.abs(y)<6)return;if(x>=0||Math.abs(x)<Math.abs(y)*1.14){cancel();return;}drag.locked=true;}drag.dx=Math.min(0,x);const state=resolve(drag.dx);row.style.transform='translate3d('+Math.max(-stage.clientWidth*.78,drag.dx)+'px,0,0)';under.dataset.action=state.action||'';under.textContent=state.action==='delete'?'删除':state.action==='reminder'?'提醒':'继续左滑';hint.textContent=state.action==='delete'?'第二档 · 松手删除（演示）':state.action==='reminder'?'第一档 · 松手设置提醒（演示）':'未达阈值 · 松手回弹';}
   function settle(){row.style.transition='transform 220ms cubic-bezier(.18,.78,.24,1)';row.style.transform='translate3d(0,0,0)';under.dataset.action='';under.textContent='向左滑动';drag=null;}
   function up(e){if(!drag||e.pointerId!==drag.id)return;const action=drag.locked?resolve(drag.dx).action:null;settle();hint.textContent=action==='delete'?'已体验删除档 · 没有删除任何真实任务':action==='reminder'?'已体验提醒档 · 没有设置真实提醒':'已回弹 · 可再次练习';}
   function cancel(){settle();}
   row.addEventListener('pointerdown',down);row.addEventListener('pointermove',move);row.addEventListener('pointerup',up);row.addEventListener('pointercancel',cancel);activeDemo=cancel;
  }else{
   const stage=document.createElement('div');stage.className='nexa-guide-gesture';stage.innerHTML='<div class="nexa-guide-gesture-demo">'+svg('M8 4V19 M5 16 8 19 11 16 M16 4V19 M13 16 16 19 19 16')+'</div><span>双指向下滑 · 松手确认</span>';const hint=document.createElement('p');hint.textContent='可以在上方演示区试试，也可直接完成教程。';box.append(stage,hint);
   const points=new Map();let matched=false;
   function down(e){if(e.pointerType==='mouse')return;if(points.size>=2){points.clear();matched=false;return;}points.set(e.pointerId,{x:e.clientX,y:e.clientY,dx:0,dy:0});stage.setPointerCapture?.(e.pointerId);}
   function move(e){const p=points.get(e.pointerId);if(!p)return;p.dx=e.clientX-p.x;p.dy=e.clientY-p.y;if(points.size===2){const [a,b]=points.values(),dy=Math.min(a.dy,b.dy);matched=dy>=52&&dy>Math.max(Math.abs(a.dx),Math.abs(b.dx))*1.25&&Math.abs(a.dy-b.dy)<=44&&Math.abs(a.dx-b.dx)<=40;stage.classList.toggle('ready',matched);}}
   function up(e){if(!points.has(e.pointerId))return;points.delete(e.pointerId);if(!points.size){hint.textContent=matched?'识别成功！正式使用时会打开 Agent。':'可以再次尝试双指同向下滑。';stage.classList.toggle('ready',matched);matched=false;}}
   function cancel(){points.clear();matched=false;stage.classList.remove('ready');}
   stage.addEventListener('pointerdown',down);stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',cancel);activeDemo=cancel;
  }
 }
 function renderIntro(){const s=intro[index];$('onboardingStep').textContent=(index+1)+' / '+intro.length;$('onboardingTitle').textContent=s.title;$('onboardingText').textContent=s.text;$('onboardingDots').innerHTML=intro.map((_,i)=>'<i class="'+(i===index?'active':'')+'"></i>').join('');$('nexaGuideBack').hidden=index===0;$('onboardingNext').disabled=false;$('onboardingNext').textContent=index===intro.length-1?'开始使用':'下一步';demo(s.demo);}
 function start(showWelcome=false){closeTip(false);closeHelp();clearDemo();index=0;manual=true;welcome.classList.toggle('active',showWelcome);overlay.classList.toggle('active',!showWelcome);overlay.classList.add('no-focus');if(!showWelcome)renderIntro();}
 function finish(skipped){clearDemo();welcome.classList.remove('active');overlay.classList.remove('active');if(!state.intro||state.intro==='existing')state.intro=skipped?'skipped':'done';/* Skip basics only; preserve explicit contextual preference. */manual=false;save();}
 function startIfNew(){if(!state.intro&&!blocked())start(true);else save();}
 function closeHelp(){helpBox.classList.remove('active');}
 function renderHelp(){const holder=$('nexaGuideModules');holder.replaceChildren();for(const section of sections){const d=document.createElement('details');d.className='nexa-guide-module';const sum=document.createElement('summary'),title=document.createElement('strong'),sub=document.createElement('small');title.textContent=section.title;sub.textContent=section.subtitle;sum.append(title,sub);d.append(sum);for(const [id,t,desc] of section.lessons){const article=document.createElement('div');article.className='nexa-guide-lesson';const b=document.createElement('b'),p=document.createElement('p');b.textContent=t;p.textContent=desc;article.append(b,p);d.append(article);}holder.append(d);}$('nexaGuideToggleTips').querySelector('b').textContent=state.tips?'关闭自动情境提示':'开启自动情境提示';}
 function help(){closeTip(false);renderHelp();helpBox.classList.add('active');}
 function closeTip(mark=true){clearTimeout(tipTimer);if(activeTip&&mark){state.seen[activeTip]=1;save();}activeTip=null;activeTarget=null;coach.classList.remove('active');}
 function reset(){closeTip(false);state.seen={};state.tips=true;attempted.clear();shown=0;lastTip=0;previousRoute='';previousEditor=false;previousAgent=false;previousDrawer=false;save();}
 function position(){if(!activeTarget)return;if(!visible(activeTarget)||blocked()){closeTip(false);return;}const r=activeTarget.getBoundingClientRect();card.classList.toggle('top',r.top+r.height/2>(window.visualViewport?.height||innerHeight)*.55);}
 function show(id,target){
  const lesson=lessons.get(id),el=typeof target==='string'?document.querySelector(target):target;
  if(!lesson||!state.intro||!state.tips||state.seen[id]||attempted.has(id)||activeTip||shown>=3||Date.now()-lastTip<30000||blocked()||!visible(el))return false;
  if(active('aiChatModal')&&!el.closest('#aiChatModal'))return false;
  activeTip=id;activeTarget=el;attempted.add(id);shown++;lastTip=Date.now();$('contextCoachEyebrow').textContent=lesson.section+' · 用到再学';$('contextCoachTitle').textContent=lesson.title;$('contextCoachText').textContent=lesson.text;$('contextCoachVisual').replaceChildren();$('contextCoachVisual').classList.remove('show');coach.classList.add('active');position();return true;
 }
 function queue(id,target){clearTimeout(tipTimer);tipTimer=setTimeout(()=>show(id,target),750);}
 function legacy(key,target){const map={summaryReminder:'summary',dailyCalendar:'daily-overview',daily_item_calendar:'daily-history',todoReminderGesturesV2:'todo-remind'};return map[key]?show(map[key],target):false;}
 let previousRoute='',previousEditor=false,previousAgent=false,previousDrawer=false;
 function scene(){
  const route=document.body.dataset.nexaPage||'home',editor=document.body.classList.contains('note-editor-open'),agent=active('aiChatModal'),drawer=!!document.querySelector('.nexa-agent-history-layer.is-open');
  if(activeTip&&(!visible(activeTarget)||blocked()||agent&&!activeTarget?.closest('#aiChatModal')||previousRoute!==route||previousEditor!==editor||previousAgent!==agent||previousDrawer!==drawer))closeTip(false);
  if(agent&&!previousAgent)queue('agent-main','#aiChatModal .ai-chat__title');
  else if(drawer&&!previousDrawer)queue('agent-history','.nexa-agent-history');
  else if(!agent&&editor&&!previousEditor)queue('note-read','#noteEditor .note-editor__header');
  else if(!agent&&!editor&&(route!==previousRoute||previousEditor||previousAgent)){
   const map={todo:['todo-swipe','#todo-list .todo-item'],notes:['note-swipe','#noteList .note-swipe-row'],daily:['daily-main','#dailyDrawer']};if(map[route])queue(...map[route]);
  }
  previousRoute=route;previousEditor=editor;previousAgent=agent;previousDrawer=drawer;
 }
 // Only teach real features when the corresponding controls have actually been used.
 document.addEventListener('click',e=>{
  const t=e.target;if(t.closest?.('.nexa-agent-plus')){if(t.closest('.nexa-agent-plus').getAttribute('aria-expanded')==='false')return;queue('agent-attach','.nexa-agent-plus');}
  else if(t.closest?.('.nexa-agent-grab'))queue('agent-sheet','.nexa-agent-grab');
  else if(t.closest?.('#noteFormatBar'))queue('note-format','#noteFormatBar');
 },false);
 document.addEventListener('nexa:todo-drag-start',()=>{closeTip(false);});
 document.addEventListener('nexa:todo-reorder',()=>queue('todo-drag','#todo-list .todo-item'));
 document.addEventListener('pointerdown',e=>{if(activeTip&&!card.contains(e.target))closeTip(false);},true);
 $('onboardingWelcomeStart').onclick=()=>start(false);$('onboardingWelcomeSkip').onclick=()=>finish(true);$('onboardingSkip').onclick=()=>finish(true);
 $('onboardingNext').onclick=()=>{if(index===intro.length-1)finish(false);else{index++;renderIntro();}};
 $('nexaGuideBack').onclick=()=>{if(index){index--;renderIntro();}};
 $('helpBtn')?.addEventListener('click',help);$('helpGuideClose').onclick=closeHelp;helpBox.addEventListener('click',e=>{if(e.target===helpBox)closeHelp();});$('replayMainTutorialBtn').onclick=()=>start(false);$('resetFeatureCoachBtn').onclick=()=>{reset();renderHelp();};$('nexaGuideToggleTips').onclick=()=>{state.tips=!state.tips;closeTip(false);save();renderHelp();};
 $('contextCoachOk').onclick=()=>closeTip(true);$('contextCoachLater').onclick=()=>closeTip(false);$('contextCoachOff').onclick=()=>{state.tips=false;closeTip(false);save();};
 window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);
 const observer=new MutationObserver(scene);observer.observe(document.body,{attributes:true,attributeFilter:['class','data-nexa-page']});for(const el of [$('aiChatModal'),document.querySelector('.nexa-agent-history-layer'),$('noteEditor')])if(el)observer.observe(el,{attributes:true,attributeFilter:['class','style']});
 window.NexaGuide={startIfNew,start,finish,help,closeHelp,closeTip,legacy,reset,position,hasSeen:key=>!!state.seen[key]};
 scene();setTimeout(startIfNew,650);
})();
