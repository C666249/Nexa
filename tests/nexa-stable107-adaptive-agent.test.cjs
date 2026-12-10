const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),O=require('../ui/nexa-agent-output.js'),C=require('../ui/nexa-agent-core.js'),Client=require('../ui/nexa-agent-client.js');
test('ordinary display fallback never executes malformed tools',()=>{
 a.deepEqual(Client.displayReply('我可以帮你管理待办。'),{reply:'我可以帮你管理待办。'});
 a.deepEqual(Client.displayReply('{"reply":"完整正文"'),{reply:'完整正文'});
 a.equal(Client.displayReply('{"tool":"delete_todo","args":{}'),null);
 a.equal(Client.displayReply('{"reply":"文字","tool":"delete_todo"}'),null);
 a.equal(Client.displayReply('{"output":[{"type":"artifact"}]}'),null);
 a.throws(()=>C.parseReply('not JSON'));
 a.throws(()=>C.parseReply('{"tool":"eval","args":{}}'));
});
test('trailing empty table cells are harmless; meaningful mismatches remain rejected',()=>{
 const b={type:'table',title:'表',columns:['甲','乙'],rows:[['a','b','']]};
 a.deepEqual(O.validateBlock(b).rows,[['a','b']]);
 a.throws(()=>O.validateBlock({...b,rows:[['a','b','c']]}));
});
test('adaptive map geometry retains nodes and fits mobile bounds',()=>{
 const base=O.validateBlock({type:'mindmap',title:'图',root:{label:'根',children:[{label:'一',children:[{label:'子'}]},{label:'二'},{label:'三'}]}});
 for(const layout of ['auto','radial','vertical','horizontal','flow']){
  const g=O.adaptiveMapLayout({...base,layout});a.equal(g.nodes.length,5);a.equal(g.links.length,4);
  for(const n of g.nodes){a.ok(n.x>=0&&n.y>=0&&n.x+n.width<=g.width&&n.y+n.height<=g.height);}
  const k=O.fitScale(g.width,g.height,320,288);a.ok(k>0&&k<=1.1);
  a.equal(O.adaptiveMapLayout({...base,layout},new Set(['0.0'])).nodes.length,4);
 }
 a.equal(O.chooseMapLayout({...base,layout:'auto'}),'vertical');
 a.throws(()=>O.validateBlock({...base,layout:'script'}));
});
test('both renderers, status, and mirrored assets are present',()=>{
 const rich=fs.readFileSync('ui/nexa-agent-rich.js','utf8'),css=fs.readFileSync('ui/nexa.css','utf8'),output=fs.readFileSync('ui/nexa-agent-output.js','utf8'),agent=fs.readFileSync('ui/nexa-agent.js','utf8');
 a.match(rich,/nexa-rich-table-wrap fmv-table-scroll/);a.match(css,/width:max-content;min-width:100%/);a.match(css,/width:1em;height:1em;flex:0 0 1em/);
 a.match(output,/dialog\.showModal/);a.match(output,/pinch\.zoom/);a.match(agent,/closeExpanded/);
 for(const p of ['nexa-agent.js','nexa-agent-client.js','nexa-agent-core.js','nexa-agent-output.js','nexa-agent-output.css','nexa-agent-rich.js','nexa.css'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
