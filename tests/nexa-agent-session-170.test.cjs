const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync('ui/nexa-agent.js','utf8');
test('active execution owner never changes on browse, and browsing cannot send or stop',()=>{
 const browse=js.slice(js.indexOf('function openBrowse'),js.indexOf('function closeBrowse'));
 assert.doesNotMatch(browse,/currentSessionId\s*=(?!=)|runtime\.clear|turn\s*=|generation\+\+/);
 assert.match(js,/executionLocked=\(\)=>busy\|\|!!pending\|\|fileCallbacks\.size>0\|\|asyncArtifactJobs>0/);
 assert.match(js,/if\(executionLocked\(\)\)\{openBrowse\(id,query\);return;\}/);
 assert.match(js,/configOpen\|\|browseView\)return;if\(busy\)/);
 assert.match(js,/choiceDock\.inert=true/);
 assert.match(js,/if\(!browseView\|\|executionLocked\(\)\|\|closed/);
});
test('all continuing model work uses a request snapshot, not the newly selected config',()=>{
 assert.match(js,/turn\.runConfig=Object\.freeze\(\{\.\.\.cfg\}\)/);
 assert.match(js,/const cfg=owner\.runConfig/);
 assert.match(js,/const cfg=turn\.runConfig/);
 assert.match(js,/下一轮生效/);
});
test('170 archived quote remains read-only and native WebView owns new selection',()=>{
 assert.match(js,/if\(row\.quote&&row\.role==='user'\)\{quoteMeta\.set\(n,row\.quote\);renderSentQuote\(n,row\.quote\);\}/);
 assert.match(js,/quoteMeta\.has\(n\)\?\{quote:quoteMeta\.get\(n\)\}/);
 assert.doesNotMatch(js,/NexaAgentSelection|quoteForSend|currentQuote|agent-selection-toolbar/);
 assert.doesNotMatch(fs.readFileSync('ui/todo.html','utf8'),/nexa-agent-selection\.js/);
 assert.doesNotMatch(fs.readFileSync('ui/nexa.css','utf8'),/agent-text-selection-layer/);
 assert.match(fs.readFileSync('ui/nexa.css','utf8'),/ai-chat__msg--ai[^\n]+user-select:text/);
});
