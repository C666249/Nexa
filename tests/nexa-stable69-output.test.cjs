const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),O=require('../ui/nexa-agent-output.js'),A=require('../ui/nexa-agent-activity.js'),C=require('../ui/nexa-agent-core.js');
test('strict multi output and bounded map, chart, file schema',()=>{
 const chart={type:'chart',title:'统计',kind:'bar',data:[{label:'甲',value:3}]};
 a.equal(C.parseReply(JSON.stringify({output:[chart,{type:'artifact',title:'报告',format:'json',content:'{"a":1}'}]})).output.length,2);
 a.throws(()=>O.validateBlock({...chart,code:'alert(1)'}));a.throws(()=>O.validateBlock({...chart,kind:'pie',data:[{label:'甲',value:-1}]}));
 a.throws(()=>O.validateBlock({type:'artifact',title:'x',format:'apk',content:'x'}));a.throws(()=>O.validateBlock({type:'artifact',title:'x',format:'json',content:'{broken'}));
 const m=O.validateBlock({type:'mindmap',title:'导图',root:{label:'根',children:[{label:'子',children:[{label:'孙'}]}]}});
 a.equal(O.mapLayout(m.root).nodes.length,3);a.equal(O.mapLayout(m.root,new Set(['0.0'])).nodes.length,2);
 a.match(O.csvFor({type:'table',columns:['列'],rows:[['=1+1']]}),/'=1\+1/);
});
test('note opens are actual local daily counts and historical coverage is explicit',()=>{
 const store=new Map(),s={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},now=new Date(2026,11,9,12).getTime();
 A.init(s,now);A.record(s,1,now);A.record(s,1,now);A.record(s,2,now);
 const t=A.summarize(s,'today',[{id:1,title:'甲'},{id:2,title:'乙'}],now);a.equal(t.total,3);a.equal(t.entries[0].count,2);a.equal(t.partial,true);
 a.equal(A.summarize(s,'week',[],now).partial,true);
 const R=C.createRuntime({read:(n,args)=>({rows:n==='search_notes'?[{kind:'note',id:1}]:[],args})});a.throws(()=>R.read('read_note',{id:1}));R.read('search_notes',{});a.equal(R.read('read_note',{id:1}).args.id,1);
});
test('new file bridge and mirrored UI are present',()=>{
 const read=p=>fs.readFileSync(p,'utf8');
 for(const name of ['nexa-agent-output.js','nexa-agent-output.css','nexa-agent-activity.js','nexa-agent-core.js','nexa-agent-host.js','nexa-agent.js','nexa.css','todo.html'])a.equal(read('ui/'+name),read('android/app/src/main/assets/'+name));
 const k=read('android/app/src/main/java/com/nexa/app/AgentArtifactStore.kt');a.match(k,/ZipOutputStream/);a.match(k,/PdfDocument/);a.match(k,/word\/document.xml/);
 a.match(read('android/app/src/main/java/com/nexa/app/MainActivity.kt'),/ACTION_CREATE_DOCUMENT/);
});
