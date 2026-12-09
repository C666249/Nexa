const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),C=require('../ui/nexa-agent-core.js');
test('structured forms are bounded, single/multi choice, strict and not executable',()=>{
 const q={id:'q',label:'选择',multiple:true,options:[{id:'a',label:'甲'},{id:'b',label:'乙'}]};
 a.equal(C.parseReply(JSON.stringify({clarify:{title:'确认',questions:[q]}})).clarify.questions[0].multiple,true);
 a.throws(()=>C.validateClarify({title:'确认',questions:[{...q,options:[q.options[0],q.options[0]]}]}));
 a.throws(()=>C.validateClarify({title:'确认',questions:[{...q,execute:'code'}]}));
 a.deepEqual(C.validate('open_target',{query:'学习'}),{query:'学习',kind:'all'});
 const R=C.createRuntime({resolveOpen:()=>({rows:[{kind:'note',id:7}],exact:true}),resolveRecord:(kind,id)=>({kind,id})});
 a.throws(()=>R.resolveRecord('note',7));R.resolveOpen({query:'学习'});a.equal(R.resolveRecord('note',7).id,7);
 a.throws(()=>R.prepare('open_target',{query:'学习'}));
});
test('native compose and safe fallback wired, provider tap hold and confirmed choice',()=>{
 const j=fs.readFileSync('ui/nexa-agent.js','utf8'),r=fs.readFileSync('ui/nexa-agent-rich.js','utf8'),k=fs.readFileSync('android/app/src/main/java/com/nexa/app/AgentRichOverlay.kt','utf8');
 a.match(j,/choiceForm\(form/);a.match(j,/providerTap/);a.match(j,/onClose\(\(\)=>window\.NexaShell\.openAgentRecord/);
 a.match(r,/AndroidBridge\.renderAgentRich/);a.match(r,/tags\.has/);a.match(k,/ComposeView/);a.match(k,/StrikethroughExtension/);a.match(k,/LinkAnnotation\.Url/);
 for(const p of ['nexa-agent-core.js','nexa-agent-host.js','nexa-agent.js','nexa-agent-rich.js','todo.html','nexa.css','nexa-shell.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
