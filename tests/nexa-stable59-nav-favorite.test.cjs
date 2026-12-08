const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const h=fs.readFileSync('ui/todo.html','utf8'),shell=fs.readFileSync('ui/nexa-shell.js','utf8'),ws=fs.readFileSync('ui/nexa-workspace.js','utf8');
test('Daily is a bottom route, Timeline is a Space hub card and returns to Space',()=>{
 a.match(shell,/const labels=\{home:'Home',todo:'Todo',notes:'Note',daily:'Daily',space:'Space'\}/);
 a.match(shell,/active==='timeline'&&button.dataset.nexaRoute==='space'/);
 a.match(shell,/if\(active==='timeline'\)\{navigate\('space'\)/);
 a.match(ws,/hubCard\('timeline','timeline','Timeline'[^;\n]+,'timeline'\)/);
 a.match(ws,/route\?'data-nexa-route="/);
});
test('right-swipe resolves the next action from persisted favorite state on every gesture',()=>{
 let fav=false;
 const c={window:{NexaWorkspace:{isFavorite:(kind,id)=>{a.equal(kind,'todo');a.equal(id,42);return fav;}}},nexaSwipeThresholds:()=>({secondary:80,width:320})};
 vm.createContext(c);vm.runInContext(h.slice(h.indexOf('function nexaFavoriteSwipeResolve('),h.indexOf('function nexaFavoriteVisualX(')),c);
 const row={getAttribute:()=>42};
 a.equal(c.nexaFavoriteSwipeResolve(row,20).action,null);
 const first=c.nexaFavoriteSwipeResolve(row,100);
 a.equal(first.action,'favorite');a.equal(first.nextFavorite,true);
 fav=first.nextFavorite;
 const second=c.nexaFavoriteSwipeResolve(row,100);
 a.equal(second.nextFavorite,false);a.equal(second.action,'favorite');
 fav=second.nextFavorite;
 a.equal(c.nexaFavoriteSwipeResolve(row,100).nextFavorite,true);
 a.match(h,/setFavorite\?\.\('todo',id,nextFavorite\)/);
 a.match(h,/松手取消收藏/);a.match(h,/if\(!nextFavorite\)/);
});
test('all changed web assets match the Android assets',()=>{
 for(const name of ['nexa-shell.js','nexa-workspace.js','todo.html','nexa.css'])a.equal(fs.readFileSync('ui/'+name,'utf8'),fs.readFileSync('android/app/src/main/assets/'+name,'utf8'));
});
