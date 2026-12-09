/* Typed Agent output; bounded data, never arbitrary executable model UI. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaAgentOutput=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),plain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const fail=s=>{throw Error(s);};
function obj(o,keys){if(!plain(o)||Object.keys(o).some(k=>!keys.includes(k)))fail('输出字段不正确');}
function str(s,n=300,empty=false){if(typeof s!=='string'||s.length>n||(!empty&&!s.trim()))fail('输出文本不正确');return s;}
function arr(a,min,max){if(!Array.isArray(a)||a.length<min||a.length>max)fail('输出数量超限');return a;}
function number(n){if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e12)fail('图表数字不正确');return n;}
const formats=['docx','pdf','html','md','json','txt'];
function validateBlock(b){
 if(!plain(b))fail('输出块不正确');
 if(b.type==='markdown'){obj(b,['type','text']);return {type:b.type,text:str(b.text,6000)};}
 if(b.type==='chart'){
  obj(b,['type','title','kind','unit','data','note']);
  if(!['bar','line','pie'].includes(b.kind))fail('未知图表');
  const data=arr(b.data,1,30).map(p=>{obj(p,['label','value']);return {label:str(p.label,80),value:number(p.value)};});
  if(b.kind==='pie'&&(data.some(p=>p.value<0)||!data.some(p=>p.value>0)))fail('饼图必须是非负且总量大于零');
  return {type:b.type,title:str(b.title,160),kind:b.kind,unit:own(b,'unit')?str(b.unit,16,true):'',data,note:own(b,'note')?str(b.note,400,true):''};
 }
 if(b.type==='table'){
  obj(b,['type','title','columns','rows','note']);const columns=arr(b.columns,1,8).map(x=>str(x,80));
  const rows=arr(b.rows,0,50).map(row=>{if(!Array.isArray(row)||row.length!==columns.length)fail('表格列数不一致');return row.map(x=>typeof x==='number'?number(x):str(x,400,true));});
  return {type:b.type,title:str(b.title,160),columns,rows,note:own(b,'note')?str(b.note,400,true):''};
 }
 if(b.type==='mindmap'){
  obj(b,['type','title','root']);let count=0;
  const node=(n,depth)=>{obj(n,['label','children']);if(++count>48||depth>5)fail('导图节点或层级超限');return {label:str(n.label,100),children:own(n,'children')?arr(n.children,0,12).map(x=>node(x,depth+1)):[]};};
  return {type:b.type,title:str(b.title,160),root:node(b.root,0)};
 }
 if(b.type==='artifact'){
  obj(b,['type','title','format','content']);if(!formats.includes(b.format))fail('不支持的文件格式');
  let content=str(b.content,18000);
  if(b.format==='json'){try{const v=JSON.parse(content);if(v===null||typeof v!=='object')fail('JSON 文件须为对象或数组');content=JSON.stringify(v,null,2);}catch(_){fail('无效 JSON 文件内容');}}
  if(content.length>24000)fail('文件内容过长');
  return {type:b.type,title:str(b.title,100),format:b.format,content};
 }
 fail('未知输出类型');
}
function validateOutput(blocks){return arr(blocks,1,6).map(validateBlock);}
const protocol='还可输出 {"output":[...]}，每次最多6块，块类型：{"type":"markdown","text":"正文"}；{"type":"chart","title":"标题","kind":"bar|line|pie","unit":"单位","data":[{"label":"标签","value":1}],"note":"数据来源"}；{"type":"table","title":"标题","columns":["列"],"rows":[["值"]]}；{"type":"mindmap","title":"标题","root":{"label":"中心","children":[{"label":"分支"}]}}；{"type":"artifact","title":"文件名不含扩展名","format":"docx|pdf|html|md|json|txt","content":"Markdown 正文（docx/pdf/html/md）或实际 JSON 字符串、TXT"}。仅用户要求文件时输出 artifact，不输出任意 HTML/JS/SVG 代码；文件由宿主真实生成。真实使用统计先调用 note_activity / todo_stats，宿主已呈现真实图表，不重复编造数字；根据实际笔记生成导图或文档先检索后 read_note。用户给定数据/概念示例可用 chart/table，并明确来源。';
const NS='http://www.w3.org/2000/svg',colors=['#8e7ba6','#759b91','#91a3c0','#c0a37f','#b6a0bb','#7b9caa'];
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
function svgEl(tag,props={},text){const e=document.createElementNS(NS,tag);Object.entries(props).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!=null)e.textContent=text;return e;}
function svg(w,h){const s=svgEl('svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,role:'img'});s.append(svgEl('rect',{width:w,height:h,fill:'#fffdfb',rx:10}));return s;}
const clipLabel=(s,n=15)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s;
function label(s,x,y,t,props={}){s.append(svgEl('text',{x,y,fill:'#514659','font-size':12,'font-family':'sans-serif',...props},t));}
function chartSvg(b){
 const w=420,n=b.data.length,h=b.kind==='bar'?Math.max(155,n*27+24):b.kind==='pie'?Math.max(255,Math.ceil(n/2)*24+20):255,s=svg(w,h);
 const min=Math.min(0,...b.data.map(x=>x.value)),max=Math.max(0,...b.data.map(x=>x.value)),span=max-min||1;
 if(b.kind==='bar'){const start=142,width=217,zero=start+(0-min)/span*width;s.append(svgEl('line',{x1:zero,y1:8,x2:zero,y2:h-12,stroke:'#d8ceda'}));b.data.forEach((p,i)=>{const y=12+i*27,x=start+(p.value-min)/span*width;label(s,6,y+14,clipLabel(p.label,12));s.append(svgEl('rect',{x:Math.min(zero,x),y,width:Math.max(0,Math.abs(x-zero)),height:16,rx:4,fill:colors[i%colors.length]}));label(s,414,y+13,String(p.value)+b.unit,{'text-anchor':'end','font-size':10});});}
 else if(b.kind==='line'){const x=i=>25+(n===1?0:i/(n-1))*370,y=v=>208-(v-min)/span*178;s.append(svgEl('line',{x1:25,x2:395,y1:y(0),y2:y(0),stroke:'#ded5df'}));s.append(svgEl('polyline',{points:b.data.map((p,i)=>x(i)+','+y(p.value)).join(' '),fill:'none',stroke:colors[0],'stroke-width':2.5,'stroke-linejoin':'round'}));b.data.forEach((p,i)=>{s.append(svgEl('circle',{cx:x(i),cy:y(p.value),r:3.5,fill:colors[0]}));if(n<=10||i%Math.ceil(n/10)===0||i===n-1){label(s,x(i),y(p.value)-7,String(p.value),{'text-anchor':'middle','font-size':10});label(s,x(i),230,clipLabel(p.label,6),{'text-anchor':'middle','font-size':9});}});}
 else {const total=b.data.reduce((a,p)=>a+p.value,0),r=76,circ=2*Math.PI*r;let acc=0;b.data.forEach((p,i)=>{const len=p.value/total*circ;if(len>0)s.append(svgEl('circle',{cx:105,cy:105,r,fill:'none',stroke:colors[i%colors.length],'stroke-width':29,'stroke-dasharray':len+' '+(circ-len),'stroke-dashoffset':-acc,transform:'rotate(-90 105 105)'}));acc+=len;});label(s,105,110,String(Math.round(total*100)/100),{'text-anchor':'middle','font-size':18});b.data.slice(0,10).forEach((p,i)=>{s.append(svgEl('rect',{x:210,y:14+i*23,width:10,height:10,rx:3,fill:colors[i%colors.length]}));label(s,225,23+i*23,clipLabel(p.label,10)+' '+Math.round(p.value/total*100)+'%',{'font-size':11});});if(n>10)label(s,210,248,'其余请查看数据表',{ 'font-size':10});}
 s.setAttribute('aria-label',b.title);return s;
}
function mapLayout(root,collapsed=new Set()){
 const nodes=[],links=[];let leaf=0,depthMax=0;
 function walk(n,depth,key,parent){
  depthMax=Math.max(depthMax,depth);const rec={node:n,depth,key,x:12+depth*190,y:0};nodes.push(rec);if(parent)links.push([parent,rec]);
  const kids=collapsed.has(key)?[]:n.children;
  if(!kids.length)rec.y=14+leaf++*62;
  else {const c=kids.map((child,i)=>walk(child,depth+1,key+'.'+i,rec));rec.y=(c[0].y+c.at(-1).y)/2;}return rec;
 }
 walk(root,0,'0',null);return {nodes,links,width:Math.max(300,depthMax*190+190),height:Math.max(80,leaf*62+18)};
}
function mapSvg(b,collapsed,onToggle){
 const layout=mapLayout(b.root,collapsed),s=svg(layout.width,layout.height);
 for(const [a,z] of layout.links){const x=a.x+168,y=a.y+23,X=z.x,Y=z.y+23;s.append(svgEl('path',{d:'M'+x+' '+y+' C'+(x+11)+' '+y+' '+(X-11)+' '+Y+' '+X+' '+Y,fill:'none',stroke:colors[z.depth%colors.length],'stroke-width':1.6}));}
 for(const r of layout.nodes){const g=svgEl('g',{transform:'translate('+r.x+' '+r.y+')'});g.append(svgEl('rect',{width:168,height:46,rx:8,fill:colors[r.depth%colors.length],opacity:.22}));const chars=Array.from(r.node.label);g.append(svgEl('text',{x:8,y:18,fill:'#514659','font-size':12,'font-family':'sans-serif'},chars.slice(0,12).join('')));if(chars.length>12)g.append(svgEl('text',{x:8,y:34,fill:'#514659','font-size':12,'font-family':'sans-serif'},clipLabel(chars.slice(12).join(''),12)));g.append(svgEl('title',{},r.node.label));if(r.node.children.length){g.append(svgEl('text',{x:161,y:26,fill:'#514659','text-anchor':'end','font-size':14},collapsed.has(r.key)?'+':'−'));if(onToggle){g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',r.node.label+' 展开或收起');g.addEventListener('click',()=>onToggle(r.key));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onToggle(r.key);}});}}s.append(g);}
 s.setAttribute('aria-label',b.title);return s;
}
function renderVisual(raw,{onImage,onTable}={}){
 const b=validateBlock(raw);if(!['chart','mindmap','table'].includes(b.type))fail('不是可视化块');
 const root=el('section',null,'fmv-agent-output'),head=el('strong',b.title),viewport=el('div',null,'fmv-output-viewport'),controls=el('div',null,'fmv-output-actions');root.append(head,viewport,controls);
 const btn=(t,fn)=>{const e=el('button',t);e.type='button';e.onclick=fn;controls.append(e);return e;};
 let current=null,collapsed=new Set(),kind=b.kind,tableMode=false;
 function tableView(columns,rows){const table=el('table'),thead=el('thead'),hr=el('tr'),tbody=el('tbody');columns.forEach(c=>hr.append(el('th',c)));thead.append(hr);table.append(thead,tbody);rows.forEach(r=>{const row=el('tr');r.forEach(c=>row.append(el('td',c)));tbody.append(row);});viewport.append(table);}
 function draw(){viewport.replaceChildren();if(b.type==='chart'){current=chartSvg({...b,kind});if(tableMode){tableView(['标签','数值'+(b.unit?'（'+b.unit+'）':'')],b.data.map(x=>[x.label,x.value]));return;}}else if(b.type==='mindmap')current=mapSvg(b,collapsed,key=>{if(collapsed.has(key))collapsed.delete(key);else collapsed.add(key);draw();});else{tableView(b.columns,b.rows);return;}viewport.append(current);}
 draw();
 if(b.type==='chart'){btn('切换图表',()=>{const kinds=['bar','line',...(b.data.every(p=>p.value>=0)&&b.data.some(p=>p.value>0)?['pie']:[])];kind=kinds[(kinds.indexOf(kind)+1)%kinds.length];tableMode=false;draw();});const dataBtn=btn('查看数据',()=>{tableMode=!tableMode;dataBtn.textContent=tableMode?'查看图表':'查看数据';draw();});}
 if(b.type==='mindmap'){btn('全部展开',()=>{collapsed.clear();draw();});btn('收起分支',()=>{collapsed=new Set(b.root.children.map((_,i)=>'0.'+i));draw();});}
 if(b.type==='chart'||b.type==='mindmap'){if(onImage)btn('生成 PNG',()=>onImage(current,b.title));}
 if(onTable&&(b.type==='chart'||b.type==='table'))btn('导出 CSV',()=>onTable(b));
 if(b.note)root.append(el('small',b.note,'fmv-output-note'));
 return root;
}
function csvFor(b){const rows=b.type==='chart'?[['标签','数值'],...b.data.map(p=>[p.label,p.value])]:[b.columns,...b.rows];return rows.map(r=>r.map(v=>{let s=String(v);if(/^[\s]*[=+\-@]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}
async function svgPng(s){
 const w=Number(s.getAttribute('width')),h=Number(s.getAttribute('height'));if(!w||!h||w*h>4000000)fail('图像尺寸过大');
 const factor=Math.min(2,1800/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.ceil(w*factor);canvas.height=Math.ceil(h*factor);
 const image=new Image(),url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml;charset=utf-8'}));
 try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('图像转换失败'));image.src=url;});const ctx=canvas.getContext('2d');if(!ctx)fail('画布不可用');ctx.drawImage(image,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png').split(',')[1];}finally{URL.revokeObjectURL(url);}
}
return {formats,protocol,validateBlock,validateOutput,chartSvg,mapLayout,mapSvg,renderVisual,csvFor,svgPng};
});
