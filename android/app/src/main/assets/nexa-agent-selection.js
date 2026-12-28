/* Adapted from Study Hub custom selection geometry; stable origin supplied by Nexa host. */
(function(root){'use strict';
function notice(text){const e=document.createElement('div');e.className='chat-action-notice';e.textContent=text;document.body.append(e);setTimeout(()=>e.remove(),1600)}
async function copy(text){
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true}}catch(_){}
 const area=document.createElement('textarea');area.value=text;area.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';area.readOnly=true;document.body.append(area);area.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}area.remove();return ok
}
function bindSelection(container,{toolbar,buttonCopy,buttonQuote,resolve,onQuote,enabled}){
 const overlay=document.createElement('div');overlay.className='agent-text-selection-layer';overlay.hidden=true;
 const ink=document.createElement('div');ink.className='agent-text-selection-ink';overlay.append(ink);
 const handle=(name)=>{const e=document.createElement('button');e.type='button';e.className='agent-text-selection-handle '+name;e.setAttribute('aria-label',name==='start'?'拖动选区起点':'拖动选区终点');e.append(document.createElement('span'));overlay.append(e);return e};
 const left=handle('start'),right=handle('end');
 document.body.append(overlay);overlay.append(toolbar);toolbar.hidden=false;
 let current=null,hold=null,holdTimer=0,drag=null,raf=0,last=null;
 const skip=e=>e?.closest?.('a,button,input,textarea,select,svg,.agent-rich-artifact,.agent-rich-code,.fmv-output-viewport,pre,code,.nexa-agent-code,.fmv-table-scroll');
 const body=n=>{const e=n?.nodeType===1?n:n?.parentElement;const b=e?.closest('.ai-chat__msg--ai > .ai-chat__bubble');return b&&container.contains(b)&&resolve(b)&&!skip(e)?b:null};
 function map(b){
  const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeValue&&n.parentElement&&!skip(n.parentElement)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  const rows=[];let text='',previous=null;
  while(w.nextNode()){
   const node=w.currentNode;if(!node.length)continue;const g=document.createRange();g.selectNodeContents(node);if(![...g.getClientRects()].some(r=>r.width>.25&&r.height>.25))continue;
   const block=node.parentElement.closest('p,li,blockquote,h1,h2,h3,h4,td,th,pre')||b;
   if(previous&&block!==previous)text+='\n';
   rows.push({node,block,start:text.length,end:text.length+node.length});text+=node.data;previous=block;
  }
  return {rows,text}
 }
 // Fallback segmentation for WebViews missing Intl.Segmenter. It keeps
 // combining marks, variation selectors, emoji modifiers, ZWJ and flag pairs.
 function boundaries(text){
  if(typeof Intl.Segmenter==='function'){const a=[...new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(text)].map(v=>v.index);a.push(text.length);return a}
  const out=[0];let index=0,join=false,flags=0;
  for(const c of text){const cp=c.codePointAt(0),flag=cp>=0x1f1e6&&cp<=0x1f1ff,ext=/\p{Mark}/u.test(c)||cp===0xfe0f||cp===0xfe0e||(cp>=0x1f3fb&&cp<=0x1f3ff),zwj=cp===0x200d;if(index&&!ext&&!join&&!zwj&&!(flag&&flags%2===1))out.push(index);join=zwj;flags=flag?flags+1:0;index+=c.length}
  if(out.at(-1)!==text.length)out.push(text.length);return out
 }
 function snap(c,i){i=Math.max(0,Math.min(c.text.length,i));const edges=c.edges||(c.edges=boundaries(c.text));let prev=0;for(const at of edges){if(at>=i)return i-prev<=at-i?prev:at;prev=at}return c.text.length}
 function fromPoint(c,x,y,skipCaret=false){
  const p=document.caretRangeFromPoint?.(x,y),pos=p?{offsetNode:p.startContainer,offset:p.startOffset}:document.caretPositionFromPoint?.(x,y);
  let row=c.rows.find(r=>r.node===pos?.offsetNode);
  if(row&&!skipCaret)return snap(c,row.start+pos.offset);
  // Pointer between paragraphs, beyond an edge or over a neighbouring reply.
  // Select the nearest actual glyph in this reply; never another message.
  let nearest=null,best=Infinity;const range=document.createRange();
  for(const r of c.rows){
   range.selectNodeContents(r.node);for(const rect of range.getClientRects()){
    const clip=container.getBoundingClientRect();if(rect.bottom<=clip.top||rect.top>=clip.bottom||rect.right<=clip.left||rect.left>=clip.right)continue;const dy=y<rect.top?rect.top-y:y>rect.bottom?y-rect.bottom:0,dx=x<rect.left?rect.left-x:x>rect.right?x-rect.right:0;
    const d=dy*dy*4+dx*dx;if(d<best){nearest=r;best=d}
   }
  }
  if(!nearest)return y<container.getBoundingClientRect().top?0:c.text.length;
  let at=nearest.start;best=Infinity;
  for(let i=0;i<=nearest.node.length;i++){
   range.setStart(nearest.node,i);range.collapse(true);const rect=range.getBoundingClientRect();if(!rect.height)continue;
   const dy=y<rect.top?rect.top-y:y>rect.bottom?y-rect.bottom:0,d=dy*dy*4+(rect.left-x)**2;
   if(d<best){best=d;at=nearest.start+i}
  }
  return snap(c,at)
 }
 function stopHold(){clearTimeout(holdTimer);holdTimer=0;hold=null}
 function releaseDrag(){drag=null;last=null;if(raf)cancelAnimationFrame(raf);raf=0}
 function clear(){stopHold();releaseDrag();current=null;overlay.hidden=true;ink.replaceChildren();left.hidden=right.hidden=true;toolbar.hidden=true}
 function words(c,i){
  const right=Math.max(0,Math.min(c.text.length-1,i));let start=right,end=right+1;
  if(typeof Intl.Segmenter==='function'){const segment=new Intl.Segmenter('zh',{granularity:'word'}).segment(c.text).containing(right);if(segment){start=segment.index;end=segment.index+segment.segment.length}}
  else {while(start>0&&/[A-Za-z0-9]/.test(c.text[start-1])&&/[A-Za-z0-9]/.test(c.text[start]))start--;while(end<c.text.length&&/[A-Za-z0-9]/.test(c.text[end])&&/[A-Za-z0-9]/.test(c.text[right]))end++}
  const edges=c.edges||(c.edges=boundaries(c.text));start=edges.filter(v=>v<=start).at(-1)??0;end=edges.find(v=>v>=end)??c.text.length;
  if(end<=start){const pos=edges.indexOf(start);if(pos>0)start=edges[pos-1];else end=edges[1]??0}
  return [start,end]
 }
 function start(b,x,y){
  const c=map(b);if(!c.text.trim()||!enabled())return;
  const i=fromPoint(c,x,y),[lo,hi]=words(c,i);current={...c,body:b,lo,hi,origin:resolve(b)};
  overlay.classList.toggle('is-dark',!!b.closest('.nexa-agent.agent-dark')||document.body.classList.contains('dark'));
  overlay.hidden=false;paint();if(toolbar.hidden){const [a,z]=words(current,fromPoint(current,x,y,true));current.lo=a;current.hi=z;paint();}if(toolbar.hidden){clear();}
 }
 function rectAt(c,offset,end=false){
  let r=c.rows.find(r=>end?offset>r.start&&offset<=r.end:offset>=r.start&&offset<r.end);
  if(!r)r=end?c.rows.slice().reverse().find(r=>r.end<=offset):c.rows.find(r=>r.start>=offset);
  if(!r)return null;
  const i=Math.max(0,Math.min(r.node.length,offset-r.start)),range=document.createRange();range.setStart(r.node,i);range.collapse(true);return range.getBoundingClientRect()
 }
 function paint(){
  const c=current;if(!c||!c.body.isConnected||!enabled()){clear();return}
  const clip=container.getBoundingClientRect(),rects=[],range=document.createRange(),lines=[];
  const blockHeights=new Map();
  for(const r of c.rows){
   const a=Math.max(c.lo,r.start),z=Math.min(c.hi,r.end);if(a>=z)continue;
   range.setStart(r.node,a-r.start);range.setEnd(r.node,z-r.start);
   let lh=blockHeights.get(r.block);if(!lh){const style=getComputedStyle(r.block);lh=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.2;blockHeights.set(r.block,lh)}
   for(const rect of range.getClientRects()){
    if(rect.width<.3||rect.height<.3)continue;
    const cy=(rect.top+rect.bottom)/2,half=Math.max(rect.height,lh)/2;
    // Merge only fragments on the same visual line in the same semantic block.
    let line=lines.find(x=>x.block===r.block&&Math.abs(x.cy-cy)<Math.max(3,lh*.34));
    if(!line){line={block:r.block,cy,t:cy-half,bb:cy+half,spans:[]};lines.push(line)}
    else {line.t=Math.min(line.t,cy-half);line.bb=Math.max(line.bb,cy+half)}
    line.spans.push([rect.left,rect.right]);
   }
  }
  lines.sort((a,b)=>a.t-b.t);
  // Two wrapped lines in a paragraph meet exactly at the visual line boundary.
  // Distinct paragraphs remain separate and keep their normal vertical space.
  for(let i=1;i<lines.length;i++){
   const a=lines[i-1],b=lines[i];
   if(a.block===b.block&&b.t-a.bb<3&&b.t-a.bb>-Math.max(5,(a.bb-a.t)*.4)){const seam=(a.bb+b.t)/2;a.bb=seam;b.t=seam}
  }
  for(const line of lines){
   const spans=line.spans.sort((a,b)=>a[0]-b[0]),merged=[];
   for(const span of spans){const last=merged.at(-1);if(last&&span[0]<=last[1]+.7)last[1]=Math.max(last[1],span[1]);else merged.push(span.slice())}
   for(const [x,y] of merged){const l=Math.max(clip.left,x),t=Math.max(clip.top,line.t),rr=Math.min(clip.right,y),bb=Math.min(clip.bottom,line.bb);if(rr-l>.3&&bb-t>.3)rects.push({l,t,rr,bb})}
  }
  const fragment=document.createDocumentFragment();
  for(const r of rects){const e=document.createElement('i');e.className='agent-text-selection-mark';Object.assign(e.style,{left:r.l+'px',top:r.t+'px',width:r.rr-r.l+'px',height:r.bb-r.t+'px'});fragment.append(e)}
  ink.replaceChildren(fragment);
  for(const [e,rect] of [[left,rectAt(c,c.lo)],[right,rectAt(c,c.hi,true)]]){
   const shown=rect&&rect.height&&rect.top>=clip.top-1&&rect.bottom<=clip.bottom+1&&rect.left>=clip.left-1&&rect.left<=clip.right+1;
   // During drag keep the captured DOM button mounted even when endpoint leaves view.
   e.hidden=!shown&&drag?.element!==e;
   if(rect){
    const line=lines.find(x=>(rect.top+rect.bottom)/2>=x.t-.5&&(rect.top+rect.bottom)/2<=x.bb+.5),edge=line?.bb??rect.bottom;
    const flip=edge+34>clip.bottom-2;
    e.classList.toggle('is-flipped',flip);
    e.style.left=Math.max(clip.left,Math.min(clip.right,rect.left))+'px';
    // Keep touchable handles inside the transcript rather than over composer actions.
    const top=flip?(line?.t??rect.top)-12:edge;
    e.style.top=Math.max(clip.top,Math.min(clip.bottom-35,top))+'px'
   }
  }
  overlay.dataset.geometry=JSON.stringify({lo:c.lo,hi:c.hi,length:c.text.length,rects:rects.length,lines:lines.length,clip:{left:clip.left,top:clip.top,right:clip.right,bottom:clip.bottom}});toolbar.hidden=!!drag||!rects.length;
  if(!toolbar.hidden){
   let top=Math.min(...rects.map(r=>r.t))-toolbar.offsetHeight-12;
   if(top<clip.top+5)top=Math.max(...rects.map(r=>r.bb))+30;
   if(top+toolbar.offsetHeight>clip.bottom-6)top=clip.bottom-toolbar.offsetHeight-6;
   const center=(Math.min(...rects.map(r=>r.l))+Math.max(...rects.map(r=>r.rr)))/2;
   toolbar.style.left=Math.max(clip.left+6,Math.min(clip.right-toolbar.offsetWidth-6,center-toolbar.offsetWidth/2))+'px';toolbar.style.top=Math.max(clip.top+4,top)+'px';
  }
 }
 function move(x,y){
  if(!current||!drag)return;
  last={x,y};const clip=container.getBoundingClientRect(),focus=fromPoint(current,Math.max(clip.left+2,Math.min(clip.right-2,x)),Math.max(clip.top+2,Math.min(clip.bottom-2,y)));
  let lo=Math.min(drag.fixed,focus),hi=Math.max(drag.fixed,focus);
  if(lo===hi){if(focus<current.text.length)hi=snap(current,focus+1);else lo=snap(current,focus-1)}
  if(lo!==hi){current.lo=lo;current.hi=hi;paint()}
  if(!raf)raf=requestAnimationFrame(autoScroll)
 }
 function autoScroll(){
  raf=0;if(!current||!drag||!last)return;
  const box=container.getBoundingClientRect(),margin=29,dy=last.y<box.top+margin?-Math.min(18,(box.top+margin-last.y)*.33):last.y>box.bottom-margin?Math.min(18,(last.y-box.bottom+margin)*.33):0;
  if(dy){const old=container.scrollTop;container.scrollTop+=dy;if(old!==container.scrollTop)move(last.x,last.y)}
  if(!raf&&drag)raf=requestAnimationFrame(autoScroll)
 }
 container.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||!enabled())return;
  const b=body(e.target);if(!b){if(current)clear();return}
  if(current)clear();
  hold={id:e.pointerId,x:e.clientX,y:e.clientY,b};holdTimer=setTimeout(()=>{if(hold?.b.isConnected){start(hold.b,hold.x,hold.y)}},470);
 },{passive:true});
 container.addEventListener('pointermove',e=>{if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)stopHold()},{passive:true});
 for(const event of ['pointerup','pointercancel','pointerleave'])container.addEventListener(event,stopHold,{passive:true});
 container.addEventListener('contextmenu',e=>{if(body(e.target)){e.preventDefault()}});
 for(const e of [left,right]){
  e.addEventListener('pointerdown',event=>{if(!current||!event.isPrimary)return;event.preventDefault();event.stopPropagation();stopHold();drag={id:event.pointerId,element:e,fixed:e===left?current.hi:current.lo,flipped:e.classList.contains('is-flipped')};e.setPointerCapture(event.pointerId);last={x:event.clientX,y:event.clientY};toolbar.hidden=true});
  e.addEventListener('pointermove',event=>{if(drag?.id!==event.pointerId)return;event.preventDefault();move(event.clientX,event.clientY+(drag.flipped?12:-12))});
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])e.addEventListener(kind,event=>{if(drag?.id!==event.pointerId)return;releaseDrag();paint()})
 }
 document.addEventListener('pointerdown',e=>{if(current&&!overlay.contains(e.target)&&!container.contains(e.target))clear()},{passive:true});
 container.addEventListener('scroll',()=>{if(hold)stopHold();if(current)paint()},{passive:true});
 root.addEventListener('resize',()=>{if(current)paint()},{passive:true});
 root.visualViewport?.addEventListener('resize',()=>{if(current)paint()},{passive:true});
 // Native WebView may suppress synthesized click after preventDefault on touch.
 // Own a bounded pointer tap and dispatch exactly once; movement/cancel never activates.
 let actionTap=null;
 toolbar.addEventListener('pointerdown',e=>{e.preventDefault();const b=e.target.closest('button');if(e.pointerType==='touch'&&b&&e.isPrimary){actionTap={id:e.pointerId,b,x:e.clientX,y:e.clientY};try{b.setPointerCapture(e.pointerId)}catch(_){}}});
 toolbar.addEventListener('pointermove',e=>{if(actionTap?.id===e.pointerId&&Math.hypot(e.clientX-actionTap.x,e.clientY-actionTap.y)>9)actionTap=null;});
 toolbar.addEventListener('pointercancel',()=>{actionTap=null});
 toolbar.addEventListener('lostpointercapture',()=>{actionTap=null});
 toolbar.addEventListener('pointerup',e=>{const a=actionTap;actionTap=null;if(!a||a.id!==e.pointerId||!current||Math.hypot(e.clientX-a.x,e.clientY-a.y)>9)return;const r=a.b.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;e.preventDefault();e.stopPropagation();a.b.click();});
 function selected(){return current?.text.slice(current.lo,current.hi)||''}
 buttonCopy.onclick=async()=>{const value=selected();if(!value.trim())return;clear();const ok=await copy(value);notice(ok?'已复制':'复制失败，请检查浏览器权限')};
 buttonQuote.onclick=()=>{const text=selected();if(!text.trim())return;if(text.length>6000){notice('请选择不超过 6000 字的片段');return}onQuote({text,origin:current.origin,start:current.lo,end:current.hi});clear()};
 function validates(q){if(!q?.origin||typeof q.text!=='string'||!Number.isSafeInteger(q.start)||!Number.isSafeInteger(q.end)||q.start<0||q.end<=q.start)return false;const candidates=[...container.querySelectorAll('.ai-chat__msg--ai > .ai-chat__bubble')].filter(b=>{const o=resolve(b);return o?.sessionId===q.origin.sessionId&&o?.messageId===q.origin.messageId});if(candidates.length!==1)return false;const src=map(candidates[0]);return q.end<=src.text.length&&snap(src,q.start)===q.start&&snap(src,q.end)===q.end&&src.text.slice(q.start,q.end)===q.text;}
 return {clear,hasSelection:()=>!!current,validates};
}

root.NexaAgentSelection=Object.freeze({bindSelection});
})(window);
