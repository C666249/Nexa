const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),o=fs.readFileSync('ui/nexa-agent-output.js','utf8'),s=fs.readFileSync('ui/nexa-agent-output.css','utf8'),u=fs.readFileSync('android/app/src/main/java/com/nexa/app/NexaStableUpdater.kt','utf8');
test('compact tables have no independent vertical scroll and ordinary cells stay on one line',()=>{
 const tail=s.slice(s.indexOf('/* Stable 108'));
 a.match(tail,/max-height:none;height:auto;overflow-x:auto;overflow-y:hidden;overscroll-behavior:contain auto/);
 a.match(tail,/padding:6px 10px/);a.match(tail,/white-space:nowrap/);a.match(tail,/fmv-cell-long/);
 a.match(c,/nexa-rich-table-wrap\{margin:7px 0;max-height:none;height:auto;overflow-x:auto;overflow-y:hidden/);
 a.match(o,/classList\.toggle\('fmv-cell-long'/);a.match(j,/\.fmv-table-scroll/);
});
test('latest entry pin is cancelled by interaction and search preserves explicit location',()=>{
 const from=j.indexOf(' function jumpLatest('),to=j.indexOf(' const reduceMotion=',from);
 let latestEpoch=0,manualScroll=false,follow=false,closed=false,currentSessionId='a';
 const jobs=[];let top=0,writes=0,ime=false;
 const messages={scrollHeight:1000,clientHeight:300,get scrollTop(){return top;},set scrollTop(v){writes++;top=Math.max(0,Math.min(v,this.scrollHeight-this.clientHeight));},classList:{add(){},remove(){}}};
 const modal={classList:{contains:k=>k==='agent-ime-tracking'&&ime}};
 const h=new Function('messages','requestAnimationFrame','setTimeout','modal', 'let latestEpoch=0,manualScroll=false,follow=false,closed=false,currentSessionId="a";function resetLatestIntent(){}'+j.slice(from,to)+';return {jumpLatest,cancel(){latestEpoch++;}}')(messages,f=>jobs.push(f),f=>jobs.push(f),modal);
 h.jumpLatest();a.equal(messages.scrollTop,700);while(jobs.length)jobs.shift()();a.equal(writes,1);
 h.jumpLatest();h.cancel();messages.scrollTop=10;while(jobs.length)jobs.shift()();a.equal(messages.scrollTop,10);
 ime=true;h.jumpLatest();while(jobs.length)jobs.shift()();a.equal(messages.scrollTop,10);
 a.match(j,/sheet\.focus\(\{preventScroll:true\}\);jumpLatest\(\)/);
 a.match(j,/if\(query\)\{locateHistory\(query\);follow=atBottom\(\);\}else jumpLatest\(\)/);
});
test('deletion commits archive first and cannot restore the old session',()=>{
 const f=j.slice(j.indexOf(' function deleteHistorySession'),j.indexOf(' function historyActions'));
 a.ok(f.indexOf('persistArchive(next)')<f.indexOf('currentSessionId=newSession().id'));a.match(f,/restoringSession=true/);
 a.match(f,/liveSessions\.delete\(id\)/);a.match(f,/messages\.replaceChildren\(\)/);a.match(f,/linear-gradient\(135deg/);a.match(f,/duration=760/);
 a.match(j,/button\('确认删除',\(\)=>deleteHistorySession\(s.id\)\)/);
 a.match(j,/finishSessionDissolve\?\.\(\);latestEpoch\+\+/);a.doesNotMatch(j,/请先切换至其他会话/);
});
test('updater retains only verified APK, and retries its own pending sessions',()=>{
 a.match(u,/verifyApk\(pm, temp, release, pin\)[\s\S]*temp\.renameTo\(file\)/);
 a.match(u,/val reusable = file\.isFile && runCatching \{ verifyApk\(pm, file, release, pin\) \}/);
 a.match(u,/installer\.mySessions\.filter \{ it\.appPackageName == PACKAGE \}/);
 a.match(u,/partial\?\.delete\(\)/);a.doesNotMatch(u,/if \(!file\.delete\(\)\) throw IOException\("无法清理下载/);
 for(const p of ['nexa-agent.js','nexa-agent-output.js','nexa-agent-output.css','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
