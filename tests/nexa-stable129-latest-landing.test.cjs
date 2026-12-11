const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
const source=j.slice(j.indexOf(' function latestLandingStart('),j.indexOf(' function smoothLatest(){'));
const {latestLandingStart:start,latestLandingStep:step}=new Function(source+';return {latestLandingStart,latestLandingStep};')();
test('accelerate then decelerate continuously, land within half a pixel, no overshoot at 60/120Hz',()=>{
 for(const hz of [60,120])for(const distance of [8,32,100,400,1600,8000,80000]){
  const s=start(0,distance),speeds=[];let done=false,tail=0;
  for(let i=0;i<600&&!done;i++){const prev=s.position;done=step(s,distance,1000/hz);const delta=s.position-prev;a.ok(delta>=-1e-8&&s.position<=distance+1e-8);speeds.push(delta);if(done)tail=delta;}
  a.ok(done);a.equal(s.position,distance);a.equal(s.speed,0);
  const peak=Math.max(...speeds);a.ok(speeds[0]<peak);a.ok(tail<=.7);
  const last=speeds.slice(-6,-1);a.ok(last.every((v,i)=>i===0||v<=last[i-1]+1e-6));
 }
});
test('streaming target grows during braking, then settles; geometry shrink does not overshoot',()=>{
 const s=start(0,1000);let target=1000,done=false,grew=false,shrank=false;
 for(let i=0;i<500&&!done;i++){if(!grew&&s.position>920){target+=400;grew=true;}if(grew&&!shrank&&s.position>1280){target-=80;shrank=true;}const prev=s.position;done=step(s,target,16.67);a.ok(s.position<=target);a.ok(s.position>=Math.min(prev,target));if(done)a.ok(target-s.position<=.5);}
 a.ok(grew&&shrank&&done);a.equal(s.position,1320);
});
test('integration uses single path, no final forced pin, and retains user cancellation',()=>{
 const body=j.slice(j.indexOf(' function smoothLatest(){'),j.indexOf(" messages.addEventListener('scroll',syncLatestButton"));
 a.match(j,/latestButton=button\('',\(\)=>smoothLatest\(\)\)/);a.match(body,/latestLandingStep\(motion,bottom,dt\)/);a.match(body,/epoch!==latestEpoch\|\|id!==currentSessionId/);a.doesNotMatch(body,/scroll\(true\)|messages.scrollTop=messages.scrollHeight/);
 a.match(j,/cancelLatestMotion\(\);manualScroll=true/);a.match(j,/latestButton.hidden=closed\|\|atBottom\(\)/);a.match(j,/point:1\.721,depth:\.65/);a.match(c,/agent-latest-landing\{overflow-anchor:none;scroll-behavior:auto\}/);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});