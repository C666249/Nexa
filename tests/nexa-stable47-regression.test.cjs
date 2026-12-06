const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const motion=require('../ui/nexa-motion.js');
test('collapsed magnifier shares toolbar center for different compact header heights',()=>{
 for(const [center,top] of [[52,78],[52,96],[48,70],[68,100]]){
  const y=motion.searchIconY(center,top,42,0);
  a.equal(top+y+21,center);
  a.equal(motion.searchIconY(center,top,42,1),1);
  const half=motion.searchIconY(center,top,42,.5);
  a.equal(half,(y+1)/2);
 }
});
test('Timeline and Mindspace modules load before shell',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../ui/todo.html'),'utf8');
 for(const name of ['nexa-mindspace.js','nexa-timeline.js']){
  const start=html.indexOf('<script src="'+name+'"></script>');
  a.ok(start>=0&&start<html.indexOf('<script src="nexa-shell.js"></script>'));
 }
});
