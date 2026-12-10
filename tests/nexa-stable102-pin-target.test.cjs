const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('pin is a separate button, activates only unpin and stops the row event',()=>{
 const from=a.indexOf(' const historyPinInk='),to=a.indexOf(' // Concurrent 620ms timeline',from);
 const sessions=[{id:'a',title:'会话',pinned:true}],host={};let calls=0,stopped=0;
 const document={createElement:tag=>({tag,setAttribute(k,v){this[k]=v;}})};
 const {makeHistoryPin,historyPinFillStops}=new Function('document','sessions','changeHistoryPin',a.slice(from,to)+';return {makeHistoryPin,historyPinFillStops}')(document,sessions,(s,h)=>{assert.equal(s.id,'a');assert.equal(h,host);calls++;});
 const p=makeHistoryPin(sessions[0],host);assert.equal(p.tag,'button');assert.equal(p.type,'button');assert.equal(p['aria-label'],'取消置顶 会话');assert.match(p.innerHTML,/M12 16V21/);
 p.onclick({preventDefault(){},stopPropagation(){stopped++;}});assert.equal(calls,1);assert.equal(stopped,1);
 sessions[0].pinned=false;p.onclick({preventDefault(){},stopPropagation(){stopped++;}});assert.equal(calls,1);
 assert.equal(makeHistoryPin().tag,'span');
 assert.deepEqual(historyPinFillStops(0),[0,0]);const end=historyPinFillStops(1);assert.ok(end.every(v=>Math.abs(v-1)<1e-8));const middle=historyPinFillStops(.5);assert.ok(middle[0]>0&&middle[1]<1&&middle[1]>middle[0]);
 for(let i=1;i<=100;i++)assert.ok(historyPinFillStops(i/100).every((v,j)=>v>=historyPinFillStops((i-1)/100)[j]));
 assert.match(a,/line.append\(b,more\);if\(s.pinned\)line.prepend\(makeHistoryPin\(s,item\)\)/);
 assert.match(c,/button.nexa-history-pin-marker\{[^}]*width:32px;height:42px/);assert.match(c,/nexa-history-pin-marker svg\{position:absolute;left:8px;top:calc\(50% - 8px\);transform:translate3d/);
 assert.match(a,/const size=sourceSize\+\(anchor.size-sourceSize\)\*t/);assert.equal(a,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));assert.equal(c,fs.readFileSync('android/app/src/main/assets/nexa.css','utf8'));
});