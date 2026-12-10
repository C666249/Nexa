const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),Core=require('../ui/nexa-agent-core.js'),Client=require('../ui/nexa-agent-client.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),css=fs.readFileSync('ui/nexa.css','utf8');
test('validated wrapped readonly tool is dispatched rather than leaked; reminder wrapper is validated, destructive writes still require protocol repair',()=>{
 const cmd={tool:'todo_stats',args:{group:'status'}},wrap=v=>JSON.stringify({reply:JSON.stringify(v)});
 a.deepEqual(Core.parseReply(wrap(cmd)),cmd);
 a.throws(()=>Core.parseReply(wrap({tool:'todo_stats',args:{group:'bad'}})));
 a.throws(()=>Core.parseReply(wrap({tool:'delete_todo',args:{id:1}})));a.deepEqual(Core.parseReply(wrap({tool:'set_reminder',args:{id:'123',time:'今天中午十二点'}})),{tool:'set_reminder',args:{id:123,time:'今天中午十二点'}});
 a.throws(()=>Core.parseReply(wrap({...cmd,extra:true})));
 a.equal(Client.replyPrefix(wrap(cmd)),'');a.equal(Client.replyPrefix(wrap(cmd).slice(0,-5)),'');
 a.equal(Client.displayReply(wrap(cmd).slice(0,-1),{partial:true}),null);
 a.equal(Client.replyPrefix(JSON.stringify({reply:'正常文字'})),'正常文字');
});
test('plus touch recognizer toggles once, rejects drift and cancellation, never changes focus',()=>{
 const from=j.indexOf('let plusTouch=null'),to=j.indexOf("modal.addEventListener('pointerdown'",from),code=j.slice(from,to);
 const handlers={},plus={disabled:false,contains:t=>t===plus,addEventListener:(n,f)=>handlers[n]=f},clock={now:()=>100},document={elementFromPoint:()=>plus};
 let count=0,focus=0;
 new Function('plus','document','performance','closed','attachmentOpen','toggleAttachment',code)(plus,document,clock,false,false,()=>count++);
 const t=(x=10,y=10)=>({identifier:1,clientX:x,clientY:y}),e=(touches,changedTouches)=>({touches,changedTouches,preventDefault(){},stopPropagation(){}});
 handlers.touchstart(e([t()],[t()]));handlers.touchend(e([],[t()]));a.equal(count,1);
 plus.onclick({detail:1,preventDefault(){},stopPropagation(){}});a.equal(count,1);
 handlers.touchstart(e([t()],[t()]));handlers.touchmove(e([t(40)],[t(40)]));handlers.touchend(e([],[t(40)]));a.equal(count,1);
 handlers.touchstart(e([t()],[t()]));handlers.touchcancel(e([],[]));handlers.touchend(e([],[t()]));a.equal(count,1);
 plus.onclick({detail:0,preventDefault(){},stopPropagation(){}});a.equal(count,2);
 a.doesNotMatch(code,/\.(focus|blur)\(/);
});
test('closing retains mounted sheet until reverse motion has ended; rapid reopen cancels retirement',()=>{
 a.match(j,/modal\.classList\.add\('agent-closing'\)/);a.match(j,/clearTimeout\(hideTimer\);modal\.classList\.remove\('agent-closing'\)/);a.match(j,/hideTimer=setTimeout\(finish,560\)/);
 a.match(css,/agent-closing:not\(\.agent-open\) \.ai-chat-modal__content\{[^}]*clip-path 480ms[^}]*opacity 130ms linear 350ms/);
 a.match(j,/dotColor:'#47596c',dotStyle:'solid'.*arrowColor:'#47596c'/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa-agent-client.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
