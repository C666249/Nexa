const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const m=require('../ui/nexa-motion.js');
const src=fs.readFileSync('ui/nexa-motion.js','utf8');
test('multiple imported children land as one full measured region',()=>{
 const fallback={left:0,top:0,width:100,height:50};
 a.deepEqual(m.todoMergeBounds([{left:20,top:100,width:260,height:42},{left:20,top:142,width:260,height:46}],fallback),{left:20,top:100,width:260,height:88});
 a.equal(m.todoMergeBounds([],fallback),fallback);
});
test('merge carrier reaches exact bounds while fully opaque and remains stationary before handoff',()=>{
 const from={left:12,top:400,width:300,height:64},to={left:24,top:110,width:276,height:42};
 const p=m.todoMergeLandingFrames(from,to);
 a.equal(p.frames[0].transform,'translate3d(0,0,0) scale('+(300/276)+','+(64/42)+')');
 a.equal(p.width,276);a.equal(p.height,42);
 a.equal(p.frames[1].transform,'translate3d(12px,-290px,0) scale(1,1)');
 a.ok(p.frames.every(f=>!('width' in f)&&!('height' in f)&&!('borderRadius' in f)));
 a.ok(p.frames.every(f=>f.opacity===1));
 a.equal(p.frames[2].transform,p.frames[1].transform);
 a.ok(Math.abs((1-p.arrival)*p.duration-64)<.01);
 a.match(p.frames[0].easing,/cubic-bezier/);
});
test('actual child nodes remain hidden until one cleanup handoff; reorder remains independently animated',()=>{
 a.match(src,/el\.classList\.add\('nexa-drop-hidden'\);hidden\.push\(el\)/);
 a.match(src,/hidden\.forEach\(el=>el\.classList\.remove\('nexa-drop-hidden'\)\)/);
 a.match(src,/play\(proxy,mergeFlight\.frames,duration,'linear'\)/);
 a.doesNotMatch(src,/endScale=clamp\(aim\.width/);
 a.match(src,/if\(!merge\)\{/);
 a.equal(src,fs.readFileSync('android/app/src/main/assets/nexa-motion.js','utf8'));
});
