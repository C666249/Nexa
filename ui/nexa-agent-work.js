/* A plan contains proposed tool names. Only the executor can record a receipt. */
(function(root){
 'use strict';
 const labels={
  search_notes:'检索笔记',read_note:'读取笔记正文',search_todos:'检索待办',list_topics:'查询主题',
  note_activity:'统计笔记使用',todo_stats:'统计待办',memory:'检索相关记忆',compose:'整理分析结果',
  create_todo:'创建待办',create_note:'创建笔记',create_topic:'创建主题',set_reminder:'设置提醒',
  rename_todo:'重命名待办',move_note:'移动笔记',set_todo_category:'更新分类',set_todo_status:'更新状态',
  merge_todos:'合并待办',delete_todo:'删除待办',delete_note:'删除笔记'
 };
 const writes=Object.keys(labels).slice(Object.keys(labels).indexOf('create_todo'));
 const numerals='零一二三四五六七八九十';
 function study(text){
  if(/不(?:用|要|需要)|无需|别.{0,5}(?:创建|设置|提醒)/.test(text)||!/笔记|笔录/.test(text)||!/(复习|学习|备考|温习|刷题)/.test(text)||!/计划|安排|规划/.test(text))return null;
  const m=text.match(/(\d{1,2}|[一二三四五六七八九十两])\s*(?:天|日)(?!期)/);
  const count=m?(Number(m[1])||(m[1]==='两'?2:numerals.indexOf(m[1]))):/一周|七日/.test(text)?7:0;
  if(count<1||count>14||/\d{3,}天|[一二三四五六七八九十]十[一二三四五六七八九]?天|十[一二三四五六七八九]天/.test(text)||/导出|文档|思维导图|删除|移动|创建笔记|保存为笔记/.test(text))return null;
  const subject=(text.match(/英语|英文|六级|四级|数学|刑诉法|刑事诉讼法|治安管理学|管理学|统计学|经济学|政治|历史|物理|化学|编程|高数|雅思|考研|[a-zA-Z]{2,}/i)||[])[0]||(text.match(/(?:整理|搜索|查看|根据|读取|总结|梳理|检索)(?:一下)?(?:我|我的)?(?:最近|近期)?的?([^，,。；;]{1,16}?)?(?:学习)?笔记/)?.[1]||'').replace(/^(?:的|最近的?|我的?|学习)+$/,'');
  const remind=/提醒|闹钟/.test(text)&&!/(不要|不用|无需|别).{0,6}(提醒|闹钟)/.test(text);
  const create=(remind||/待办|todo|加入日程/i.test(text))&&!/(不要|不用|无需|别).{0,8}(待办|创建|写入)/.test(text);
  const days=count<=10?numerals[count]:String(count);
  const steps=[['notes','检索'+subject+'学习笔记'],['memory','读取个人学习习惯'],['compose','归纳知识点并制定计划']];
  if(create)steps.push(['tasks','创建'+days+'天复习待办']);
  if(remind&&create)steps.push(['alarms','设置提醒并核验结果']);
  return {title:'复习计划',count,subject,remind:remind&&create,create,steps:steps.map(([tool,label])=>({tool,label}))};
 }
 function intent(raw){
  const text=String(raw||'').trim();
  if(!text||/举例|假设|测试一下|怎么操作|如何操作|仅解释|只想了解|不要执行|不要操作|不要读取/.test(text))return null;
  const specific=study(text);if(specific)return specific;
  // Search/verify are implementation steps of one reminder operation, not a Work plan.
  if(/提醒|闹钟/.test(text)&&!/(?:创建|新建|新增|添加|写入|保存|生成|制定|安排).{0,16}(?:待办|任务|清单|笔记|主题|日程|计划)|(?:整理|规划|总结|归纳|分析|统计|移动|归档|合并|重命名|分类|标记|删除)/.test(text))return null;
  if(!/笔记|待办|清单|主题|提醒|日程|todo|note|任务|记忆/i.test(text)||/附件|导出|文件|思维导图|脑图|图表|表格|pdf|word|写入记忆|删除记忆|记住/i.test(text))return null;
  const actions=text.match(/查找|查询|找出|搜索|检索|列出|读取|查看|分析|统计|整理|规划|总结|归纳|生成|制定|创建|新建|添加|写入|保存|设置|提醒|移动|归档|合并|重命名|分类|标记|删除|安排/g)||[];
  if(actions.length<2||!/(然后|接着|再|并|同时|之后|最后|以及|[，,；;\n]|先.+后)/.test(text))return null;
  return {title:'任务计划',steps:[]};
 }
 const protocol='请拆解当前用户请求，仅返回 {"title":"任务短名","steps":[{"tool":"工具名","purpose":"本步骤的具体目标"}]}。按依赖顺序规划 2 至 12 步。只规划用户要求的必要操作，不授权、不执行、不标完成。可选工具 '+Object.keys(labels).join('、')+'。memory 是本地习惯检索，compose 是基于材料生成中文正文。先检索真实目标，分析笔记须在 search_notes 后用 read_note，逐篇读取，按用户要求规划写入和提醒，每个工具调用单独一步。不要将多个写入并成一步。不要在最后安排重复总结。';
 function parse(raw){
  if(typeof raw!=='string'||raw.length>30000)throw Error('规划响应过长');
  return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
 }
 function blueprint(raw,text){
  const p=parse(raw);
  if(!p||!Array.isArray(p.steps)||p.steps.length<2||p.steps.length>12)throw Error('需要 2 至 12 个可执行步骤');
  const steps=p.steps.map(x=>{
   if(!x||typeof x.tool!=='string'||!Object.hasOwn(labels,x.tool)||typeof x.purpose!=='string'||!x.purpose.trim()||x.purpose.length>120)throw Error('规划中有未知工具或缺少目标');
   return {tool:x.tool,label:labels[x.tool],purpose:x.purpose.trim()};
  });
  if(/提醒/.test(text)&&!/(不要|不用|取消|无需).{0,6}提醒/.test(text)&&!steps.some(s=>s.tool==='set_reminder'))throw Error('计划缺少提醒步骤');
  if(/(?:添加|创建|新建|生成|加入).{0,10}待办/.test(text)&&!steps.some(s=>s.tool==='create_todo'))throw Error('计划缺少待办步骤');
  if(/笔记/.test(text)&&/整理|总结|归纳|分析/.test(text)&&!steps.some(s=>s.tool==='read_note'))throw Error('分析笔记必须先读取正文');
  if(steps.some(s=>writes.includes(s.tool)))steps.push({tool:'verify',label:'核验写入结果'});
  return {title:typeof p.title==='string'&&p.title.trim()?p.title.trim().slice(0,20):'任务计划',steps};
 }
 function syllabus(raw,count){
  const p=parse(raw),valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
  if(!valid(p?.summary,4000)||!Array.isArray(p.days)||p.days.length!==count)throw Error('每日计划数量不符');
  const days=p.days.map(x=>{
   if(!valid(x?.title,120)||!Array.isArray(x.items)||!x.items.length||x.items.length>8||x.items.some(t=>!valid(t,250)))throw Error('复习清单格式无效');
   return {title:x.title.trim(),items:x.items.map(t=>t.trim())};
  });
  return {summary:p.summary,days};
 }
 function calendar(date,time,count,now=Date.now()){
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||time&&!/^\d\d:\d\d$/.test(time))throw Error('请选择日期与时间');
  const start=new Date(date+'T'+(time||'12:00')+':00');
  if(!Number.isFinite(+start)||time&&+start<=now+5000||start.getDate()!==Number(date.slice(-2))||time&&start.toTimeString().slice(0,5)!==time)throw Error('请选择未来的提醒时间');
  return Array.from({length:count},(_,i)=>{
   const d=new Date(+start);d.setDate(d.getDate()+i);
   const day=d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日';
   return {timestamp:+d,day,time:time?day+time:''};
  });
 }
 // Recover only from read misses. Repeated arguments consume the same
 // two-attempt budget, but never trigger duplicate local scans.
 async function recoverSearch(tool,args,result,rewrite,read,ensure){
  if(!['search_todos','search_notes','list_topics'].includes(tool))throw Error('不可重试写入');
  const attempts=[args];
  for(let i=0;i<2&&result.ok&&!result.total;i++){
   ensure();const next=await rewrite(attempts.slice());ensure();
   if(attempts.some(a=>JSON.stringify(a)===JSON.stringify(next)))continue;
   args=next;attempts.push(args);result=read(args);
  }
  if(!result.ok)throw Error(result.message||'检索失败');
  return {args,result};
 }
 function make(text,plan){return {...plan,text,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),done:[],receipts:[],phase:'running',error:''};}
 function validateSaved(w){
  return w&&typeof w.id==='string'&&typeof w.text==='string'&&typeof w.title==='string'&&Array.isArray(w.steps)&&w.steps.length<=13&&w.steps.every(x=>x&&typeof x.label==='string'&&(Object.hasOwn(labels,x.tool)||['notes','tasks','alarms','verify'].includes(x.tool)))&&Array.isArray(w.done)&&w.done.length<=w.steps.length&&w.done.every((x,i)=>x?.ok===true&&x.tool===w.steps[i].tool)&&Array.isArray(w.receipts);
 }
 function writeFingerprint(name,args){
  const raw=name+JSON.stringify(args);let hash=2166136261;
  for(let i=0;i<raw.length;i++)hash=Math.imul(hash^raw.charCodeAt(i),16777619);
  return name+':'+raw.length+':'+(hash>>>0).toString(16);
 }
 function writeToken(w,key){return w.id+'/'+key;}
 function beginWrite(w,name,key,args){
  if(w.inflight)throw Error('上次写入未能核验，未自动重放');
  if(!writes.includes(name)||!/^(?:step|tasks|alarms)\d{1,2}$/.test(key))throw Error('任务写入范围无效');
  const fingerprint=writeFingerprint(name,args);
  if(w.receipts.some(r=>r.fingerprint===fingerprint||r.exact===name+JSON.stringify(args)))throw Error('检测到重复写入，已停止');
  return w.inflight={key,name,token:writeToken(w,key),fingerprint,recordId:Number.isSafeInteger(args?.id)?args.id:null};
 }
 function reconcileWrite(w,io){
  const f=w.inflight;
  const unknown=()=>Error('上次写入状态待核验，未自动重放。请先核对操作历史和真实记录');
  if(!f){if(w.pendingAlarm)throw unknown();return null;}
  if(typeof f!=='object'||!writes.includes(f.name)||!/^(?:step|tasks|alarms)\d{1,2}$/.test(f.key)||f.token!==writeToken(w,f.key)||typeof f.fingerprint!=='string')throw unknown();
  const matches=io.entries.filter(e=>e?.workReceipt?.token===f.token);
  if(matches.length!==1||matches[0].undone)throw unknown();
  const e=matches[0],r=e.workReceipt;
  if(r.name!==f.name||r.fingerprint!==f.fingerprint||!Array.isArray(r.rows)||!Array.isArray(e.changes)||!e.changes.length)throw unknown();
  const changes=e.changes.map(c=>{
   if(!['todo','note','topic','bin'].includes(c.kind)||!Number.isSafeInteger(c.id))throw unknown();
   const now=io.snapshot(c.kind,c.id).value;
   if(JSON.stringify(io.canonical(c.kind,now))!==JSON.stringify(io.canonical(c.kind,c.after)))throw Error('已写入的记录发生变化，请核对后继续。未自动重放');
   io.verify(c.kind,c.id,now);
   return {kind:c.kind,id:c.id,after:c.after};
  });
  if(f.name==='set_reminder'){
   const target=changes.find(c=>c.kind==='todo'&&c.id===f.recordId),alarm=target?.after?.reminderAt;
   if(!Number.isSafeInteger(alarm)||io.verifyAlarm(target.id,alarm)!==true)throw unknown();
   target.alarm=alarm;
  }
  // Journal rows are compact. Rehydrate verified live records so a following
  // Work step sees the same revision and alarm timestamp as a normal receipt.
  const rows=r.rows.map(row=>row.deleted?row:io.resolve(row.kind,row.id));
  const receipt={key:f.key,fingerprint:f.fingerprint,changes,rows};
  w.receipts.push(receipt);w.inflight=null;w.pendingAlarm=null;return receipt;
 }
 async function run(w,io){
  const ensure=()=>{if(!io.active())throw Error('任务已暂停');};
  const checkpoint=()=>{ensure();io.paint();if(!io.save())throw Error('无法保存断点，请检查历史空间');};
  try{
   const alreadyComplete=w.steps.length>0&&w.done.length===w.steps.length;
   w.phase=alreadyComplete?'done':'running';w.error='';checkpoint();
   if(alreadyComplete)return;
   if(!w.steps.length){const plan=await io.plan();ensure();Object.assign(w,plan);checkpoint();}
   while(w.done.length<w.steps.length){
    const step=w.steps[w.done.length];ensure();io.paint();
    const result=await io.execute(step,checkpoint);ensure();
    if(result?.ok!==true)throw Error(result?.message||'未获得成功回执');
    w.done.push({tool:step.tool,ok:true,detail:String(result.detail||'').slice(0,160),at:Date.now()});
    if(w.done.length===w.steps.length)w.phase='done';
    checkpoint();
   }
  }catch(e){
   if(!io.active())return;
   w.phase=e.cancelled?'paused':'failed';w.error=e.message||'执行中断';io.paint();io.save();
  }
 }
 const api={recoverSearch,intent,make,run,validateSaved,protocol,blueprint,syllabus,calendar,writes,labels,beginWrite,reconcileWrite};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaWork=api;
})(globalThis);
