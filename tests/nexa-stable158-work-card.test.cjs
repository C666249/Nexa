const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),css=fs.readFileSync('ui/nexa-agent-work.css','utf8');
const legacy=new Function(j.slice(j.indexOf(' function normalizeChoiceArchive('),j.indexOf(' function restoreChoiceArchive('))+';return legacyChoiceArchive')();
test('completed old Work confirmation restores a read-only structured history record',()=>{
 for(const title of ['确认工具操作','确认复习安排']){
  const r=legacy(title+'\n原始请求：创建待办\n2026-12-13 提醒 20:00\n已确认');
  a.equal(r.kind,'confirm');a.equal(r.state,'confirmed');a.equal(r.title,title);a.match(r.summary,/2026-12-13/);
  a.equal(legacy(title+'\n原始请求：创建待办\n已取消').state,'cancelled');
 }
 a.equal(legacy('普通聊天\n确认工具操作\n已确认'),null);
 a.equal(legacy('确认工具操作\n普通说明'),null);
});
test('live Work consent saves state before detaching and persists after settlement; restores without live authority',()=>{
 const body=j.slice(j.indexOf(' function workConsent('),j.indexOf(' async function workRequest('));
 a.match(body,/archive\('pending'\)/);a.match(body,/archive\(state,confirmedDates\);pending=null/);a.match(body,/p.append\(status\);releaseChoice\(p\);saveSession\(\)/);
 a.match(body,/end\('confirmed',dates\?/);a.match(body,/end\('cancelled'\)/);
 a.match(j,/row.type==='choice'\)restoreChoiceArchive\(row.data\)/);a.match(j,/parsed.state==='pending'\?'interrupted'/);
 a.match(j,/if\(choice\)return \{type:'choice',data:choice\}/);
});
test('structured date/time/title, compact heading and original animated plan mechanics coexist',()=>{
 a.match(j,/nx-step-meta/);a.match(j,/nx-step-text/);a.match(j,/nx-step-time/);
 a.match(css,/nx-step-meta\{[^}]*flex-wrap:wrap/);
 a.match(css,/nx-plan-reveal\{[^}]*360ms/);
 a.match(j,/setTraceStateIcon\(slot,\(\{done:'success',running:'running'/);
 for(const p of ['nexa-agent.js','nexa-agent-native.js','nexa-agent-work.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
