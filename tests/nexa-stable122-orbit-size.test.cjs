const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),api=require('../ui/fmv-orbit-motion.js');
test('3.8 CSS px nominal diameter, unchanged depth and paths',()=>{
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),geom=new Function('FMVOrbit',j.slice(j.indexOf('function latestJumpGeometry('),j.indexOf('let jumpIconFrame'))+';return latestJumpGeometry')(api);
for(let k=0;k<960;k++){const t=k/960,old=api.frame(t,0,{point:2.185,trailLength:.034,trailSamples:14,trailOpacity:.42}),g=geom(t,0);a.equal(g.dots.length,3);
for(const p of g.dots){const q=old.dots.find(v=>v.i===p.i);a.ok(Math.abs(2*p.r/(1+.65*(p.depth-.5)*.88)-3.8)<.0001);a.ok(Math.abs(p.r/q.r-1.721/2.185)<1e-10);a.deepEqual({...p,r:q.r},q);a.ok(p.x-p.r>=0&&p.x+p.r<=24&&p.y-p.r>=0&&p.y+p.r<=24);}}
a.equal(geom(.2,1).arrow,1);a.equal(j,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));
});