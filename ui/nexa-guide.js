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
  {id:'basics',title:'基础操作',subtitle:'五个主页面 · 新建与完成',lessons:[
   ['pages','认识底部导航','Home 看概况；Todo 管待办；Note 记内容；Daily 管每日事项；Space 管主题和工具。直接点底部五个 Tab。'],
   ['create','新建和完成','Home 可添加任务或写笔记。进入 Todo 后，用添加入口新建事项；点击事项状态控件切换状态。']]},
  {id:'todo',title:'Todo 待办',subtitle:'状态 · 筛选 · 拖曳',lessons:[
   ['todo-list','管理任务','在 Todo 用上方状态筛选查找事项，点击状态控件更新完成情况。'],
   ['todo-drag','移动或合并','长按待办内容，感到反馈后拖动；拖到另一项并停留，出现合并提示再松手，可合成清单。不要在未确认目标时松手。'],
   ['todo-remind','单条提醒','设置具体日期和时间后，到点提醒；普通待办不会因跨日自动重置。']]},
  {id:'note',title:'Note 笔记',subtitle:'知识树 · 阅读编辑 · 附件',lessons:[
   ['note-list','整理笔记','在 Note 浏览笔记，知识树入口展开主题，使用添加入口创建内容；主题与笔记分开管理。'],
   ['note-read','阅读与编辑','打开笔记后可阅读、搜索正文；点击标题或正文进入编辑，右上角勾保存并回到阅读。'],
   ['note-format','格式工具','在编辑状态用底部工具栏设置粗体、高亮、标题和列表；标题工具长按横滑选择层级。'],
   ['note-file','添加附件','在 Note 编辑器的附件入口添加照片或文件，图片使用系统照片选择器。']]},
  {id:'daily',title:'Daily 每日事项',subtitle:'每日重置 · 历史日历',lessons:[
   ['daily-main','每天重新开始','适合喝水、运动等重复事项。每日完成状态独立，第二天可以重新记录。'],
   ['daily-history','回看完成记录','点击每日事项的日历图标查看这件事的长期完成情况。'],
   ['daily-overview','查看每日轨迹','在完成记录中查看过去日期和当天明细。']]},
  {id:'agent',title:'Nexa Agent',subtitle:'双指唤醒 · 会话 · 多模态',lessons:[
   ['agent-wake','随时唤醒 Agent','在 Nexa 内两个手指同时向下滑一段距离，再松开。键盘、选字或阻塞弹层打开时暂不触发。Home 右上角菱形也可打开。'],
   ['agent-main','用自然语言处理事情','试着说“列出未完成待办”或“搜索我的笔记”。查询结果可以点开；涉及数据修改时先核对确认。'],
   ['agent-history','找到以前的对话','点 Nexa Agent 标题或在聊天区域向右滑，打开历史。搜索标题和正文，右上角加号新建，更多菜单可管理会话。'],
   ['agent-sheet','自由调整工作台','拖动顶部横杠调整高度；双击横杠进入全屏，再双击恢复。关闭后返回原页面。'],
   ['agent-attach','发送图片与文件','点击输入框左边加号，选择照片或文件。先在本地暂存，点击发送才传输给所选模型；图片能否理解取决于模型接口。'],
   ['agent-results','查看工具结果','展开工作进程看真实调用与耗时；图表、记录和文档可交互，停止按钮中止后续执行，不撤销已经完成的修改。']]},
  {id:'space',title:'Space 与设置',subtitle:'分类主题 · 回收站 · 指南',lessons:[
   ['space-tools','找到管理工具','Space 中整理分类、主题与工具。使用指南可重看教程，回收站恢复误删事项。'],
   ['summary','每日总结提醒','在每日总结提醒中设置固定时间，和单条任务的具体提醒分开。']]}
 ];
 const lessons=new Map(sections.flatMap(s=>s.lessons.map(([id,title,text])=>[id,{id,title,text,section:s.title}])));
 const intro=[
  {title:'五个页面，一个工作台',text:lessons.get('pages').text,demo:'nav'},
  {title:'记录一件事，从这里开始',text:'Home 的添加任务、写一篇笔记入口，可以直接开始记录。待办状态可点击切换，笔记不计入完成率。',demo:'create'},
  {title:'双指下滑，随时打开 Agent',text:lessons.get('agent-wake').text,demo:'wake'}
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
  if(type==='nav'){
   const row=document.createElement('div');row.className='nexa-guide-nav';['Home','Todo','Note','Daily','Space'].forEach((label,i)=>{const item=document.createElement('button');item.type='button';item.innerHTML=svg(paths[i])+'<span>'+label+'</span>';item.setAttribute('aria-pressed',String(i===0));item.onclick=()=>{row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===item)));hint.textContent=['今日概况','需要完成的任务','长期记录与主题','每天重复的事项','分类、工具和设置'][i];};row.append(item);});const hint=document.createElement('p');hint.textContent='今日概况 · 点任一标签体验';box.append(row,hint);
  }else if(type==='create'){
   const row=document.createElement('button');row.type='button';row.className='nexa-guide-task';let status=0;const paint=()=>{row.innerHTML=svg(['M4 4H20V20H4Z','M4 4H20V20H4Z M8 12H16','M4 4H20V20H4Z M7 12l3 3 7-7'][status])+'<span>'+['未完成 · 点我体验','进行中 · 再点一次','已完成 · 仅为演示'][status]+'</span>';};row.onclick=()=>{status=(status+1)%3;paint();};paint();box.append(row);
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
 function finish(skipped){clearDemo();welcome.classList.remove('active');overlay.classList.remove('active');if(!state.intro||state.intro==='existing')state.intro=skipped?'skipped':'done';if(skipped&&state.intro==='skipped')state.tips=false;manual=false;save();}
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
  if(agent&&!previousAgent)queue('agent-main','#aiChatModal .ai-chat__header');
  else if(drawer&&!previousDrawer)queue('agent-history','.nexa-agent-history');
  else if(!agent&&editor&&!previousEditor)queue('note-read','#noteEditor .note-editor__header');
  else if(!agent&&!editor&&(route!==previousRoute||previousEditor||previousAgent)){
   const map={todo:['todo-list','#fab'],notes:['note-list','#noteToolbarRow'],daily:['daily-main','#dailyDrawer'],space:['space-tools','#nexaSpace']};if(map[route])queue(...map[route]);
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
