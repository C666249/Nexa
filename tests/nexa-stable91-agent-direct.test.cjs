const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {canAutoExecute}=require('../ui/nexa-agent-core.js');
test('direct write only for explicit low-risk authorization',()=>{
 const p={name:'create_todo',args:{text:'集队'}};
 assert.equal(canAutoExecute(p,'帮我创建待办'),true);
 assert.equal(canAutoExecute(p,'是的','需要我把这些创建为待办吗？'),true);
 assert.equal(canAutoExecute(p,'总结一下图片'),false);
 assert.equal(canAutoExecute(p,'不要创建待办'),false);
 assert.equal(canAutoExecute(p,'是的','图片的内容如下'),false);
 assert.equal(canAutoExecute({name:'merge_todos'},'合并待办'),false);
 assert.equal(canAutoExecute({name:'set_todo_status',args:{ids:[1,2]}},'标记完成'),false);
 assert.equal(canAutoExecute({name:'set_todo_status',args:{ids:[1]},summary:'清单子项将同步全部勾选'},'标记完成'),false);
 assert.equal(canAutoExecute({name:'set_reminder'},'提前十分钟提醒我'),true);
});
test('shared guarded execution and durable compact receipts',()=>{
 const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
 assert.doesNotThrow(()=>new Function(a));
 const legacy=a.slice(a.indexOf(' async function loop('),a.indexOf(' function switchProvider('));
 assert.doesNotMatch(legacy,/executeWrite\(|canAutoExecute\(/);
 assert.match(legacy,/confirmPlan\(plan,cfg,token,remaining\)/);
 assert.match(a,/const r=runtime.execute\(plan\)/);
 assert.match(a,/type:'receipt',data:receipt/);
 assert.match(a,/compactReceipt\(p,row.data,true\)/);
 assert.match(c,/nexaReceiptDraw/);
 assert.match(c,/nexa-agent-choice-option\{min-height:36px/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa-agent-host.js','nexa.css'])assert.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
