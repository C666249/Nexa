const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('persistent pin owns every frame including final state; no proxy or visibility swap',()=>{
 const source=a.slice(a.indexOf(' function changeHistoryPin('),a.indexOf(' function historyActions('));
 assert.doesNotThrow(()=>new Function(a));
 assert.match(source,/svg=targetSvg;body=svg.firstElementChild/);
 assert.doesNotMatch(source,/ghost|nexa-history-pin-flight|marker.style.opacity='0';marker.style.width/);
 assert.match(source,/function settleHistoryPin\(\)/);
 assert.match(source,/translate3d\(0px,0px,0\) rotate\(0deg\) scale\(1\)/);
 assert.match(source,/if\(t===1\)settleHistoryPin\(\)/);
 assert.match(source,/if\(pinning&&svg\)settleHistoryPin\(\)/);
 assert.match(source,/x1="0" y1="16" x2="0" y2="0"/);
 assert.match(c,/nexa-history-pin-marker svg\{position:absolute;left:8px;top:calc\(50% - 8px\);transform:translate3d\(0px,0px,0\) rotate\(0deg\) scale\(1\)/);
 assert.match(c,/transition:none!important;animation:none!important/);
 assert.equal(a,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));assert.equal(c,fs.readFileSync('android/app/src/main/assets/nexa.css','utf8'));
});