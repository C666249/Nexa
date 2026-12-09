const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
const start=a.indexOf('function wakeEdgeCandidate'),end=a.indexOf('function installAppWake',start);
const {wakeEdgeCandidate:edge,wakePairIntent:pair,wakeTargetContains:hit}=new Function(a.slice(start,end)+';return {wakeEdgeCandidate,wakePairIntent,wakeTargetContains}')();
test('wake edge stays inside app and avoids outer system edge',()=>{
 assert.equal(edge(374,200,390,0,800),true);assert.equal(edge(389,200,390,0,800),false);
 assert.equal(edge(340,200,390,0,800),false);assert.equal(edge(374,35,390,0,800),false);
 assert.equal(hit(250,300,250,300,39),true);assert.equal(hit(300,300,250,300,39),false);
});
test('two finger down requires two consistent vertical travels',()=>{
 assert.equal(pair({dx:8,dy:75},{dx:12,dy:70}),true);
 assert.equal(pair({dx:55,dy:70},{dx:50,dy:70}),false);
 assert.equal(pair({dx:4,dy:85},{dx:2,dy:30}),false);
 assert.equal(pair({dx:4,dy:110},{dx:2,dy:65}),false);
 assert.equal(pair({dx:0,dy:-80},{dx:0,dy:-80}),false);
});
test('transient wake UI and cleanup, no persistent touch interception',()=>{
 assert.match(c,/\.nexa-agent-wake\{[^}]*pointer-events:none;visibility:hidden/);
 assert.match(c,/nexaWakeBreathe/);assert.match(a,/setTimeout\(armEdge,260\)/);
 assert.match(a,/edge\.expired/);assert.match(a,/clearInterval\(pulse\)/);
 assert.match(a,/window\.addEventListener\('touchcancel',cancel/);assert.match(a,/if\(allowed\(\)\)openAiChat\(\)/);
 assert.doesNotThrow(()=>new Function(a));
 for(const p of ['nexa-agent.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
