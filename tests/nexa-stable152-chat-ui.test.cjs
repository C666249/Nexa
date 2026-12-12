const {test}=require('node:test');
const assert=require('node:assert/strict');
const source=require('node:fs').readFileSync('ui/nexa-agent.js','utf8');
const client=require('../ui/nexa-agent-client.js');

// Exercise the actual trace renderers, timestamp/role sanitization and history
// selection. This fixture is deliberately not a layout or Android IME test.
function slice(a,b){return source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));}
function harness(env,code,exports){
 return new Function(...Object.keys(env),code+';return {'+exports+'}')( ...Object.values(env));
}
function element(tag='div'){
 const listeners=new Map();
 return {tag,dataset:{},children:[],style:{setProperty(){}},classList:{add(){},remove(){}},
  setAttribute(k,v){this[k]=v;},append(...children){this.children.push(...children);},
  replaceChildren(...children){this.children=children;},
  querySelector(selector){return this.children.find(c=>selector===c.tag||selector==='.'+c.className);},
  get lastElementChild(){return this.children.at(-1);},get firstElementChild(){return this.children[0];},
  get childElementCount(){return this.children.length;},
  get textContent(){return this._text||this.children.map(c=>c.textContent).join('');},
  set textContent(v){this._text=v;},matches(){return false;},
  addEventListener(name,fn){listeners.set(name,fn);},fire(name){listeners.get(name)?.({preventDefault(){}});},
  scrollIntoView(){this.located=true;},remove(){this.removed=true;},open:false};
}
const documentFixture={createElement:element,createElementNS:(_,tag)=>element(tag)};
function traces(){
 const messages=element(),traceMeta=new WeakMap(),env={
  messages,traceMeta,document:documentFixture,reduceMotion:()=>true,scroll(){throw Error('unexpected follow');},
  NexaAgentMemory:{secret:s=>s.includes('private-token')},resetLatestIntent(){},cancelLatestMotion(){},setTimeout(){},
  workLinkMeta:new WeakMap(),workMeta:new WeakMap(),memoryPanelMeta:new WeakMap(),receiptMeta:new WeakMap(),choiceHistoryMeta:new WeakMap(),
  latestEpoch:0,follow:false,manualScroll:false,userScrollUntil:0,userUpward:false,dockedChoice:null
 };
 const code=slice(' const traceMotion=new WeakMap()',' function readLabel(')+
  slice(' function snapshotRows()',' // Activity is advanced')+slice(' function locateHistory(',' // FMV-DISCLOSURE-CASCADE-001: actual drawer');
 return {messages,traceMeta,...harness(env,code,'restoreTrace,snapshotRows,locateHistory')};
}

test('archived tool traces stay collapsed and lightweight; first tap builds one safe, reusable body',()=>{
 const h=traces();
 for(let i=0;i<64;i++)h.restoreTrace([
  {kind:'phase',label:'等待响应',stageId:'send',state:'running',memoryText:'private-token'},
  {kind:'tool',label:'查找 '+i,toolId:'search_todos',state:'success',ms:30},
  {kind:'tool',label:'取消',state:'cancelled'},null,{kind:'bogus',label:'ignored'}
 ],1.25,'ended');
 assert.equal(h.messages.children.length,64);
 const d=h.messages.children.at(-1),body=d.lastElementChild,header=d.firstElementChild;
 assert.equal(d.open,false);assert.equal(d.dataset.toolCount,'2');
 assert.equal(h.messages.children.reduce((sum,x)=>sum+x.lastElementChild.childElementCount,0),0);
 const saved=h.snapshotRows();assert.equal(saved.length,64);
 assert.equal(saved[0].items[0].state,'unknown');assert.equal(saved[0].items[0].memoryText,undefined);
 assert.equal(saved[0].elapsed,1.25);assert.equal(saved[0].items.length,3);
 header.fire('click');const first=body.firstElementChild;
 assert.equal(d.open,true);assert.equal(body.childElementCount,3);assert.equal(first.dataset.state,'unknown');
 assert.equal(body.children[1].dataset.state,'success');assert.equal(body.children[2].dataset.state,'cancelled');
 header.fire('click');header.fire('click');assert.equal(body.firstElementChild,first);
 assert.equal(body.childElementCount,3);assert.deepEqual(h.snapshotRows(),saved);
});
test('search can locate a cold trace by label without rendering every hidden row',()=>{
 const h=traces();
 for(let i=0;i<20;i++)h.restoreTrace([{kind:'tool',label:'目标 '+i,state:'success'}],null,null);
 h.locateHistory('目标 １７');
 assert.equal(h.messages.children[17].located,true);
 assert.ok(h.messages.children.filter(d=>d.lastElementChild.childElementCount).length<=1);
});

test('stream coalesces prefix decoding, keeps protocol out of chat and cancels queued work',()=>{
 let seq=0,reads=0,clock=0;
 const tasks=new Map(),renders=[],messages=element();
 const request=(fn,delay=0)=>{tasks.set(++seq,{fn,due:clock+delay});return seq;},cancel=id=>tasks.delete(id);
 const flush=ms=>{clock+=ms;for(const [id,{fn,due}] of [...tasks])if(clock>=due){tasks.delete(id);fn(clock);}};
 const env={document:documentFixture,messages,closed:false,scroll(){},requestAnimationFrame:request,cancelAnimationFrame:cancel,
  setTimeout:request,clearTimeout:cancel,performance:{now:()=>clock},
  NexaAgentClient:{replyPrefix(raw){reads++;return client.replyPrefix(raw);}},
  window:{NexaAgentRich:{preview:(_,s)=>renders.push(s),render:(_,s)=>renders.push('final:'+s)}}};
 const api=harness(env,slice(' let preview=null,',' function panel('),'streamPreview,discardPreview,bubble');
 for(let i=1;i<=80;i++)api.streamPreview('{"reply":"第'+i+'行');
 assert.equal(tasks.size,1);flush(16);assert.equal(reads,1);assert.deepEqual(renders,['第80行']);
 api.streamPreview('{"tool":"search_notes","args":{"reply":"hidden"}}');flush(16);assert.equal(renders.length,1);
 const long='正文🙂'.repeat(1600);
 api.streamPreview(JSON.stringify({reply:long}));flush(200);flush(16);assert.equal(renders.at(-1),long);
 for(let n=1;n<=5;n++){api.streamPreview(JSON.stringify({reply:long+n}));flush(8);}
 assert.equal(renders.length,2);
 api.bubble('ai',long+'结束');assert.equal(tasks.size,0);flush(300);
 assert.equal(renders.at(-1),'final:'+long+'结束');assert.equal(messages.children.length,1);
 api.streamPreview('{"reply":"下一轮');api.discardPreview();flush(200);
 assert.equal(renders.length,3);
});
test('identical stream status updates do not replace text nodes on every chunk',()=>{
 let count=0;const label={set textContent(v){this.value=v;count++;}};
 const statusNode={querySelector:()=>label,dataset:{}};
 const {statusText}=harness({statusNode},slice(' function statusText(',' function paintStatusSteps('),'statusText');
 for(let i=0;i<100;i++)statusText('正在接收模型输出…');
 assert.equal(count,1);assert.equal(label.value,'正在回复');
 statusText('等待你的确认');assert.equal(count,2);assert.equal(label.value,'等待确认');
});
