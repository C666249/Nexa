const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),core=require('../ui/nexa-agent-core.js');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),w=fs.readFileSync('ui/nexa-agent-work.css','utf8');
test('creation fallback never authorizes writing and skips compound work, import and previous writes',()=>{
 const reply='好的，创建待办前请确认内容：\n待办：洗裤子\n分类：全部\n要直接创建吗？',req={text:'添加待办洗裤子',writes:new Set()};
 const parse=ctx=>core.parseReply(JSON.stringify({reply}),ctx);
 a.equal(parse(req).clarify.questions[0].options.length,2);a.match(parse(req).clarify.questions[0].label,/洗裤子/);
 for(const ctx of [undefined,{text:'如何添加待办？'},{...req,work:{}},{...req,importMode:true},{...req,writes:new Set(['x'])}])a.equal(parse(ctx).reply,reply);
 a.match(parse({...req,creationChoiceAnswered:true}).reply,/没有完成创建/);
 a.equal(core.parseReply(JSON.stringify({tool:'create_todo',args:{text:'洗裤子',category:'全部'}}),req).tool,'create_todo');
 a.match(j,/creation&&answers\[0\]\?\.selected\?\.\[0\]==='skip'/);
});
test('sparse semantic IDs include real Work tools, ordinary model phases have no semantic art',()=>{
 const f=new Function(j.slice(j.indexOf(' const traceIconPaths='),j.indexOf(' function paintTraceRow('))+';return traceIconKey')();
 for(const [toolId,key] of Object.entries({search_notes:'search',read_note:'read',memory:'memory',notes:'search',compose:null,tasks:'create',alarms:'reminder',verify:'verify',create_todo:'create',set_reminder:'reminder',memory_search:'memory'}))a.equal(f({toolId,label:'检查'}),key);
 for(const stageId of ['send','response','stream','reasoning'])a.equal(f({stageId,label:'分析'}),null);
 a.equal(f({kind:'phase',label:'等待你的选择'}),null);a.equal(f({kind:'phase',label:'普通说明'}),null);a.equal(f({toolId:'__proto__',label:'未知工作'}),null);
 a.match(j,/finish=beginTool\(s.label,tool\)/);a.match(j,/beginTool\(NexaWork.labels\[name\],name\)/);
 a.match(j,/toolId:traceKnown\(traceToolIcons,x.toolId\)/);
});
test('same glyph slot, observed state and bounded reveal, aligned to first line in trace and plan',()=>{
 a.match(j,/if\(existing\)\{updateTraceRow\(row,item,existing\);return;\}/);
 a.match(j,/for\(let i=0;i<12;i\+\+\)/);a.match(j,/owner.traceRevealAt=next\+42/);a.match(j,/Math.min\(now\+180/);
 a.match(c,/height:1\.55em;flex:0 0 16px;display:grid;place-items:center/);
 a.match(c,/line-height:20\.15px;padding:0;margin:0/);
 a.match(c,/nexaTraceSpinnerOut 140ms ease-out both/);a.match(j,/slot.dataset.exiting='false'/);a.match(c,/data-transition=true\]>.nexa-trace-success path/);a.match(c,/animation:nexaTraceCheck 480ms/);a.match(c,/animation-delay:110ms/);
 a.match(w,/nx-step\{align-items:flex-start;line-height:1\.55/);a.match(w,/height:1\.55em;width:17px/);
 a.match(j,/setTraceStateIcon\(slot,\(\{done:'success',running:'running'/);
 a.match(j,/if\(i<n|const phase=i<n\?'done'/);
});
test('choice dock separate and quiet callout keeps warning, assets mirrored',()=>{
 a.match(j,/p.insertBefore\(content,controls\)/);a.match(j,/content.before\(\.\.\.content.childNodes\);content.remove\(\)/);
 a.match(c,/choice-scroll\{[^}]*overflow:auto/);a.doesNotMatch(c,/choice-dock \.nexa-agent-confirm-actions\{position:sticky/);
 a.match(c,/nexa-rich-callout:not\(\[data-kind=warning\]\):not\(\[data-kind=caution\]\)\{border-left:2px solid #8979b9;background:transparent/);
 for(const f of ['nexa-agent.js','nexa-agent-core.js','nexa.css','nexa-agent-work.css'])a.equal(fs.readFileSync('ui/'+f,'utf8'),fs.readFileSync('android/app/src/main/assets/'+f,'utf8'));
});
test('spinner retirement does not reset ongoing ink animation, idle and reduced motion remain safe',()=>{
 const f=new Function(j.slice(j.indexOf(' function setTraceStateIcon('),j.indexOf(' const traceRowParts='))+';return setTraceStateIcon')();
 const listeners={},slot={dataset:{},children:[{}],addEventListener:(n,h)=>listeners[n]=h,removeEventListener:n=>delete listeners[n]};
 f(slot,'running',true);f(slot,'success',true);a.equal(slot.dataset.exiting,'true');a.equal(slot.dataset.transition,'true');
 listeners.animationend({target:slot.children[0],animationName:'nexaTraceSpinnerOut'});a.equal(slot.dataset.exiting,'false');a.equal(slot.dataset.transition,'true');
 f(slot,'running',false);f(slot,'success',false);a.equal(slot.dataset.transition,'false');a.equal(slot.dataset.exiting,'false');
});