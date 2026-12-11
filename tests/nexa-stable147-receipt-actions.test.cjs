const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('compact rail renders only valid links, keeps real navigation and works on restored receipts',()=>{
 const source=j.slice(j.indexOf(' let lastWriteReceipt=null;'),j.indexOf(' function writeFailure('));
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={add:()=>{}};}append(...xs){this.children.push(...xs);}replaceChildren(){this.children=[];}setAttribute(k,v){this.attrs[k]=v;}get childElementCount(){return this.children.length;}}
 const calls=[];
 const receipt=new Function('document','button','traceSvg','tracePath','openRecord','openVersions','scroll','addRecords',source+';return compactReceipt')({createElement:t=>new Node(t)},(t,fn)=>Object.assign(new Node('button'),{fn}),cls=>Object.assign(new Node('svg'),{className:cls}),(svg,d)=>svg.append(d),r=>calls.push(['detail',r.id]),(...x)=>calls.push(x),()=>{},()=>{});
 const panel=new Node('section'),row={kind:'todo',id:42,title:'测试',detail:'未完成'};
 const render=(rows,versionId)=>{receipt(panel,{rows,versionId,message:'完成'},true);return panel.children.find(n=>n.className==='nexa-agent-receipt-actions');};
 let rail=render([row],'v1');a.equal(rail.children.length,2);a.equal(rail.children[0].attrs['aria-label'],'查看详情');a.equal(rail.children[0].dataset.nexaTodo,'42');a.equal(rail.children[1].attrs['aria-label'],'查看变更与撤销');
 const e={stopPropagation(){}};rail.children[0].fn(e);rail.children[1].fn(e);a.deepEqual(calls,[['detail',42],[null,'v1','','chat']]);
 rail=render([{...row,deleted:true}],'v1');a.equal(rail.children.length,1);a.equal(rail.children[0].dataset.receiptAction,'history');
 rail=render([row],null);a.equal(rail.children.length,1);a.equal(rail.children[0].dataset.receiptAction,'detail');
 a.equal(render([{...row,deleted:true}],null),undefined);
 a.match(c,/nexa-agent-receipt-actions\{[^}]*flex-wrap:nowrap/);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});