const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('ui/nexa-agent.js','utf8');
const css=fs.readFileSync('ui/nexa.css','utf8');
const path=source.slice(source.indexOf(' function changeHistoryPin('),source.indexOf(' function historyActions('));
const frame=path.slice(path.indexOf('  function move(t){'),path.indexOf('  function settleHistoryPin()'));
const easing=source.split('\n').find(line=>line.includes('function historyPinEase('));
function fixture(menuVisible=true){
 const log=[];
 const style=id=>new Proxy({}, {set(target,key,value){log.push([id,key,value]);target[key]=value;return true;}});
 const card=(id,top,dy)=>({row:{style:style(id)},now:{top,height:40},dy,pinOpacity:1});
 const moving=card('pinned',0,120),neighbor=card('neighbor',50,0),idle=card('idle',500,0);
 const scope={moving,moves:[moving,neighbor,idle],curtain:{style:style('curtain')},curtainOpacity:null,
  menu:{isConnected:menuVisible,getBoundingClientRect(){log.push(['menu','measure']);return {top:60,bottom:100,height:40};}}};
 vm.runInNewContext(easing+'\n'+frame+'\nthis.run=move;',scope);
 return {scope,log,moving,neighbor,idle};
}
test('pin reflow batches one layout read before frame writes; unaffected rows are untouched',()=>{
 const {scope,log,moving,neighbor,idle}=fixture();
 scope.run(.5);
 assert.deepEqual(log[0],['menu','measure']);
 assert.equal(log.filter(x=>x[1]==='measure').length,1);
 assert.equal(moving.row.style.transform,'translate3d(0,60px,0)');
 assert.equal(neighbor.row.style.transform,undefined);
 assert.ok(Number(neighbor.row.style.opacity)<1);
 assert.deepEqual(idle.row.style,{});
 log.length=0;scope.run(.5);
 assert.equal(log.filter(x=>x[1]==='opacity').length,0,'do not write opacity when value is unchanged');
 scope.run(1);
 assert.equal(neighbor.row.style.opacity,'');
 assert.equal(moving.row.style.transform,'translate3d(0,0px,0)');
});
test('no geometry read after the menu retires; only moving rows request extra animation layers',()=>{
 const {scope,log}=fixture(false);scope.run(0);scope.run(1);
 assert.equal(log.filter(x=>x[1]==='measure').length,0);
 assert.match(css,/\.history-pin-transition \.nexa-history-wrap\.pin-row-shift\{will-change:transform,opacity\}/);
 assert.doesNotMatch(css,/\.history-pin-transition \.nexa-history-wrap\{will-change/);
 assert.match(path,/for\(const m of moves\)if\(m\.dy!==0\)m\.row\.classList\.add\('pin-row-shift'\)/);
 assert.match(path,/classList\.remove\('pin-row-travel','pin-row-shift'\)/);
 assert.equal((path.match(/querySelectorAll\('stop'\)/g)||[]).length,1);
 assert.match(path,/if\(reduceMotion\(\)\|\|!host\.isConnected\)\{paintHistory/);
});
