const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const c=fs.readFileSync('ui/nexa.css','utf8'),a=fs.readFileSync('ui/nexa-agent.js','utf8');
test('history closes with one motion owner and full-bleed shade',()=>{
 const rule=c.match(/\.nexa-agent-history\{[^}]+\}/g).at(-1);
 assert.match(rule,/clip-path:none/);assert.match(rule,/translate3d\(calc\(-100% - 24px\),0,0\)/);
 assert.doesNotMatch(rule,/transition:clip-path/);
 assert.match(c,/\.nexa-agent-history-shade\{[^}]*width:100%;height:100%;margin:0;padding:0;border:0;border-radius:0/);
 assert.match(c,/\.nexa-agent-history-layer\.is-open \.nexa-agent-history\{transform:translate3d\(0,0,0\)\}/);
 assert.match(a,/drawerLayer\.classList\.add\('is-open','is-present'\)/);
 assert.match(a,/if\(!drawerOpen\)drawerLayer\.classList\.remove\('is-present'\)/);
 assert.doesNotThrow(()=>new Function(a));
 for(const p of ['nexa-agent.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
