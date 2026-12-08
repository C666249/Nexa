const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('ui/nexa-motion.js','utf8');
function fixture(){
 const queue=new Map(),style=new Map();let serial=0,clock=100,reduce=false,indicator=null;
 const c={document:{createElement(){return {isConnected:true,style:{setProperty(k,v){style.set(k,v)}},setAttribute(){}}}},
  reduced:()=>reduce,clamp:(n,min,max)=>Math.max(min,Math.min(max,n)),
  requestAnimationFrame(fn){queue.set(++serial,fn);return serial},
  cancelAnimationFrame(id){queue.delete(id)}};
 vm.createContext(c);
 vm.runInContext(src.slice(src.indexOf(' function navIndicator('),src.indexOf(' function routeAxis(')),c);
 const nav={querySelector:()=>indicator,prepend(el){indicator=el},getBoundingClientRect:()=>({left:0,top:0})};
 return {select(x){c.navIndicator(nav,{getBoundingClientRect:()=>({left:x,top:8,width:64,height:52})})},
  x:()=>parseFloat(style.get('--nexa-nav-x')),velocity:()=>indicator.__nexaNavV,pending:()=>queue.size,
  reduce(){reduce=true},step(){clock+=16;const jobs=[...queue.values()];queue.clear();jobs.forEach(fn=>fn(clock))},
  settle(){for(let i=0;i<300&&queue.size;i++)this.step();assert.equal(queue.size,0)}};
}
test('persistent navigation indicator has actual intermediate positions and exact landing',()=>{
 const f=fixture();f.select(8);assert.equal(f.x(),8);assert.equal(f.pending(),0);
 f.select(264);assert.equal(f.x(),8);f.step();assert.ok(f.x()>8&&f.x()<264);f.settle();assert.equal(f.x(),264);
});
test('rapid reversal preserves current position and velocity rather than restarting',()=>{
 const f=fixture();f.select(8);f.select(264);for(let i=0;i<8;i++)f.step();
 const x=f.x(),v=f.velocity();assert.ok(v>0);f.select(72);
 assert.equal(f.x(),x);assert.equal(f.velocity(),v);assert.equal(f.pending(),1);f.settle();assert.equal(f.x(),72);
});
test('reduced motion cancels in-flight RAF and commits exact target',()=>{
 const f=fixture();f.select(8);f.select(264);f.step();f.reduce();f.select(136);
 assert.equal(f.x(),136);assert.equal(f.pending(),0);
});
test('Android asset is identical',()=>{
 assert.equal(src,fs.readFileSync('android/app/src/main/assets/nexa-motion.js','utf8'));
});
