const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('pin and row share time with exact endpoint and monotonic displacement',()=>{
 const from=a.indexOf(' const HISTORY_PIN_TOTAL='),to=a.indexOf(' function captureHistoryRows',from);
 const {historyPinEase,HISTORY_PIN_TOTAL}=new Function(a.slice(from,to)+';return {historyPinEase,HISTORY_PIN_TOTAL}')();
 assert.equal(HISTORY_PIN_TOTAL,620);
 for(const [oldY,newY,sourceY] of [[200,60,235],[20,60,55],[200,200,235]]){
  const ys=Array.from({length:101},(_,i)=>{const t=historyPinEase(i/100);const row=newY+(oldY-newY)*(1-t);return row+21+(sourceY-oldY-21)*(1-t);});
  assert.equal(ys[0],sourceY);assert.equal(ys[100],newY+21);
  assert.ok(ys.every((y,i)=>i===0||(ys[100]>=ys[0]?y>=ys[i-1]-1e-8:y<=ys[i-1]+1e-8)));
 }
 assert.match(a,/function paint\(p\)\{const t=historyPinEase\(p\);move\(t\);attach\(t\);\}/);
 assert.match(a,/const size=sourceSize\+\(anchor.size-sourceSize\)\*t/);
 assert.match(a,/curtain.append\(menu\)/);assert.match(a,/animateHistoryMenu\(menu,false\)/);
 assert.match(a,/curtain.remove\(\)/);assert.match(a,/historyList.inert=false/);
 assert.match(c,/nexa-history-curtain-flight\{[^}]*background:transparent/);
 assert.equal(a,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));assert.equal(c,fs.readFileSync('android/app/src/main/assets/nexa.css','utf8'));
});