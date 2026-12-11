const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('single header, all nine cells and actual elapsed clock',()=>{
a.match(j,/const s=makeTraceHeader\(\),body=document.createElement\('div'\)/);a.match(j,/d.append\(s,body\);messages.append\(d\)/);a.match(j,/statusNode=d.querySelector\('summary'\)/);
a.doesNotMatch(j,/summary'\).textContent='任务进度'/);a.match(j,/for\(let i=0;i<9;i\+\+\).*dot.style.setProperty\('--step',String\(i\)\)/);
a.match(c,/animation:nexaTraceGridWave 1\.4s linear infinite;animation-delay:calc\(var\(--step,0\)\*\.14s - 1\.4s\)/);a.match(c,/@keyframes nexaTraceGridWave\{0%,100%\{opacity:\.30\}35%\{opacity:1\}\}/);
a.match(j,/d.dataset.elapsed=String\(seconds\)/);a.match(j,/restoreTrace\(row.items,row.elapsed,row.outcome\)/);a.match(j,/known\?'已思考':'历史过程'/);a.match(j,/if\(waiting\)pauseTraceClock\(\);else resumeTraceClock\(\)/);
a.match(j,/ordered=opening\?rows:rows.slice\(\).reverse\(\)/);a.match(j,/previous\?\.cancel\(\);d.open=true/);a.match(j,/animateTrace\(d,false\)/);a.match(j,/animateTrace\(d,!\(traceMotion.get\(d\)\?\.target\?\?d.open\),true\)/);
a.match(j,/point:1\.721,depth:\.65/);for(const p of ['nexa-agent.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});