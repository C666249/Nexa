const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
const source=j.slice(j.indexOf(' function normalizeChoiceArchive('),j.indexOf(' function choiceForm('));
const helper=new Function(source+';return {normalizeChoiceArchive,captureChoiceArchive,legacyChoiceArchive}')();
test('choice archive round-trips selected, canceled, pending, edits; strips executable properties',()=>{
 const form={title:'确认删除记忆',questions:[{id:'q',label:'选择原文',multiple:false,options:[{id:'a',label:'原文',detail:'确认后删除',onClick:'danger'},{id:'b',label:'另一个'}]}]};
 const m=new Map([['q',new Set(['a'])]]);
 const row=helper.captureChoiceArchive(form,m,'confirmed',false);a.equal(row.state,'confirmed');a.deepEqual(row.questions[0].selected,['a']);a.equal(row.questions[0].options[0].onClick,undefined);a.deepEqual(helper.normalizeChoiceArchive(JSON.parse(JSON.stringify(row))),row);
 form.questions[0].options[0].label='更新后的文字';m.get('q').clear();m.get('q').add('b');const cancel=helper.captureChoiceArchive(form,m,'cancelled',true);a.equal(cancel.state,'cancelled');a.equal(cancel.importMode,true);a.equal(cancel.questions[0].options[0].label,'更新后的文字');a.deepEqual(cancel.questions[0].selected,['b']);
 a.equal(helper.captureChoiceArchive(form,m,'pending',false).state,'pending');a.equal(helper.normalizeChoiceArchive({kind:'bogus'}),null);
 const old=helper.legacyChoiceArchive('确认删除记忆\n选择原文（单选）\nUSER.md · 原文\n确认后仅删除此条\n取消\n确认选择');a.equal(old.state,'unknown');a.equal(old.kind,'legacy');a.match(old.text,/USER.md/);a.equal(helper.legacyChoiceArchive('普通回复'),null);
 const confirm=helper.normalizeChoiceArchive({kind:'confirm',title:'确认工具操作',state:'cancelled',summary:'删除任务',records:[{id:7,kind:'todo',title:'任务',detail:'未完成',args:{id:7}}]});a.deepEqual(confirm.records,[{title:'任务',detail:'未完成',kind:'todo'}]);
});
test('restoration builds disabled choices, never binds old callbacks, pending becomes interrupted',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={add:()=>{}};}append(...nodes){this.children.push(...nodes);}setAttribute(k,v){this.attrs[k]=v;}}
 const nodes=[],meta=new WeakMap(),doc={createElement:tag=>new Node(tag)};
 const restore=new Function('panel','document','choiceHistoryMeta','drawChoiceInk','measureChoiceInk',source+';return restoreChoiceArchive')((t)=>{const p=new Node('section');p.title=t;nodes.push(p);return p;},doc,meta,()=>{},()=>({}));
 const archive={kind:'choice',title:'请选择',state:'pending',questions:[{id:'q',label:'多选',multiple:true,options:[{id:'a',label:'A'},{id:'b',label:'B'}],selected:['a']}]};
 const p=restore(archive);a.equal(meta.get(p).state,'interrupted');const buttons=p.children[0].children.filter(n=>n.tag==='button');a.equal(buttons.length,2);a.ok(buttons.every(b=>b.disabled&&!b.onclick));a.equal(buttons[0].attrs['aria-pressed'],'true');a.equal(buttons[1].attrs['aria-pressed'],'false');a.match(p.children.at(-1).textContent,/已中断/);
 archive.state='confirmed';archive.importMode=true;const imported=restore(archive);a.equal(imported.children[0].children.filter(n=>n.tag==='button').length,1);
 a.match(j,/dockedChoice&&!messages.contains\(dockedChoice\)/);a.match(j,/choiceHistoryMeta.get\(n\);if\(choice\)return \{type:'choice',data:choice\}/);a.match(j,/row.type==='choice'\)restoreChoiceArchive\(row.data\)/);a.match(j,/archiveState=state;archive\(\);pending=null/);a.match(j,/dockChoice\(p\);saveSession\(\)/);
});
test('exact reverse curve and single motion owner; stable canvas pixels',()=>{
 a.match(c,/opacity 340ms cubic-bezier\(\.76,0,\.82,\.22\),transform 340ms cubic-bezier\(\.76,0,\.82,\.22\)/);
 a.match(c,/opacity 340ms cubic-bezier\(\.18,\.78,\.24,1\),transform 340ms cubic-bezier\(\.18,\.78,\.24,1\)/);
 a.match(c,/nexa-agent-latest:active \.nexa-agent-latest-face\{transform:none!important/);a.doesNotMatch(c,/nexa-agent-latest:active \.nexa-agent-latest-face\{transform:scale/);
 a.match(j,/jumpCanvas.clientWidth\*dpr/);a.doesNotMatch(j,/jumpCanvas.getBoundingClientRect\(\)/);a.match(j,/latestFadeTimer=setTimeout\(retire,360\)/);a.match(j,/remaining\*\(-Math\.expm1\(-dt\/65\)\)/);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});