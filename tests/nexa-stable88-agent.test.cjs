const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {boundedHistory,compactToolResult,historyFromRows,historicalKnownRows}=require('../ui/nexa-agent-core.js');
test('same-session context retains real successful tool record and selection across archive round-trip',()=>{
 const h=[{role:'user',content:'创建六点十五集队待办'},{role:'assistant',content:'{"tool":"create_todo","args":{"text":"集队"}}'},{role:'user',source:'tool',content:compactToolResult('create_todo',{ok:true,rows:[{kind:'todo',id:42,title:'集队'}]})},{role:'user',content:'提前十分钟提醒我'}];
 const restored=boundedHistory(JSON.parse(JSON.stringify(boundedHistory(h))));
 assert.equal(restored.at(-1).content,'提前十分钟提醒我');assert.deepEqual(historicalKnownRows(restored),[{kind:'todo',id:42,title:'集队'}]);
 assert.equal(historicalKnownRows([{role:'assistant',content:h[2].content},{role:'user',content:h[2].content}]).length,0);
 assert.equal(historicalKnownRows([{role:'user',source:'tool',content:compactToolResult('create_todo',{ok:false,rows:[{kind:'todo',id:99}]})}]).length,0);
});
test('legacy history migrates structured read results and attachment labels without executing anything',()=>{
 const h=historyFromRows([{type:'message',role:'user',text:'这张图',attachments:[{name:'a.jpg'}]},{type:'search',data:{name:'search_todos',result:{ok:true,rows:[{kind:'todo',id:7}]}}}]);
 assert.match(h[0].content,/a\.jpg/);assert.deepEqual(historicalKnownRows(h),[{kind:'todo',id:7}]);assert.equal(boundedHistory([]).length,0);
 assert.ok(boundedHistory(Array.from({length:120},(_,i)=>({role:'user',content:String(i).repeat(3000)}))).reduce((n,x)=>n+x.content.length,0)<=80000);
});
test('Agent source mirrors and durable evidence integration, CSS scoped',()=>{
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
 const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
 assert.doesNotThrow(()=>new Function(a));assert.match(a,/context:boundedHistory\(history\)/);assert.match(a,/historicalKnownRows\(history\)/);assert.match(a,/historyFromRows\(saved.rows\)/);assert.match(c,/max-width:79%/);assert.match(c,/Stable 88 — Agent editorial layout/);
});
