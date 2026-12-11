const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
const source=h.slice(h.indexOf('function aiReminderChineseNumber('),h.indexOf('// ===== Regex Command Parser'));
const parser=new Function(source+';return {parseReminderTimeSpec,buildReminderRegexAction}')();
test('ambiguous time options contain explicit future dates and preserve original operation',()=>{
 const base=+new Date(2026,11,11,12,42),p=parser.parseReminderTimeSpec('5点半',base);
 a.equal(p.status,'ambiguous');a.equal(p.choices.length,2);
 a.equal(p.choices[0].time,'2026年12月12日05:30');a.equal(p.choices[1].time,'2026年12月11日17:30');
 for(const x of p.choices)a.equal(parser.parseReminderTimeSpec(x.time,base).status,'ok');
 const explicit=parser.parseReminderTimeSpec('今天5点半',base);a.equal(explicit.choices.length,1);a.equal(explicit.choices[0].id,'pm');
 const tomorrow=parser.parseReminderTimeSpec('明天5点半',base);a.equal(tomorrow.choices.length,2);
 const action=parser.buildReminderRegexAction('5点半',{action:'setReminder',keyword:'打印准考证'});
 a.equal(action.action,'reminderClarification');a.equal(action.intent.keyword,'打印准考证');a.equal(action.intent.reminderTime,'5点半');
});
test('choice continues same pending action with actual selected time, cancellation never writes',async()=>{
 const code=j.slice(j.indexOf(' function chooseReminderTime('),j.indexOf(' function explicitReminderIntent('));
 let handlers,events=[],work={phase:'running'};
 const raw='5点半',base=+new Date(2026,11,11,12,42),parse=(s)=>parser.parseReminderTimeSpec(s,base);
 const choose=new Function('parseReminderTimeSpec','generation','closed','setBusy','choiceForm','recordResult',code+';return chooseReminderTime')(parse,1,false,()=>{},(form,yes,no)=>handlers={form,yes,no},(...args)=>events.push(args));
 const promise=choose(raw,1,work,()=>{});a.equal(work.phase,'waiting');a.equal(handlers.form.questions[0].options.length,2);
 handlers.yes([{selected:['pm']}]);a.equal(await promise,'2026年12月11日17:30');a.equal(work.phase,'running');a.equal(events.length,1);
 const cancel=choose(raw,1);handlers.no();let rejected=false;try{await cancel}catch(e){rejected=e.cancelled===true;}a.ok(rejected);a.equal(events.length,1);
 a.match(j,/args=\{\.\.\.args,time:await chooseReminderTime\(args.time,token,w,paint\)\}/);a.match(j,/runLocalReminder\(\{\.\.\.intent.intent,reminderTime:time\},token\)/);
});
test('composer uses five-line bounded height, continuous transition and internal scrolling',()=>{
 a.match(h,/<textarea rows="1" class="ai-chat__input" id="aiChatInput"/);
 a.match(j,/cap=124,target=Math.max\(38,Math.min\(cap,natural\)\)/);a.match(j,/inputSizer.textContent=value\+/);
 a.match(c,/line-height:22px/);a.match(c,/max-height:124px;overflow-y:hidden/);a.match(c,/transition:height 220ms cubic-bezier/);a.match(c,/is-overflowing\{overflow-y:auto/);
 a.doesNotMatch(c,/content-visibility:auto;contain-intrinsic-size:auto 96px/);
 for(const p of ['nexa-agent.js','nexa.css','todo.html','nexa-agent-core.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
test('live composer measurement retargets continuously and caps five lines, then shrinks',()=>{
 const code=j.slice(j.indexOf(' let lastComposerText='),j.indexOf(" if(typeof ResizeObserver==='function')new ResizeObserver(entries=>"));
 const queued=[],styles={},classes=new Set(),overflow=new Set(),input={value:'a',clientWidth:220,style:styles,classList:{toggle(k,v){if(v)overflow.add(k);else overflow.delete(k);}}};
 const composer={classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k);}}};
 const sizer={style:{},textContent:'',get scrollHeight(){return this.textContent.split('\n').length*22+14;}};
 const sync=new Function('input','inputSizer','composer','requestAnimationFrame','follow','manualScroll','scroll','modal',code+';return syncComposerSize')(input,sizer,composer,fn=>{queued.push(fn);return queued.length},true,false,()=>{},{classList:{contains:()=>false}});
 const run=value=>{input.value=value;sync();queued.shift()();};
 run('a');a.equal(styles.height,'38px');a.equal(classes.has('is-multiline'),false);
 run('a\nb\nc');a.equal(styles.height,'80px');a.equal(classes.has('is-multiline'),true);
 run('a\nb\nc\nd\ne');a.equal(styles.height,'124px');a.equal(overflow.has('is-overflowing'),false);
 run('a\nb\nc\nd\ne\nf');a.equal(styles.height,'124px');a.equal(overflow.has('is-overflowing'),true);
 run('');a.equal(styles.height,'38px');a.equal(overflow.has('is-overflowing'),false);
});