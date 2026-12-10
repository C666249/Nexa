const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),api=require('../ui/fmv-orbit-motion.js'),renderer=require('../ui/fmv-orbit-canvas.js');
test('larger dots and clearer same-color trails stay inside the fixed icon surface',()=>{
 const j=fs.readFileSync('ui/nexa-agent.js','utf8');
 const geom=new Function('FMVOrbit',j.slice(j.indexOf('function latestJumpGeometry('),j.indexOf('let jumpIconFrame'))+';return latestJumpGeometry')(api);
 const style=new Function('return '+j.match(/FMVOrbitCanvas\.paint\(ctx,latestJumpGeometry\(jumpPhase,jumpMorph\),(\{[^\n]+\})\);/)[1])();
 a.equal(style.trailWidth,.68);a.equal(style.trailColor,'inherit');a.deepEqual(style.dotColor,['#7a7bff','#ffc768','#74e2d1']);
 for(let k=0;k<120;k++){const t=k/120,before=api.frame(t,0,{point:1,trailLength:.018,trailSamples:11,trailOpacity:.25}),after=geom(t,0);a.equal(after.dots.length,3);
 for(const p of after.dots){const b=before.dots.find(q=>q.i===p.i);a.ok(Math.abs(p.r/b.r-2.185)<1e-10);a.equal(p.x,b.x);a.equal(p.y,b.y);a.equal(p.trail.length,14);a.equal(p.trailOpacity,.42);a.ok(p.x-p.r>0&&p.x+p.r<24&&p.y-p.r>0&&p.y+p.r<24);}}
 const done=geom(.2,1);a.equal(done.arrow,1);a.ok(done.dots.every(p=>p.opacity===0&&p.trailOpacity===0));
 const lines=[],ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},arc(){},fill(){},stroke(){lines.push([this.strokeStyle,this.globalAlpha,this.lineWidth])}};
 renderer.paint(ctx,geom(.2,0),style);a.ok(lines.every(p=>style.dotColor.includes(p[0])&&p[2]===.68));a.equal(Math.max(...lines.map(p=>p[1])),.42);
 a.match(j,/latestButton.hidden=closed\|\|atBottom\(\)\|\|!userAway/);a.equal(j,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));
});