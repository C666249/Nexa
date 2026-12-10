const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('history disclosure includes three real inline icons with original callbacks',()=>{
 assert.doesNotThrow(()=>new Function(a));
 const from=a.indexOf('  const menuInk='),to=a.indexOf('  const remove=',from);
 const ink=a.match(/const historyPinInk='([^']+)'/)[1];
 const action=new Function('button','document','historyPinInk',a.slice(from,to)+';return action')((label,fn)=>({label,fn,dataset:{},style:{},classList:{add(){}},append(n){this.child=n;}}),{createElement:()=>({})},ink);
 for(const [kind,label] of [['pin','置顶'],['rename','重命名'],['delete','删除']]){
  let n=0;const b=action(kind,label,()=>n++,kind==='delete');
  assert.equal(b.child.textContent,label);assert.equal(b.dataset.action,kind);assert.match(b.innerHTML,/<svg[^>]+>.*<path d=/);b.fn();assert.equal(n,1);
 }
 assert.match(a,/action\('pin',s.pinned/);assert.match(a,/action\('rename','重命名',\(\)=>beginHistoryRename\(s,host\)\)/);assert.match(a,/action\('delete','删除',remove,true\)/);
});
test('specific transparent skin wins over generic button rule, keeps motion and separator',()=>{
 assert.match(c,/button\.nexa-history-menu-action:focus-visible\{[^}]*background:transparent!important;box-shadow:none!important;outline:0!important/);
 assert.match(c,/nexa-history-manage-body\{[^}]*border-bottom:1px solid #e2e4e6/);
 assert.match(c,/button\.nexa-history-menu-action svg\{[^}]*stroke-width:1.8/);
 assert.match(a,/opening\?rows:rows.slice\(\).reverse\(\)/);
 assert.equal(a,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));assert.equal(c,fs.readFileSync('android/app/src/main/assets/nexa.css','utf8'));
});