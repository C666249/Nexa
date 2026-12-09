/* Local daily note-open counters. Separate from note storage. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaAgentActivity=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const KEY='nexa_agent_note_activity_v1',DAYS=90;
function day(ts){const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function dayAgo(ts,n){const d=new Date(ts);d.setDate(d.getDate()-n);return day(d);}
function load(storage,now){try{const s=JSON.parse(storage.getItem(KEY)||'null');if(s&&typeof s.started==='string'&&s.days&&typeof s.days==='object')return s;}catch(_){}return {started:day(now),days:{}};}
function init(storage,now=Date.now()){try{const s=load(storage,now);storage.setItem(KEY,JSON.stringify(s));}catch(_){}}
function record(storage,id,now=Date.now()){if(!Number.isSafeInteger(id)||id<=0)return false;try{const s=load(storage,now),date=day(now),cut=dayAgo(now,DAYS-1);for(const k of Object.keys(s.days))if(k<cut||k>date)delete s.days[k];const d=s.days[date]||{};d[id]=Math.min(1000000,(Number(d[id])||0)+1);s.days[date]=d;storage.setItem(KEY,JSON.stringify(s));return true;}catch(_){return false;}}
function summarize(storage,period,notes,now=Date.now()){const n={today:1,week:7,month:30}[period];if(!n)throw Error('统计周期无效');const s=load(storage,now),start=dayAgo(now,n-1),end=day(now),totals=new Map(),daily=[];
 for(let i=n-1;i>=0;i--){const date=dayAgo(now,i),d=s.days[date]||{};let sum=0;for(const [id,value] of Object.entries(d)){if(!Number.isSafeInteger(Number(id))||Number(id)<=0||!Number.isSafeInteger(value)||value<0)continue;totals.set(Number(id),(totals.get(Number(id))||0)+value);sum+=value;}daily.push({date,label:date.slice(5),value:sum});}
 const names=new Map(notes.map(n=>[Number(n.id),String(n.title||'未命名')]));
 const entries=[...totals].map(([id,count])=>({id,title:names.get(id)||'已删除笔记',available:names.has(id),count})).sort((a,b)=>b.count-a.count||a.id-b.id);
 return {period,start,end,started:s.started,partial:s.started>=start,total:entries.reduce((a,e)=>a+e.count,0),entries:entries.slice(0,30),unique:entries.length,daily};
}
return {KEY,DAYS,day,init,record,summarize};
});
