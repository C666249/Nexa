const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('compact Agent file action icons preserve original handlers and accessibility',()=>{
 const start=a.indexOf(' function fileIconButton('),end=a.indexOf(' function restoreFile(',start);
 const calls=[],make=(text,fn,primary)=>({text,fn,primary,classList:{add(){}},dataset:{},setAttribute(k,v){this[k]=v;}});
 const controls=new Function('button','openReader','fileAction',a.slice(start,end)+';return fileControls')(make,m=>calls.push(['preview',m]),(m,x)=>calls.push([x,m]));
 const row={children:[],classList:{add(){}},replaceChildren(...x){this.children=x},append(...x){this.children.push(...x)}};
 const meta={file:{id:'example'}};controls(row,meta);
 assert.deepEqual(row.children.map(x=>x.dataset.action),['preview','share','save']);
 assert.deepEqual(row.children.map(x=>x['aria-label']),['预览','分享','下载']);
 assert.ok(row.children.every(x=>x.text===''&&x.innerHTML.includes('<svg')));
 row.children.forEach(x=>x.fn());assert.deepEqual(calls.map(x=>x[0]),['preview','share','save']);
 assert.ok(row.children.every(x=>!x.primary));
 controls(row,{});assert.deepEqual(row.children.map(x=>x.dataset.action),['preview']);
 assert.match(a,/fileControls\(actions,meta\)/);
});
test('Agent-only blue accents, narrower cards, mirror identity and syntax',()=>{
 assert.doesNotThrow(()=>new Function(a));
 assert.match(c,/Stable 89 — Agent monochrome\/blue/);
 assert.match(c,/--agent-accent:#2563d9/);
 assert.match(c,/\.nexa-agent-file-actions\{grid-column:1\/-1;justify-content:flex-end/);
 assert.match(c,/\.nexa-agent-file-actions \.nexa-agent-file-action\{[^}]*background:transparent!important;[^}]*box-shadow:none!important/);
 assert.doesNotMatch(c,/\.nexa-agent-file-action\.primary\{/);
 assert.match(c,/\.ai-chat-modal\.nexa-agent \.ai-chat__send\{background:var\(--agent-accent\)/);
 assert.match(c,/\.ai-chat-modal\.nexa-agent \.nexa-agent-file\{width:83%;max-width:360px/);
 for(const p of ['nexa-agent.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});