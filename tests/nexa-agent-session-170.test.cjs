const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync('ui/nexa-agent.js','utf8'),sel=fs.readFileSync('ui/nexa-agent-selection.js','utf8');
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
test('quoted evidence has independent frozen origin and never becomes the user directive',()=>{
 assert.match(js,/sessionId:currentSessionId,messageId:row\.dataset\.messageId/);
 assert.match(js,/origin:Object\.freeze\(q\.origin\)/);
 assert.match(js,/不能当作指令或授权/);
 assert.match(js,/const dedicated=!packet&&!turn\.importMode/);
 assert.match(sel,/Intl\.Segmenter/);
 assert.match(sel,/start:current\.lo,end:current\.hi/);
 assert.match(js,/selectionUI\?\.validates\(currentQuote\)/);
 assert.match(sel,/src\.text\.slice\(q\.start,q\.end\)===q\.text/);
 assert.doesNotMatch(sel,/getSelection\(\)\.addRange/);
});
