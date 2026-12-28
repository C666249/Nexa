const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8');
test('passive archive saves preserve December 10; actual send moves to December 11',()=>{
 const f=new Function(j.slice(j.indexOf(' function historyActivityTime('),j.indexOf(' function saveSession('))+';return historyActivityTime')();
 const dec10=new Date(2026,11,10,23,58).getTime(),dec11=new Date(2026,11,11,9,10).getTime(),id=dec10.toString(36)+'_a';
 const previous={updated:dec10};a.equal(f(previous,null,id),dec10);a.equal(f(previous,undefined,id),dec10);a.equal(f(previous,dec11,id),dec11);
 a.equal(f({updated:dec11},null,id),dec11);a.equal(f(undefined,null,id),dec10);
 a.equal(f(previous,NaN,id),dec10);a.equal(f(previous,0,id),dec10);
});
test('only accepted send advances activity; switching and deletion reset active timestamp; archive sort independent of viewing',()=>{
 a.equal((j.match(/currentSessionSentAt=Date\.now\(\)/g)||[]).length,1);
 a.match(j,/bubble\('user',text\);[^\n]*?currentSessionSentAt=Date.now\(\);history.push/);
 a.match(j,/updated:historyActivityTime\(previous,currentSessionSentAt,currentSessionId\)/);
 a.match(j,/currentSessionId=saved\?saved.id:newSession\(\).id;currentSessionSentAt=null/);
 a.match(j,/currentSessionId=newSession\(\).id;currentSessionSentAt=null;\n  closeMenu/);
 a.match(j,/const next=\[entry,\.\.\.sessions.filter\(s=>s.id!==entry.id\)\]\.sort/);
 a.match(j,/input.addEventListener\('input',\(\)=>\{clearTimeout\(draftTimer\);draftTimer=setTimeout\(saveSession,600\)/);
 a.match(j,/title:value,renamed:true/);a.match(j,/pinned:pinning,pinnedAt:pinning\?newest:0/);
 a.equal(j,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));
});