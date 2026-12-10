/* FMV Agent rich output: native Compose Android island + sanitized web fallback. */
(function(){
 'use strict';let seq=0,frame=0,active=false,suspended=false,imeMoving=false,imeTimer=0,readyTimer=0,observer=null;
 // One selectable DOM text surface by default: no asynchronous Compose overlay during scrolling.
 const native=typeof window.AndroidBridge?.renderAgentRich==='function'&&window.__nexaAgentNativeRichEnabled===true;
 const messages=()=>document.getElementById('aiChatMessages');
 const modal=()=>document.getElementById('aiChatModal');
 const tags=new Set(['P','STRONG','B','EM','I','DEL','S','H1','H2','H3','H4','H5','H6','UL','OL','LI','BLOCKQUOTE','PRE','CODE','A','HR','BR','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD']);
 function safeUrl(raw){try{const url=new URL(raw);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch(_){return null;}}
 function clean(node,parent){
  if(node.nodeType===3){parent.append(document.createTextNode(node.nodeValue));return;}
  if(node.nodeType!==1)return;
  if(!tags.has(node.tagName)){if(!['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','IMG'].includes(node.tagName))for(const child of node.childNodes)clean(child,parent);return;}
  const el=document.createElement(node.tagName.toLowerCase());
  if(node.tagName==='A'){const href=safeUrl(node.getAttribute('href'));if(href){el.href=href;el.rel='noopener noreferrer';el.target='_blank';}}
  if(node.tagName==='OL'){const n=Number(node.getAttribute('start'));if(Number.isInteger(n)&&n>0&&n<100000)el.start=n;}
  if(node.tagName==='CODE'){const lang=(node.getAttribute('class')||'').match(/^language-([a-zA-Z0-9_+.-]{1,24})$/);if(lang)el.dataset.language=lang[1];}
  for(const child of node.childNodes)clean(child,el);parent.append(el);
 }
 // Fixed local vector library; model may select only a known semantic name.
 const glyphs=Object.freeze({
  warning:'M12 3 2.8 19h18.4L12 3ZM12 9v4m0 3v.2',
  scale:'M12 3v18m-5 0h10M4 7h16M6 7l-4 8h8L6 7Zm12 0-4 8h8l-4-8Z',
  info:'M12 2a10 10 0 1 0 .01 0ZM12 11v6m0-10v.2',
  check:'M5 12l4 4L19 6',
  code:'m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
  lightbulb:'M9 18h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7v1H8Z'
 });
 function semanticIcon(kind){
  if(!Object.prototype.hasOwnProperty.call(glyphs,kind))return null;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.classList.add('nexa-rich-semantic-icon');
  path.setAttribute('d',glyphs[kind]);svg.append(path);return svg;
 }
 const callouts=Object.freeze({NOTE:['info','说明'],TIP:['lightbulb','提示'],IMPORTANT:['info','重点'],WARNING:['warning','注意'],CAUTION:['warning','谨慎']});
 function parseCalloutPrefix(value){
  const m=String(value).match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]*([^\n]*))?(?:\n|$)/i);
  return m?{type:m[1].toUpperCase(),title:(m[2]||'').trim().slice(0,80),length:m[0].length}:null;
 }
 function decorate(body,final){
  for(const table of body.querySelectorAll('table')){const wrap=document.createElement('div');wrap.className='nexa-rich-table-wrap fmv-table-scroll';table.before(wrap);wrap.append(table);window.NexaAgentOutput?.enhanceTableScroll(wrap);}
  for(const quote of body.querySelectorAll('blockquote')){
   const p=quote.firstElementChild,first=p?.firstChild;if(!first||first.nodeType!==3)continue;
   const meta=parseCalloutPrefix(first.nodeValue);if(!meta)continue;
   first.nodeValue=first.nodeValue.slice(meta.length);if(!p.textContent.trim()&&!p.querySelector('*'))p.remove();
   const [kind,label]=callouts[meta.type],head=document.createElement('div');head.className='nexa-rich-callout-head';head.append(semanticIcon(kind),document.createTextNode(meta.title||label));
   quote.classList.add('nexa-rich-callout');quote.dataset.kind=meta.type.toLowerCase();quote.prepend(head);
  }
  for(const h of body.querySelectorAll('h1,h2,h3,h4,h5,h6')){
   const first=h.firstChild;if(first?.nodeType!==3)continue;
   const m=first.nodeValue.match(/^\[icon:([a-z]+)\]\s*/);if(!m)continue;const icon=semanticIcon(m[1]);if(!icon)continue;
   first.nodeValue=first.nodeValue.slice(m[0].length);h.prepend(icon);
  }
  for(const pre of body.querySelectorAll('pre')){
   const code=pre.querySelector('code');if(!code)continue;
   const shell=document.createElement('div');shell.className='nexa-rich-code';const head=document.createElement('div');head.className='nexa-rich-code-head';
   const lang=document.createElement('span');lang.textContent=code.dataset.language||'代码';head.append(lang);
   if(final){const copy=document.createElement('button');copy.type='button';copy.textContent='复制';copy.setAttribute('aria-label','复制代码');copy.onclick=async e=>{e.stopPropagation();let ok=false;try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(code.textContent);ok=true;}}catch(_){}if(!ok){const ta=document.createElement('textarea');ta.value=code.textContent;ta.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(ta);try{ta.select();ok=document.execCommand('copy')===true;}catch(_){}finally{ta.remove();}}copy.textContent=ok?'已复制':'复制失败';};head.append(copy);}
   pre.before(shell);shell.append(head,pre);
  }
 }
 function fill(box,text,final){
  const body=document.createElement('div');body.className='nexa-rich-body';if(final){box.dataset.richId=String(++seq);box.dataset.raw=text;}
  try{if(typeof marked==='undefined')throw Error('parser missing');const tmp=document.createElement('template');tmp.innerHTML=marked.parse(text,{gfm:true});for(const child of tmp.content.childNodes)clean(child,body);}catch(_){body.textContent=text;body.style.whiteSpace='pre-wrap';}
  const offsets=[...box.querySelectorAll('.fmv-table-scroll')].map(el=>el.scrollLeft);decorate(body,final);box.replaceChildren(body);body.querySelectorAll('.fmv-table-scroll').forEach((el,i)=>{if(offsets[i])el.scrollLeft=offsets[i];});if(final)schedule();
 }
 function render(box,text){fill(box,text,true);}
 function preview(box,text){fill(box,text,false);}
 function restore(){document.querySelectorAll('.native-rich-ready').forEach(el=>el.classList.remove('native-rich-ready'));}
 function clear(){restore();if(native)try{AndroidBridge.clearAgentRich();}catch(_){}}
 function update(){
  frame=0;if(!native||!active||suspended||imeMoving||!modal()?.classList.contains('agent-open'))return;
  const msg=messages();if(!msg)return;const viewport=msg.getBoundingClientRect(),scale=window.devicePixelRatio||1,items=[];
  for(const box of msg.querySelectorAll('[data-rich-id]')){
   if(box.closest('.agent-arriving,.agent-stream-preview'))continue;
   const body=box.firstElementChild;if(body.querySelector('table')){body.classList.remove('native-rich-ready');continue;}const r=body.getBoundingClientRect(),top=Math.max(r.top,viewport.top,0),bottom=Math.min(r.bottom,viewport.bottom,window.innerHeight);
   if(bottom<=top||r.width<10){body.classList.remove('native-rich-ready');continue;}
   items.push({id:Number(box.dataset.richId),text:box.dataset.raw,x:r.left,y:r.top,width:r.width,clipTop:top-r.top,clipBottom:bottom-r.top,scale});
   if(items.length>=12)break;
  }
  try{AndroidBridge.renderAgentRich(JSON.stringify(items));}catch(_){clear();}
 }
 function schedule(){if(native&&active&&!suspended&&!imeMoving&&!frame)frame=requestAnimationFrame(update);}
 function start(){active=true;suspended=true;clearTimeout(readyTimer);clear();readyTimer=setTimeout(()=>{if(active){suspended=false;schedule();}},490);if(!observer&&window.ResizeObserver&&messages()){observer=new ResizeObserver(schedule);observer.observe(messages());} }
 function stop(){active=false;suspended=true;imeMoving=false;clearTimeout(imeTimer);clearTimeout(readyTimer);if(frame)cancelAnimationFrame(frame);frame=0;clear();}
 function suspend(){suspended=true;clear();}
 function resume(){if(active){suspended=false;schedule();}}
 function imeStart(){if(!active)return;clearTimeout(imeTimer);if(!imeMoving){imeMoving=true;clear();}}
 function imeEnd(){if(!active)return;clearTimeout(imeTimer);imeTimer=setTimeout(()=>{imeMoving=false;schedule();},260);}
 window.__nexaRichMeasured=(id,height)=>{if(!active||suspended||imeMoving)return;const box=messages()?.querySelector('[data-rich-id="'+Number(id)+'"]');if(!box||!Number.isFinite(height)||height<1)return;const body=box.firstElementChild;const old=body.getBoundingClientRect().height;if(Math.abs(old-height)>1)body.style.height=height+'px';body.classList.add('native-rich-ready');schedule();};
 window.__nexaRichMenu=id=>window.NexaAgent?.richMenu(id);
 document.getElementById('aiChatMessages')?.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
 window.NexaAgentRich={render,preview,schedule,start,stop,suspend,resume,imeStart,imeEnd};
})();
