const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const src=fs.readFileSync('ui/nexa-motion.js','utf8');
test('single-item receiving material reaches opacity one before source starts fading, before arrival',()=>{
 const p=m.todoMergeMaterialFrames(.9);
 a.equal(p.shell[0].opacity,0);a.equal(p.source[0].opacity,1);
 a.equal(p.shell[2].opacity,1);a.equal(p.shell[2].offset,p.source[1].offset);
 a.equal(p.source[2].opacity,0);a.equal(p.content[2].opacity,1);
 a.ok(p.content[2].offset<.9);
 const flight=m.todoMergeLandingFrames({left:0,top:0,width:300,height:60},{left:20,top:100,width:260,height:42});
 a.ok(flight.frames.every(x=>x.opacity===1));
});
test('whole-list source stays opaque to contact then softly sinks and fades, without spreading or per-frame layout',()=>{
 const p=m.todoLiquidMergeFrames({left:0,top:0,width:300,height:60},{left:20,top:100,width:280,height:64});
 a.equal(p.frames[1].offset,p.contact);a.equal(p.frames[1].opacity,1);
 a.ok(p.frames.some(frame=>frame.opacity<1&&frame.opacity>0));
 a.equal(p.frames.at(-2).opacity,0);a.equal(p.frames.at(-1).opacity,0);
 let previous=[1,1,1];
 for(const frame of p.frames){
  const match=frame.transform.match(/scale\(([^,]+),([^\)]+)\)/);
  const current=[Number(match[1]),Number(match[2]),frame.opacity];
  a.ok(current.every((value,i)=>value<=previous[i]&&value>=0));
  previous=current;
 }
 a.ok(p.frames.every(f=>!('width' in f)&&!('height' in f)&&!('filter' in f)));
 a.equal(p.growStart,p.contact);a.ok(p.growEnd>p.contact);
 a.ok(p.duration>=720&&p.duration<=900);
});
test('new real rows float upward in order, with bounded total stagger for long lists',()=>{
 for(const n of [1,2,8,200]){
  const a0=m.todoLiquidCascade(n,0,740),last=m.todoLiquidCascade(n,n-1,740);
  a.ok((last[1].offset-a0[1].offset)*740<=180.001);
  a.equal(a0[0].opacity,0);a.equal(last[2].opacity,1);
  a.equal(last[2].transform,'translate3d(0,0,0)');
  a.ok(last[2].offset>last[1].offset&&last[2].offset<1);
 }
});
test('liquid path does not clone child rows; single-item path keeps exact shared-element ownership',()=>{
 const liquid=src.slice(src.indexOf('}else if(liquid){'),src.indexOf('// The target grows while a single opaque carrier'));
 a.doesNotMatch(liquid,/cloneNode/);
 a.match(liquid,/todoLiquidCascade/);a.match(liquid,/play\(proxy,liquidFlight\.frames/);
 a.match(src,/sourceChecklist=s\.row\.classList\.contains\('has-checklist'\)/);
 a.doesNotMatch(liquid,/nexa-liquid-merge-wash|radial-gradient|createElement/);
 a.doesNotMatch(fs.readFileSync('ui/nexa.css','utf8'),/nexa-liquid-merge-wash/);
 a.match(src,/play\(receivingShell,material\.shell/);
 a.match(src,/play\(proxy,mergeFlight\.frames,duration,'linear'\)/);
 for(const p of ['nexa-motion.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
