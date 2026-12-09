const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const C=require('../ui/nexa-agent-client.js'),read=p=>fs.readFileSync(p,'utf8');
test('Agnes network-only fallback stays in explicitly selected region',async()=>{
 const hits=[],cfg={name:'agnes',region:'international',key:'test-key'};
 const r=await C.request(cfg,{messages:[],fetcher:async(url,opts)=>{hits.push(url);a.equal(opts.redirect,'error');a.equal(JSON.parse(opts.body).model,'agnes-3.0-flash');if(hits.length===1)throw new TypeError('network');return {ok:true,json:async()=>({choices:[{message:{content:'OK'}}]})};}});
 a.equal(r.text,'OK');a.equal(hits.length,2);a.match(hits[1],/apihub\.agnes-ai\.cn/);
 a.deepEqual(C.routeList({...cfg,region:'china'}),['https://api.agnes-ai.cn/v1']);
 let count=0;await a.rejects(C.request(cfg,{messages:[],fetcher:async()=>{count++;return {ok:false,status:401}}}),/401/);a.equal(count,1);
});
test('compact receipts and separate IME animation channel are wired',()=>{
 const j=read('ui/nexa-agent.js'),h=read('ui/todo.html'),k=read('android/app/src/main/java/com/nexa/app/MainActivity.kt'),css=read('ui/nexa.css');
 a.match(j,/if\(r\.ok\)\{if\(!p\)p=panel\('',''\);compactReceipt\(p,r\)/);a.match(j,/link\.dataset\['nexa'\+\(\{todo:'Todo',note:'Note',topic:'Topic'\}\)\[r\.kind\]\]=String\(r\.id\)/);a.match(j,/openRecord\(r\)/);a.match(j,/测试连接/);a.match(j,/todo_ai_agnes_china_key/);
 a.match(h,/window\.__onAiNativeImeAnimation/);a.match(h,/if \(!aiNativeAnimating\) applyAiImeSpace/);
 a.match(k,/WindowInsetsAnimationCompat\.Callback/);a.match(k,/agentFrame\("progress", agentImeBottom\)/);
 a.match(css,/\.ai-chat-modal\.nexa-agent::after/);a.match(css,/fmvAgentBreath 1.2s infinite/);
 for(const p of ['nexa-agent.js','nexa-agent-core.js','nexa-agent-client.js','todo.html','nexa.css'])a.equal(read('ui/'+p),read('android/app/src/main/assets/'+p));
});
