/* Host-owned constraints. A proposal may fill gaps, never weaken the user's bounds. */
(function(root){
 'use strict';
 const fault=message=>Object.assign(Error(message),{code:'coverage'});
 const pad=n=>String(n).padStart(2,'0');
 const day=ts=>{const d=new Date(ts);return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');};
 const numeral='[零一二两三四五六七八九十\\d]+';
 function number(raw){
  if(!raw)return null;
  if(/^\d+$/.test(raw))return Number(raw);
  const digits='零一二三四五六七八九',parts=raw.replace(/两/g,'二').split('十');
  const n=parts.length===1?digits.indexOf(parts[0]):10*(parts[0]?digits.indexOf(parts[0]):1)+(parts[1]?digits.indexOf(parts[1]):0);
  return n>0?n:null;
 }
 function constraints(text,requireAlarm=false,now=Date.now()){
  const s=text.normalize('NFKC').replace(/\s/g,'');
  const onlyRead=/只(?:分析|讨论|查询|查看|解释|给建议|提供建议|规划|看)|不要(?:执行|操作|创建|写入)|^(?:如何|怎么|为什么|什么是)/.test(s);
  const action=!onlyRead&&(requireAlarm||/创建|新增|新建|添加|写入|保存|重命名|改名|修改|删除|设置|移动|归档|合并|标记|调整|更改|延后|推迟|提前|撤销|提醒我/.test(s));
  const daily=s.search(/每天|每日|逐日/);
  const days=daily>=0?number(s.match(new RegExp('('+numeral+')天'))?.[1]):null;
  const count=s.match(new RegExp('('+numeral+')(?:个|条|项|份)(?:独立的?)?(?:待办|任务)'));
  const explicit=number(count?.[1]);
  const creates=action&&/创建|添加|新建|新增|安排|写入/.test(s)&&/任务|待办|清单|日程/.test(s);
  const todos=creates?(days&&(!count||count.index>daily)?days*(explicit||1):explicit):null;
  const tomorrow=new Date(now);tomorrow.setDate(tomorrow.getDate()+1);
  let starts=null;
  if(days){
   if(/从明天|明天起/.test(s))starts=[day(tomorrow)];
   else if(/从今天|今天起/.test(s))starts=[day(now)];
   else if(/未来|接下来/.test(s))starts=[day(now),day(tomorrow)];
  }
  const alarms=action&&(requireAlarm||/提醒|闹钟/.test(s)&&!/(?:不|取消|无需).{0,4}提醒/.test(s));
  const time=s.match(new RegExp('(凌晨|早上|上午|中午|下午|晚上|傍晚)?('+numeral+')(?:点|:)(半|[0-9]{1,2})?'));
  let hour=number(time?.[2]),at=null;
  if(alarms&&time&&hour!=null&&(time[1]||hour>12||time[0].includes(':'))){
   if(/下午|晚上|傍晚/.test(time[1])&&hour<12)hour+=12;
   if(/凌晨|上午|早上/.test(time[1])&&hour===12)hour=0;
   at=pad(hour)+':'+pad(time[3]==='半'?30:Number(time[3]||0));
  }
  const anchor=s.includes('从现在')?'now':/延后|推迟|提前/.test(s)?'original':null;
  return {onlyRead:onlyRead||(!action&&/[?？]$/.test(s)),action,creates,todos,days,starts,alarms,at,anchor,sign:s.includes('提前')?-1:1};
 }
 function describe(g){
  return [g.days&&g.days+' 个不同日期',g.todos&&g.todos+' 条独立待办',g.alarms&&(g.todos||'对应')+' 条提醒',g.at&&'本地时间 '+g.at].filter(Boolean).join('，');
 }
 function check(g,tasks,proposal){
  const dates=new Set(tasks.map(t=>t.date)),alarms=tasks.filter(t=>t.time).length;
  if(g.todos&&g.todos!==tasks.length||g.days&&dates.size!==g.days||g.alarms&&alarms!==tasks.length||
     g.at&&tasks.some(t=>t.time!==g.at))throw fault('提案未覆盖原目标，请完整重新提案：'+describe(g));
  if(proposal&&(proposal.todos!==tasks.length||proposal.days!==dates.size||proposal.reminders!==alarms))
   throw fault('提案与声明的目标数量不一致，请列出全部任务或询问缺失信息');
  if(g.days){
   const ordered=[...dates].sort();
   if(g.starts&&!g.starts.includes(ordered[0]))throw fault('请核对首日，应从 '+g.starts.join(' 或 ')+' 开始，日期不明确先询问');
   for(let i=1;i<ordered.length;i++){
    const date=new Date(ordered[i-1]+'T12:00:00');date.setDate(date.getDate()+1);
    if(day(date)!==ordered[i])throw fault('每日安排必须连续，请重新规划');
   }
   const perDay=g.todos/g.days;
   if(perDay&&ordered.some(d=>tasks.filter(t=>t.date===d).length!==perDay))throw fault('每日待办数量不符');
  }
 }
 function scope(w,g,jobs,batch){
  const effects=[];
  for(const [index,j] of jobs.entries()){
   const id='effect-'+index;
   effects.push({id,tool:batch?'create_todo':j.plan.name,args:j.args||j.plan.args,alarm:batch?null:j.alarm??null});
   if(batch&&j.alarm)effects.push({id:'alarm-'+index,tool:'set_reminder',after:id,alarm:j.alarm});
  }
  return JSON.parse(JSON.stringify({id:w.id,text:w.text,goal:g,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,effects}));
 }
 function verify(w){
  const s=w.scope;
  if(!s)return !w.fusion; // Unmodified pre-155 receipts.
  if(!w.approved||s.id!==w.id||s.text!==w.text||s.effects.length!==w.receipts.length)return false;
  const ids=new Set(),alarms=new Set(),links=new Map(),tasks=[];
  for(const [i,expected] of s.effects.entries()){
   const r=w.receipts[i],c=r?.changes?.[0];
   if(!c||r.name!==expected.tool||r.effectId!==expected.id)return false;
   if(r.name==='create_todo'){
    const a=expected.args;
    if(ids.has(c.id)||c.after?.text!==a.text||a.plannedAt!=null&&a.plannedAt!==c.after.createdAt)return false;
    ids.add(c.id);links.set(expected.id,c.id);
    tasks.push({date:day(c.after.createdAt),id:c.id});
   }
   if(r.name==='set_reminder'){
    const target=expected.after?links.get(expected.after):expected.args.id;
    if(c.id!==target||alarms.has(target)||c.alarm!==expected.alarm||c.after?.reminderAt!==expected.alarm)return false;
    alarms.add(target);
    const task=tasks.find(t=>t.id===target);
    if(task){
     const d=new Date(c.alarm);if(task.date!==day(c.alarm))return false;
     task.time=pad(d.getHours())+':'+pad(d.getMinutes());
    }
   }
  }
  if(tasks.length)check(s.goal,tasks);
  return true;
 }
 const api={constraints,describe,check,scope,verify};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaGoal=api;
})(globalThis);
