const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('two persistent centered SVG chevrons use FMV state timing, no native-open selector',()=>{
 a.match(j,/disclosureChevron\('nexa-trace-chevron'\)/);a.match(j,/disclosureChevron\('nexa-memory-audit-chevron'\)/);
 a.match(j,/path.setAttribute\('d','M4 6 L8 10 L12 6'\)/);a.match(c,/transform-box:view-box;transform-origin:50% 50%/);
 a.match(c,/aria-expanded=true\]>\.nexa-fmv-disclosure-chevron\{transform:rotate\(180deg\)/);
 a.match(c,/transition:transform 420ms cubic-bezier\(\.22,1\.35,\.36,1\),color 200ms ease/);
 a.doesNotMatch(c,/\.nexa-agent-trace\[open\] \.nexa-trace-chevron/);a.match(j,/setDisclosureTarget\(summary,d.open,false\)/);
 a.match(j,/wasOpen=d.open;setDisclosureTarget\(d.querySelector\('summary'\),opening\)/);
 a.match(j,/setDisclosureTarget\(summary,false,false\);d.open=false/);
});
test('same state controls measured shell, rapid reversal starts at sampled height, motion is cancellable',()=>{
 a.match(j,/const height=shell.hidden\?0:shell.getBoundingClientRect\(\).height/);
 a.match(j,/motion\?\.cancel\(\);expanded=!expanded;setDisclosureTarget\(more,expanded\)/);
 a.match(j,/target=expanded\?shell.getBoundingClientRect\(\).height:0/);
 a.match(j,/shell.animate\(\[\{height:height\+'px'/);
 a.match(j,/if\(motion!==a\)return;shell.hidden=!expanded/);
 a.match(c,/nexa-memory-audit-shell\{[^}]*padding:0;margin:0/);a.match(c,/nexa-memory-audit-shell\[hidden\]\{display:none\}/);
});
test('initial state does not animate, interaction updates target before content, reduced motion bypasses transition',()=>{
 const source=j.slice(j.indexOf(' function setDisclosureTarget('),j.indexOf(' function makeTraceHeader('));let reads=0,reduced=false;const state={dataset:{},attrs:{},querySelector:()=>({}),setAttribute(k,v){this.attrs[k]=v;}};
 const set=new Function('reduceMotion','getComputedStyle',source+';return setDisclosureTarget;')(()=>reduced,()=>{reads++;return {transform:'matrix(1,0,0,1,0,0)'};});
 set(state,true,false);a.equal(reads,0);a.equal(state.dataset.disclosureMotion,undefined);a.equal(state.attrs['aria-expanded'],'true');
 set(state,false);a.equal(reads,1);a.equal(state.dataset.disclosureMotion,'true');a.equal(state.attrs['aria-expanded'],'false');
 set(state,true);a.equal(reads,2);a.equal(state.attrs['aria-expanded'],'true');
 reduced=true;set(state,false);a.equal(state.dataset.disclosureMotion,undefined);a.equal(state.attrs['aria-expanded'],'false');a.equal(reads,2);
 for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});