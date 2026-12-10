const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),O=require('../ui/nexa-agent-output.js'),C=require('../ui/nexa-agent-core.js');
test('four new bounded visual formats validate through the model envelope',()=>{
 const examples=[
 {type:'cards',title:'方案',items:[{title:'甲',detail:'解释'}]},
 {type:'steps',title:'步骤',items:[{title:'第一步',detail:'说明'}]},
 {type:'timeline',title:'进展',items:[{when:'2026',title:'事件',detail:'说明'}]},
 {type:'metrics',title:'指标',items:[{label:'数量',value:42,unit:'项',detail:'来源'}]}
 ];
 for(const b of examples){a.equal(C.parseReply(JSON.stringify({output:[b]})).output[0].type,b.type);a.throws(()=>O.validateBlock({...b,code:'alert(1)'}));a.throws(()=>O.validateBlock({...b,items:[]}));}
 a.notEqual(O.visualKey(examples[0]),O.visualKey({...examples[0],items:[{title:'乙',detail:'解释'}]}));
 a.throws(()=>O.validateBlock({...examples[3],items:[{label:'数量',value:Infinity}]}));
 a.match(O.protocol,/没有可视化收益时只给正文/);
});
test('grid has both axes, subtle fill, compact scrolling is retained',()=>{
 const c=fs.readFileSync('ui/nexa.css','utf8'),o=fs.readFileSync('ui/nexa-agent-output.css','utf8');
 for(const s of [c.slice(c.indexOf('/* Stable 109')),o.slice(o.indexOf('/* Stable 109'))]){a.match(s,/border-right:1px solid/);a.match(s,/border-bottom:1px solid/);a.match(s,/background:#eef2f7/);a.match(s,/nth-child\(even\)/);}
 a.match(o,/max-height:none;height:auto;overflow-x:auto;overflow-y:hidden;overscroll-behavior:contain auto/);
});
test('configuration has independent overlay, blur, back priority, save and close without chat reset',()=>{
 const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
 a.doesNotThrow(()=>new Function(j));a.match(j,/modal\.append\(cfgLayer\)/);a.match(j,/sheet\.inert=true/);a.match(j,/sheet\.inert=false/);
 a.match(j,/function back\(\)\{if\(configOpen\|\|!cfgLayer\.hidden\)\{closeConfig\(\);return;\}/);
 a.match(j,/setAiProvider\(name\);closeConfig\(\)/);a.match(j,/关闭模型配置/);a.doesNotMatch(j,/suggest\.after\(cfgPanel\)/);
 a.match(c,/backdrop-filter:blur\(12px\)/);a.match(c,/inset:0 0 var\(--ai-ime-space,0px\) 0/);
 for(const p of ['nexa-agent.js','nexa-agent-output.js','nexa-agent-output.css','nexa-agent-core.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
