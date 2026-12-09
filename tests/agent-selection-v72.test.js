// Stable 72 interaction regressions: run with node --test tests/agent-selection-v72.test.js
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('Agent source mirrors, focus and selection ownership',()=>{
 for(const p of ['nexa-agent.js','nexa-agent-rich.js','nexa.css','todo.html'])assert.equal(read('ui/'+p),read('android/app/src/main/assets/'+p));
 const a=read('ui/nexa-agent.js'),r=read('ui/nexa-agent-rich.js'),c=read('ui/nexa.css');
 assert.doesNotThrow(()=>new Function(a));assert.doesNotThrow(()=>new Function(r));
 assert.match(a,/sendBtn\.addEventListener\('pointerdown'/);assert.match(a,/keepIme\)input\.focus/);
 assert.match(a,/!bubble\.closest\('\.ai-chat__msg--user'\)/);assert.match(a,/closest\('\.ai-chat__msg--user \.ai-chat__bubble'\)/);
 assert.match(a,/follow&&!manualScroll/);assert.match(c,/\.ai-chat__messages>\*\{flex-shrink:0\}/);
 assert.match(r,/__nexaAgentNativeRichEnabled===true/);assert.match(r,/'TABLE','THEAD','TBODY'/);
 assert.match(c,/nth-child\(2\)\{animation-delay:70ms\}/);
});
test('Note expanded selection is never measured as caret',()=>{
 const h=read('ui/todo.html'),start=h.indexOf('function getNoteCaretRect(bodyEl)'),end=h.indexOf('var noteCaretGesture',start);
 assert.ok(start>=0&&end>start);
 let measured=0;const range={collapsed:false,commonAncestorContainer:{},getBoundingClientRect(){measured++;return {height:2000,width:20}}};
 const fn=new Function('window',h.slice(start,end)+';return getNoteCaretRect')({getSelection:()=>({rangeCount:1,getRangeAt:()=>range})});
 assert.equal(fn({contains:()=>true}),null);assert.equal(measured,0);range.collapsed=true;assert.equal(fn({contains:()=>true}).height,2000);assert.equal(measured,1);
 assert.match(h,/gesture\.moved\|\|performance\.now\(\)-gesture\.t>300/);
});
