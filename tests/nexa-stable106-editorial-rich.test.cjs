const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),r=fs.readFileSync('ui/nexa-agent-rich.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),core=fs.readFileSync('ui/nexa-agent-core.js','utf8');
test('safe callout parser and bounded semantic rendering',()=>{
 const from=r.indexOf(' function parseCalloutPrefix'),to=r.indexOf(' function decorate',from);
 const parse=new Function(r.slice(from,to)+';return parseCalloutPrefix')();
 assert.equal(parse('[!WARNING]\n正文').type,'WARNING');
 assert.equal(parse('[!TIP] 自定义标题\n正文').title,'自定义标题');
 assert.equal(parse('[!SCRIPT]\n正文'),null);assert.equal(parse('普通引用'),null);
 assert.match(r,/Object.prototype.hasOwnProperty.call\(glyphs,kind\)/);assert.match(r,/createElementNS\(ns,'svg'\)/);
 assert.match(r,/\['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','IMG'\]/);assert.match(r,/decorate\(body,final\);box.replaceChildren\(body\)/);
 assert.match(c,/button.nexa-agent-record\{font-size:12.5px/);
 assert.match(core,/\[!WARNING\]/);
});
test('actual route/provider trace and local distinction; no key in trace',()=>{
 assert.match(a,/cfg.model\+' · '\+new URL\(url\).hostname/);assert.match(a,/本机统计 · 未调用模型/);
 assert.match(a,/testedHost\+' · '/);assert.match(a,/e.status===401&&cfg.name==='agnes'/);
 assert.doesNotThrow(()=>new Function(a));assert.doesNotThrow(()=>new Function(r));assert.doesNotThrow(()=>new Function(core));
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa-agent-rich.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});