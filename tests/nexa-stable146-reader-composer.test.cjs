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