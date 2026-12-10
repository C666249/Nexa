const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {historyDateLabel,groupHistoryDates}=require('../ui/nexa-agent-core.js');
test('date grouping uses local calendar with no current year prefix or time',()=>{
 const now=new Date(2026,11,10),d=(y,m,day,h=0)=>new Date(y,m-1,day,h).getTime();
 assert.equal(historyDateLabel(d(2026,12,6),now),'12/6');
 assert.equal(historyDateLabel(d(2025,12,6),now),'2025/12/6');
 assert.equal(historyDateLabel(d(2026,12,6),new Date(2027,0,1)),'2026/12/6');
 assert.equal(historyDateLabel(undefined,now),'日期未知');
 const hits=[{session:{id:'a',updated:d(2026,12,6,15)}},{session:{id:'b',updated:d(2025,12,6)}},{session:{id:'c',updated:d(2026,12,6,2)}}];
 assert.deepEqual(groupHistoryDates(hits,now).map(g=>[g.label,g.hits.map(h=>h.session.id)]),[['12/6',['a','c']],['2025/12/6',['b']]]);
});
test('compact history preserves search and actions; attachments retain native handlers and size',()=>{
 const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
 assert.match(a,/for\(const group of groupHistoryDates\(hits\)\)/);
 assert.match(a,/historyActions\(s,item\)/);assert.match(a,/switchSession\(s.id,q\)/);
 assert.match(a,/attachmentChoice\(label,kind\).*pickAttachment\(kind\)/);
 assert.match(c,/min-height:42px;padding:9px 36px 9px 8px/);
 assert.match(c,/nexa-agent-attach-capsule svg\{width:22px;height:22px/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});