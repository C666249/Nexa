const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const b=require('../ui/nexa-backup.js');
test('validation failure releases native staging without modifying storage, enabling another import',()=>{
 const values=new Map([['safe','original']]);let cancelled=0;
 const context={NexaBackup:b,AndroidBridge:{pendingNexaBackup:()=>JSON.stringify({before:{safe:'original'},web:{todo_glass_data:'[{"id":0}]'}}),cancelNexaBackup:()=>{cancelled++;return 'ok';}},localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}};
 context.window=context;vm.runInNewContext(fs.readFileSync(require.resolve('../ui/nexa-restore.js'),'utf8'),context);
 a.equal(cancelled,1);a.deepEqual([...values],[['safe','original']]);a.match(context.nexaRestoreMessage,/恢复未完成/);
});

test('quota error releases native staging only when the original web state is intact',()=>{
 const script=fs.readFileSync(require.resolve('../ui/nexa-restore.js'),'utf8');
 for(const interrupted of [false,true]){
  const values=new Map([['a',interrupted?'new':'old']]);let cancelled=0;
  const localStorage={getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k),setItem:(k,v)=>{
   if(k==='b')throw Object.assign(Error('storage quota'),{name:'QuotaExceededError'});values.set(k,v);
  }};
  const context={NexaBackup:b,localStorage,AndroidBridge:{pendingNexaBackup:()=>JSON.stringify({before:{a:'old'},web:{a:'new',b:'large'}}),cancelNexaBackup:()=>{cancelled++;return 'ok';}}};
  context.window=context;vm.runInNewContext(script,context);
  a.equal(values.get('a'),interrupted?'new':'old');
  a.equal(cancelled,interrupted?0:1);
  a.match(context.nexaRestoreMessage,/网页数据超过当前存储容量/);
 }
});
