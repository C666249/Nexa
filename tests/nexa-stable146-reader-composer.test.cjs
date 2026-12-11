const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('width-only observer ignores height animation and focus is not a composer measurement',()=>{
 const source=j.slice(j.indexOf(' let lastComposerText='),j.indexOf(" input.addEventListener('transitionend'"));
 let cb,frames=[],reads=0,ime=false,scrolls=0;
 const input={value:'a',get clientWidth(){reads++;return 220},style:{},classList:{toggle(){}}},sizer={style:{},get scrollHeight(){return 36}},composer={classList:{toggle(){}}};
 const sync=new Function('input','inputSizer','composer','requestAnimationFrame','follow','manualScroll','scroll','modal','ResizeObserver',source+';return syncComposerSize')(input,sizer,composer,fn=>{frames.push(fn);return 1},true,false,()=>scrolls++,{classList:{contains:()=>ime}},class{constructor(fn){cb=fn}observe(){}});
 const notice=(width,height)=>cb([{borderBoxSize:[{inlineSize:width,blockSize:height}],contentRect:{width:width-8,height}}]);
 notice(220,38);frames.shift()();a.equal(reads,1);
 for(let i=0;i<20;i++)notice(220,38+i);sync();a.equal(frames.length,0);a.equal(reads,1);
 ime=true;input.value='b';sync();a.equal(frames.length,0);ime=false;sync(true);frames.shift()();a.equal(reads,2);a.equal(scrolls,1);
 a.doesNotMatch(j,/input\.addEventListener\('focus',syncComposer\)/);a.doesNotMatch(c,/content-visibility:auto;contain-intrinsic-size:auto 96px/);
});
test('internal reader push/pull keeps outgoing copy inert and uses reversible directions',()=>{
 a.match(j,/openMemoryDoc\(file,'workspace',1\)/);a.match(j,/openMemoryHome\(-1\)/);
 a.match(j,/openMemoryDoc\(memoryPage.slice\(9\),memoryOrigin,-1\)/);
 a.match(j,/outgoing.inert=true;outgoing.setAttribute\('aria-hidden','true'\)/);
 a.match(j,/direction>0\?'translateX\(100%\)':'translateX\(-24%\)'/);a.match(j,/direction>0\?'translateX\(-24%\)':'translateX\(100%\)'/);
 a.match(j,/duration:340,easing:'cubic-bezier\(\.18,\.78,\.24,1\)'/);
 a.match(j,/openVersions\(null,saved.versionId,'','chat'\)/);
 a.match(j,/if\(memoryPage==='versions'\)\{const origin=memoryOrigin;closeReader\(\);if\(origin!=='chat'\)openDrawer\(\)/);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
test('reader flights cancel safely and clean up the old snapshot',()=>{
 const source=j.slice(j.indexOf(' let readerFlight=null;'),j.indexOf(' function openReader('));
 const animations=[],outgoing=[],inserted=[];
 const node=()=>({style:{},classList:{add(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:()=>null,animate(frames,options){const a={frames,options,cancelled:false,cancel(){this.cancelled=true}};animations.push(a);return a},remove(){this.removed=true}});
 const reader=node();reader.cloneNode=()=>{const n=node();outgoing.push(n);return n;};
 const body={querySelectorAll:()=>[],scrollTop:12,scrollLeft:0};
 const f=new Function('reader','readerBody','sheet','readerOpen','reduceMotion',source+';return {startReaderFlight,cancelReaderFlight}')(reader,body,{insertBefore(n){inserted.push(n)}},true,()=>false);
 f.startReaderFlight(1);a.equal(inserted.length,1);a.equal(outgoing[0].inert,true);a.equal(animations[0].frames[1].transform,'translateX(-24%)');a.equal(animations[1].frames[0].transform,'translateX(100%)');
 f.startReaderFlight(-1);a.equal(outgoing[0].removed,true);a.equal(animations[0].cancelled,true);a.equal(animations[2].frames[1].transform,'translateX(100%)');a.equal(animations[3].frames[0].transform,'translateX(-24%)');
 animations[3].onfinish();a.equal(outgoing[1].removed,true);a.equal(animations[3].cancelled,true);
});
test('native keyboard owns focus geometry and redundant entry pins are skipped',()=>{
 const h=fs.readFileSync('ui/todo.html','utf8'),focus=h.slice(h.indexOf("document.getElementById('aiChatInput').addEventListener('focus'"),h.indexOf('// ===== AI Config ====='));
 a.match(focus,/if\(!aiNativeImeKnown\)syncAiImeLayout\(\)/);
 a.match(j,/manualScroll\|\|modal.classList.contains\('agent-ime-tracking'\)\)return;follow=true;if\(messages.scrollHeight-messages.clientHeight-messages.scrollTop<=\.5\)return/);
 a.equal(h,fs.readFileSync('android/app/src/main/assets/todo.html','utf8'));
});