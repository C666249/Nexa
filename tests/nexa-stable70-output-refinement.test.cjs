const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),O=require('../ui/nexa-agent-output.js'),C=require('../ui/nexa-agent-core.js');
test('Unicode tree becomes bounded graphical data; strict JSON retained',()=>{
 const t=O.treeFromReply('主题\n├── 第一项\n│   └── 子项\n└── 第二项');
 a.equal(t.root.children.length,2);a.equal(t.root.children[0].children[0].label,'子项');a.equal(O.mapLayout(t.root).nodes.length,4);
 a.equal(O.treeFromReply('普通文字'),null);a.throws(()=>C.parseReply('not JSON'));a.throws(()=>C.parseReply('{"tool":"eval","args":{}}'));
});
test('simple statistics route, duplicate dataset identity and complete layout labels',()=>{
 a.deepEqual(O.statsIntent('统计我今天打开笔记的次数'),{period:'today'});a.deepEqual(O.statsIntent('看看最近7天笔记使用频率'),{period:'week'});
 a.equal(O.statsIntent('统计我今天打开笔记的次数并且生成报告'),null);a.equal(O.statsIntent('打开笔记'),null);
 const d=[{label:'x',value:3}];a.equal(O.visualKey({type:'chart',kind:'bar',data:d}),O.visualKey({type:'chart',kind:'line',data:d}));
 const label='长内容'.repeat(30),tree=O.validateBlock({type:'mindmap',title:'图',root:{label:'根',children:[{label},{label:'另一项'}]}}),m=O.mapLayout(tree.root);
 a.equal(m.nodes[1].lines.join(''),label);a.ok(m.nodes[2].y>=m.nodes[1].y+m.nodes[1].height);
});
test('result ownership, trace and real note open hooked',()=>{
 const j=fs.readFileSync('ui/nexa-agent.js','utf8'),h=fs.readFileSync('ui/todo.html','utf8');
 a.match(j,/turn\?\.reads\.has\(key\)/);a.match(j,/turn\?\.success\)trace\('已有结果已保留/);a.match(j,/attempt<2/);a.match(j,/NexaAgentOutput\.statsIntent\(text\)/);a.match(h,/if\(countAgentOpen\)/);
});
