const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8');
test('history uses full row and three SVG dots, not a text ellipsis',()=>{
 assert.doesNotThrow(()=>new Function(a));
 const m=a.match(/more\.innerHTML='(<svg[^']+)'/);assert.ok(m);assert.equal((m[1].match(/<circle /g)||[]).length,3);
 assert.match(a,/line.append\(b,more\)/);
 assert.match(c,/\.nexa-history-line\[data-current=true\]\{background:#eaf2ff/);
 assert.match(c,/\.nexa-history-line \.nexa-history-more\{position:static;display:grid;place-items:center/);
});
test('measured cascade is interruptible with reverse ordering and inline native edit',()=>{
 assert.match(a,/const height=menu.getBoundingClientRect\(\).height/);
 assert.match(a,/previous.height\?\.cancel\(\)/);
 assert.match(a,/opening\?rows:rows.slice\(\).reverse\(\)/);
 assert.match(a,/opening\?58:0/);
 assert.match(a,/b.hidden=true;b.after\(edit\)/);
 assert.match(a,/edit.focus\(\{preventScroll:true\}\)/);
 assert.match(a,/new ResizeObserver\(scheduleHistoryCaret\).observe\(historyList\)/);
 assert.match(a,/row.bottom>bottom\?row.bottom-bottom/);
 assert.match(a,/finishHistoryRename\(e.key==='Enter'\)/);
 assert.match(c,/\.nexa-history-inline-title:focus\{[^}]*border:0!important[^}]*outline:none!important/);
 assert.equal(a,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));assert.equal(c,fs.readFileSync('android/app/src/main/assets/nexa.css','utf8'));
});