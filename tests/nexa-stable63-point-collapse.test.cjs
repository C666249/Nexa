const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const s=fs.readFileSync('ui/nexa-motion.js','utf8');
function pose(f){const p=f.transform.match(/translate3d\(([^,]+)px,([^,]+)px,0\) scale\(([^,]+),([^\)]+)\)/);return p.slice(1).map(Number);}
test('full checklist remains intact until contact and converges monotonically to a point on the moving receiver',()=>{
 const from={left:18,top:180,width:300,height:64},to={left:24,top:300,width:290,height:64};
 for(const shift of [{x:0,y:0},{x:12,y:-120}]){
  const p=m.todoLiquidMergeFrames(from,to,shift);
  a.deepEqual(pose(p.frames[0]),[0,0,1,1]);
  a.equal(p.frames[1].opacity,1);
  a.equal(pose(p.frames[1])[2],1);
  a.ok(Math.abs(from.left+pose(p.frames[1])[0]+from.width/2-(to.left+to.width/2+shift.x))<1e-7);
  let prev=1,alpha=1;
  for(const frame of p.frames){const [,,sx,sy]=pose(frame);a.ok(sx<=prev+1e-9&&sx>=0);a.equal(sx,sy);a.ok(frame.opacity<=alpha+1e-9);prev=sx;alpha=frame.opacity;}
  const [x,y,sx,sy]=pose(p.frames.at(-1));a.equal(sx,0);a.equal(sy,0);a.equal(p.frames.at(-1).opacity,0);
  a.ok(Math.abs(from.left+x-(to.left+to.width/2))<1e-7);
  a.ok(Math.abs(from.top+y-(to.top+to.height*.8+Math.min(14,Math.max(7,from.height*.16))))<1e-7);
 }
});
test('growth and reflow share the same clock and visibility gate',()=>{
 const p=m.todoLiquidMergeFrames({left:0,top:0,width:300,height:64},{left:20,top:100,width:280,height:64});
 const target=m.todoLiquidLayoutFrames(p,0,-100,240,true),peer=m.todoLiquidLayoutFrames(p,0,-340);
 a.equal(target[1].offset,p.contact);a.equal(target[1].clipPath,'inset(0 0 240px 0 round 16px)');
 a.equal(peer[1].transform,'translate3d(0px,-340px,0)');
 a.equal(target.at(-1).clipPath,'inset(0 0 0px 0 round 16px)');a.equal(peer.at(-1).transform,'translate3d(0px,0px,0)');
 for(const need of [0,.2,.7,1]){const t=m.todoLiquidSpaceStart(p,need);a.ok(m.todoLiquidGrowth(p,t)+1e-7>=need);const row=m.todoLiquidCascade(4,1,p.duration,t);a.ok(row[1].offset+1e-9>=t);a.equal(row.at(-1).opacity,1);}
});
test('single item has independent continuous radius and opaque exact landing',()=>{
 const from={left:0,top:0,width:300,height:64},to={left:10,top:120,width:260,height:42};
 const flight=m.todoMergeLandingFrames(from,to),outline=m.todoMergeOutlineFrames(from,to,flight.arrival,14);
 a.equal(outline[0].borderRadius,(14*260/300)+'px / '+(14*42/64)+'px');a.equal(outline[1].offset,flight.arrival);a.equal(outline.at(-1).borderRadius,'0px');
 a.ok(flight.frames.every(x=>x.opacity===1));
 a.match(s,/proxy\.append\(originShell\)/);a.match(s,/play\(proxy,todoMergeOutlineFrames/);
});
test('no spread, no per-frame layout, no altered Android mirror',()=>{
 const liquid=s.slice(s.indexOf('}else if(liquid){'),s.indexOf('// The target grows while a single opaque carrier'));
 a.doesNotMatch(liquid,/cloneNode|radial-gradient|createElement|requestAnimationFrame/);
 for(const p of ['nexa-motion.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
