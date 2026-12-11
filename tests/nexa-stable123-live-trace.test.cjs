const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
function fixture(){
 function node(tag='div'){return {tag,namespaceURI:'svg',children:[],dataset:{},open:false,isConnected:true,append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},setAttribute(k,v){this[k]=v},style:{setProperty(){}},querySelector(k){return this.children.find(x=>x.tag===k)},get lastElementChild(){return this.children.at(-1)},addEventListener(){},removeEventListener(){}}}
 const turn={items:[],modelRound:1},messages={insertBefore(){},append(){}},traceMeta=new WeakMap();let clock=0;
 const env={turn,messages,traceMeta,statusNode:null,document:{createElement:node,createElementNS:(ns,t)=>node(t)},performance:{now:()=>++clock},reduceMotion:()=>false,scroll(){},paintStatusSteps(){},follow:true,manualScroll:false,closed:false};
 const keys=Object.keys(env),section=j.slice(j.indexOf(' const traceMotion=new WeakMap()'),j.indexOf(' function readLabel('));
 return {...env,...new Function(...keys,section+';return {trace,beginTool,requestTrace,finishRequestStage,restoreTrace};')(...Object.values(env))};
}
test('live observed phases open automatically, dedupe chunks and count only actual tools',()=>{
 const h=fixture();h.requestTrace('send','Agnes');a.equal(h.turn.trace.open,true);a.equal(h.turn.items[0].state,'running');
 h.requestTrace('response');h.requestTrace('reasoning');h.requestTrace('reasoning');h.requestTrace('stream');h.requestTrace('stream');h.requestTrace('validate');h.finishRequestStage('success');
 a.equal(h.turn.items.length,5);a.ok(h.turn.items.every(i=>i.state==='success'));a.equal(h.turn.trace.dataset.toolCount,'0');
 const finish=h.beginTool('检索笔记');a.equal(h.turn.items.at(-1).state,'running');finish('success','11 项匹配 · 本批返回 11 项');finish('failure');a.equal(h.turn.items.at(-1).state,'success');a.match(h.turn.items.at(-1).label,/11 项匹配/);a.equal(h.turn.trace.dataset.finishedCount,'1');
 h.turn.modelRound=2;h.requestTrace('send','Agnes');h.requestTrace('retry','Agnes');a.equal(h.turn.items.at(-2).state,'unknown');h.finishRequestStage('cancelled');a.equal(h.turn.items.at(-1).state,'cancelled');
});
test('live semantic SVG persists; spinner hands off to a growing check; history restores collapsed; real events wired',()=>{
 const h=fixture();const finish=h.beginTool('读取笔记','read_note');const row=h.turn.trace.lastElementChild.children[0],semantic=row.children[0],slot=row.children[2];a.equal(semantic.className,'nexa-trace-semantic');a.equal(slot.children[0].children[0].children.length,12);a.equal(slot.dataset.state,'running');finish('success');a.equal(row.children[2],slot);a.equal(slot.dataset.state,'success');a.equal(slot.dataset.transition,'true');a.equal(slot.children[1].children[0].pathLength,'1');
 a.match(c,/nexaTraceSpinner \.95s steps\(12,end\) infinite/);a.match(c,/stroke-dashoffset:1;animation:nexaTraceCheck/);a.match(c,/@keyframes nexaTraceCheck\{0%\{stroke-dashoffset:1\}100%\{stroke-dashoffset:0\}\}/);
 a.match(j,/ordered=opening\?rows:rows.slice\(\).reverse\(\)/);a.doesNotMatch(j,/&&follow&&!manualScroll&&d.parentNode===messages/);a.match(j,/requestTrace\('stream'\)/);a.match(j,/requestTrace\('validate'\)/);a.match(j,/项匹配 · 本批返回/);a.match(j,/finishRequestStage\('cancelled'\)/);
 a.match(j,/point:1\.721,depth:\.65/);for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});