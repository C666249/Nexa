const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('landing owns visibility even if streamed height grows or userAway is still true',()=>{
 const f=new Function(j.slice(j.indexOf(' function latestShouldShow('),j.indexOf(' function setLatestVisibility('))+';return latestShouldShow')();
 const base={away:true,atEnd:false,landing:false,blocked:false};
 a.equal(f(base),true);a.equal(f({...base,landing:true}),false);a.equal(f({...base,atEnd:true}),false);a.equal(f({...base,away:false}),false);a.equal(f({...base,blocked:true}),false);
 a.match(j,/latestMotion=requestAnimationFrame\(step\);syncLatestButton\(\)/);a.doesNotMatch(j,/latestButton\.hidden=/);
});
test('visibility is idempotent, exit keeps canvas alive, quick reverse cancels retirement',()=>{
 let id=0;const timers=new Map(),events=[];const button={dataset:{},tabIndex:-1,classList:{toggle(){}},setAttribute(k,v){this[k]=v;},blur(){}};
 const src=j.slice(j.indexOf(' function setLatestVisibility('),j.indexOf(' function syncLatestButton('));
 const f=new Function('latestButton','syncLatestGlyph','cancelLatestGlyph','reduceMotion','setTimeout','clearTimeout','document','let latestVisible=false,latestGlyphLive=false,latestFadeTimer=0,busy=false;'+src+';return {setLatestVisibility,state:()=>({latestVisible,latestGlyphLive,latestFadeTimer})};')(button,v=>events.push(['paint',v]),()=>events.push(['cancel']),()=>false,fn=>{timers.set(++id,fn);return id;},i=>timers.delete(i),{});
 f.setLatestVisibility(true);a.deepEqual(events,[['paint',true]]);a.equal(button.dataset.visible,'true');a.equal(button.tabIndex,0);
 f.setLatestVisibility(false);a.equal(button.tabIndex,-1);a.equal(f.state().latestGlyphLive,true);a.equal(timers.size,1);f.setLatestVisibility(false);a.equal(timers.size,1);
 f.setLatestVisibility(true);a.equal(timers.size,0);a.deepEqual(events.at(-1),['paint',false]);a.equal(f.state().latestGlyphLive,true);
 f.setLatestVisibility(false);[...timers.values()][0]();a.equal(f.state().latestGlyphLive,false);a.deepEqual(events.at(-1),['cancel']);
});
test('visible fade both ways, no face animation, preserve geometry and landing',()=>{
 a.match(c,/opacity 340ms cubic-bezier\(\.76,0,\.82,\.22\)/);a.match(c,/opacity 340ms cubic-bezier\(\.18,\.78,\.24,1\)/);a.match(c,/visibility 0s linear 340ms/);
 a.match(c,/nexa-agent-latest-face\{animation:none!important\}/);a.match(j,/point:1\.721,depth:\.65/);a.match(j,/remaining\*\(-Math\.expm1\(-dt\/65\)\)/);
 a.match(j,/if\(!latestVisible\)\{if\(!jumpIconFrame/);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});