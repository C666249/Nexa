const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const motion=require('../ui/nexa-motion.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../ui',name),'utf8');
test('magnifier is physically in toolbar before search field and has CSS center anchor',()=>{
 const html=read('todo.html'),css=read('nexa.css');
 const start=html.indexOf('<div class="header__top">'),end=html.indexOf('<div class="search-wrap">',start);
 const button=html.indexOf('id="nexa-search-morph"');
 a.ok(start>=0&&start<button&&button<end);
 a.match(html, /class="sticky-header nexa-pdv-search"/);
 a.match(css, /\.header__top #nexa-search-morph\{\s*top:50%;right:0;left:auto;/);
});
test('lower third of usable screen progressively reveals incoming card',()=>{
 a.equal(motion.lowerThirdProgress(800,200,800),0);
 a.equal(motion.lowerThirdProgress(700,200,800),.5);
 a.equal(motion.lowerThirdProgress(600,200,800),1);
 a.match(read('nexa-motion.js'),/installStickySearch\(\);installLowerThirdReveal\(\);/);
});
test('Todo and Note avoid a second full-page movement after route commit',()=>{
 a.match(read('nexa-motion.js'),/function animateRouteEntry\(page\)\{\s*if\(reduced\(\)\|\|page==='todo'\|\|page==='notes'\)return/);
});
