const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),wcss=fs.readFileSync('ui/nexa-agent-work.css','utf8');
const source=j.slice(j.indexOf(' function normalizeChoiceArchive('),j.indexOf(' function restoreChoiceArchive('));
const {merge,complete,normalize}=new Function(source+';return {merge:mergeWorkConsentRows,complete:completeConsentWork,normalize:normalizeChoiceArchive}')();
const work=()=>({type:'work',data:{id:'work-a',native:true,fusion:true,approved:true,phase:'done',steps:[{label:'设置提醒 20:03'}],done:[{ok:true}],expected:1,receipts:[{}],text:'推迟提醒一小时'}});
const choice=(workId)=>({type:'choice',data:{kind:'confirm',title:'确认工具操作',state:'confirmed',summary:'原始请求：推迟提醒一小时\n设置提醒 20:03\n原提醒 19:03',...(workId?{workId}:{})}});
test('old adjacent, exact native consent folds into its own completed Work and remains readable',()=>{
 const a1=work(),b1=choice(),rows=[a1,b1,{type:'receipt',data:{versionId:'v1'}}];
 const out=merge(rows);a.equal(out.length,2);a.equal(out[0].data.consentArchive.state,'confirmed');a.equal(out[0].data.consentArchive.workId,'work-a');a.match(out[0].data.consentArchive.summary,/原提醒 19:03/);
 a.equal(a1.data.consentArchive,undefined);a.equal(out[1],rows[2]);a.deepEqual(merge(out),out);
});
test('exact explicit id survives migration; incomplete, cancelled, unrelated or ambiguous histories stay visible',()=>{
 a.equal(merge([work(),choice('work-a')]).length,1);
 a.equal(merge([work(),choice('other')]).length,2);
 for(const patch of [{phase:'failed'},{approved:false},{inflight:'write'},{receipts:[]},{done:[]},{native:false}]){
  const x=work();Object.assign(x.data,patch);a.equal(merge([x,choice('work-a')]).length,2);a.equal(complete(x.data),false);
 }
 for(const state of ['pending','cancelled','interrupted']){const b=choice('work-a');b.data.state=state;a.equal(merge([work(),b]).length,2);}
 const unrelated=choice();unrelated.data.summary='原始请求：其他任务\n设置提醒 20:03';a.equal(merge([work(),unrelated]).length,2);
 a.equal(merge([work(),{type:'message',role:'user',text:'另一个请求'},choice()]).length,3);
});
test('legacy text confirmation with known operation is restored inside Work, never runnable',()=>{
 const out=merge([work(),{type:'text',text:'确认工具操作\n原始请求：推迟提醒一小时\n设置提醒 20:03\n已确认'}]);
 a.equal(out.length,1);a.equal(out[0].data.consentArchive.kind,'confirm');
 a.equal(normalize({kind:'confirm',state:'confirmed',workId:'work-a'}).workId,'work-a');
});
test('live consent waits for completion, transfers archive before removing panel; original controls remain',()=>{
 const m=j.slice(j.indexOf(' function mountWork('),j.indexOf(' function pauseWork('));
 a.match(m,/consentPanel&&completeConsentWork\(w\)/);a.match(m,/w\.consentArchive=archived;\s*consentPanel\.remove\(\)/);
 a.match(m,/el\('details','nx-plan-consent'\)/);a.match(m,/el\('summary','nx-plan-consent-summary','已确认执行'\)/);a.match(m,/archive\.summary/);
 const b=j.slice(j.indexOf(' function workConsent('),j.indexOf(' async function workRequest('));
 a.match(b,/button\('取消',cancel\),button\('确认执行'/);a.match(b,/turn\.work\.attachConsent/);
 a.match(j,/restoreRows\(rows\)\{for\(const row of mergeWorkConsentRows\(rows\)\)/);
});
test('functional cards and dock share an explicit width and horizontal rail without touching message bubbles',()=>{
 a.match(c,/--nexa-card-width:min\(89%,560px\)/);
 a.match(c,/\.ai-chat__messages>:is\(\.nexa-agent-tool-panel,\.nexa-agent-receipt,\.nexa-agent-file,\.nx-plan,\.fmv-agent-output\)\{[\s\S]*?width:var\(--nexa-card-width\);max-width:var\(--nexa-card-width\)/);
 a.match(c,/\.nexa-agent-choice-dock>\.is-docked-choice\{[\s\S]*?width:var\(--nexa-card-width\);max-width:var\(--nexa-card-width\)/);
 a.match(wcss,/nx-plan-consent-summary/);
 for(const p of ['nexa-agent.js','nexa.css','nexa-agent-work.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
