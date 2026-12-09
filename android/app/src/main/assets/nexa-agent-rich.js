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
  for(const child of node.childNodes)clean(child,el);parent.append(el);
 }
 function fill(box,text,final){
  const body=document.createElement('div');body.className='nexa-rich-body';if(final){box.dataset.richId=String(++seq);box.dataset.raw=text;}
  try{if(typeof marked==='undefined')throw Error('parser missing');const tmp=document.createElement('template');tmp.innerHTML=marked.parse(text,{gfm:true});for(const child of tmp.content.childNodes)clean(child,body);}catch(_){body.textContent=text;body.style.whiteSpace='pre-wrap';}
  box.replaceChildren(body);if(final)schedule();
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
   const body=box.firstElementChild,r=body.getBoundingClientRect(),top=Math.max(r.top,viewport.top,0),bottom=Math.min(r.bottom,viewport.bottom,window.innerHeight);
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
