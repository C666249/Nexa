const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),ui=read('ui/nexa-agent.js'),css=read('ui/nexa.css'),html=read('ui/todo.html'),motion=read('ui/nexa-motion.js');
test('Agent body overlay keeps the underlying navigation painted through reversible collapse',()=>{
 new vm.Script(ui);new vm.Script(motion);
 a.match(ui,/document\.body\.append\(modal\)/);
 a.match(css,/\.ai-chat-modal\.nexa-agent\{position:fixed!important;inset:0!important;z-index:70000!important/);
 a.match(css,/body\.nexa-agent-visible \.nexa-nav\{pointer-events:none!important\}/);
 a.doesNotMatch(css,/[^{}\n]*nexa-agent-visible[^{}\n]*\.nexa-nav[^{}]*\{[^}]*(?:visibility\s*:\s*hidden|display\s*:\s*none|opacity\s*:\s*0)/);
 a.match(css,/body\.note-editor-open \.nexa-nav\{display:none\}/);
 a.match(css,/#categoryBar\{display:none!important;visibility:hidden!important;pointer-events:none!important\}/);
 a.match(html,/\.ai-chat-modal__backdrop\s*\{\s*position:\s*absolute;\s*inset:\s*0;/);
 a.match(html,/\.ai-chat-modal\.active\s*\{\s*display:\s*block;\s*\}/);
 a.match(ui,/document\.body\.classList\.add\('nexa-agent-visible'\)/);
 a.match(ui,/if\(token!==lifecycle\|\|!closed\)return;modal\.classList\.remove\('active','agent-closing'\)/);
 a.match(ui,/hideTimer=setTimeout\(finish,560\)/);
 a.match(html,/window\.NexaAgent\.onClose\(\);return/);
 a.match(html,/window\.NexaAgent\.back\(\);return 'ai-chat'/);
});
test('single grip, geometric growth and reverse, native keyboard inset',()=>{
 a.match(motion,/sheet\.closest\('#aiChatModal\.nexa-agent'\)/);
 a.match(ui,/grab\.className='nexa-agent-grab'/);
 a.match(css,/\.ai-chat__header::before,.*\.ai-chat__header::after\{content:none!important\}/);
 a.match(css,/clip-path:inset\(100% 0 0 0 round 26px 26px 0 0\)/);
 a.match(css,/clip-path:inset\(0 0 0 0 round 26px 26px 0 0\)/);
 a.match(css,/bottom:var\(--ai-ime-space\)/);
 a.match(ui,/pointercancel',e=>endDrag\(e,true\)/);
});
test('custom model choice, long press with scroll cancellation, copy and edit/resend without rollback',()=>{
 a.doesNotMatch(ui,/createElement\('select'\)/);a.match(ui,/aria-pressed/);
 a.match(ui,/setTimeout\(\(\)=>\{if\(press===state\)/);
 a.match(ui,/Math\.hypot\(e\.clientX-press\.x,e\.clientY-press\.y\)>10/);
 a.match(ui,/contextmenu.*e\.preventDefault\(\)/);
 a.match(ui,/navigator\.clipboard\?\.writeText/);a.match(ui,/document\.execCommand\('copy'\)===true/);
 a.match(ui,/input\.value=original;syncComposer\(\);editBanner\.classList\.add/);
 a.match(ui,/clearEdit\(\);const keepIme=document\.activeElement===input;input\.value='';if\(keepIme\)input\.focus\(\{preventScroll:true\}\);const sent=bubble\('user',text\);[^\n]*?currentSessionSentAt=Date\.now\(\);history\.push/);
 a.match(ui,/runtime\.prepare\(v\.tool,v\.args\)/);a.match(ui,/runtime\.execute\(plan\)/);
});
test('reuse existing sheet grips and clean solid header seams',()=>{
 a.match(motion,/querySelector\('\.nexa-sheet-grab,\.todo-create-handle,\.note-file-import-handle,\.note-file-actions-handle'\)/);
 a.match(motion,/grab\.classList\.add\('nexa-sheet-grab'\)/);
 a.match(motion,/\['#noteImageActionsOverlay','#noteImageActionsCancel'\]/);
 a.match(css,/\.nexa-sheet-grab\.todo-create-handle,\.nexa-sheet-grab\.note-file-import-handle,\.nexa-sheet-grab\.note-file-actions-handle\{[^}]*background:transparent!important/);
 a.match(css,/\.daily-history__top,\.daily-history-sheet__head,\.daily-calendar__top\{background:#FFFDF8!important;border-bottom:0!important/);
 for(const name of ['nexa-agent.js','nexa.css','todo.html','nexa-motion.js'])a.equal(read('ui/'+name),read('android/app/src/main/assets/'+name));
});
