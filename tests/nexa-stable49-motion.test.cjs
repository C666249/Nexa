const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'../ui',p),'utf8');
test('mixed library uses typed cards and retains stable updater',()=>{
 const w=read('nexa-workspace.js');
 a.match(w,/visible\.map\(r=>libraryCard\(r,q\)\)/);
 a.match(w,/data-nx-library-status/);a.match(w,/data-nx-library-child/);
 a.match(w,/data-nx-stable-update/);a.match(w,/function detailedNote\(/);
});
test('whole-card reveal starts at zero and does not animate only inner content',()=>{
 const m=read('nexa-motion.js');
 a.match(m,/observed\.set\(el,\{key,paint:el,offset:0\}\)/);
 a.match(m,/state\.paint\.style\.opacity=String\(p\)/);
 a.match(m,/el=el\.closest\('\.note-swipe-row'\)\|\|el/);
});
test('search glyph remains visible and geometry is cached outside animation frames',()=>{
 const m=read('nexa-motion.js'),c=read('nexa.css'),h=read('todo.html');
 a.match(h,/id="nexa-search-morph" class="nexa-no-press"/);
 a.match(m,/const g=pdvSearchGeometry\(progress,geometry.width\)/);
 a.match(c,/pdv-search-ready #nexa-search-morph\{visibility:visible;pointer-events:auto\}/);
});
