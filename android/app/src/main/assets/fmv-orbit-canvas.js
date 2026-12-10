/* Optional Canvas renderer; coordinates are 24 x 24. Host owns lifecycle and progress. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FMVOrbitCanvas=api;})(typeof globalThis!=='undefined'?globalThis:this,function rendererFactory(){
 function paint(ctx,g,style={}){
  const s={dotColor:"#111111",trailColor:"#ffffff",trailStyle:"starlight",trailWidth:.68,arrowColor:"#111111",contrastColor:"#52606d",...style};
  const colors=Array.isArray(s.dotColor)?s.dotColor:[s.dotColor];
  const dotColor=i=>colors[i%colors.length];
  // Nexa local material extension: optional per-dot radial gradient, geometry untouched.
  function dotFill(p){const stops=s.dotGradients?.[p.i];if(s.dotStyle!=='gradient'||!Array.isArray(stops)||stops.length!==3||typeof ctx.createRadialGradient!=='function')return dotColor(p.i);const r=Math.max(.001,p.r),g=ctx.createRadialGradient(p.x-r*.32,p.y-r*.35,r*.04,p.x,p.y,r);g.addColorStop(0,stops[0]);g.addColorStop(.44,stops[1]);g.addColorStop(1,stops[2]);return g;}
  ctx.save();
  function line(a,b,color,alpha,width){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  for(const p of g.dots){if(s.trailStyle==="none")continue;for(let k=1;k<p.trail.length;k++){const a=p.trail[k-1],b=p.trail[k],f=k/(p.trail.length-1),alpha=p.trailOpacity*f*f;
   if(s.trailStyle==="starlight"){line(a,b,s.contrastColor,alpha*.28,s.trailWidth*(.5+f)+.65);line(a,b,s.trailColor,alpha,s.trailWidth*(.35+.65*f));if(k%3===0){ctx.globalAlpha=alpha*.9;ctx.fillStyle=s.trailColor;ctx.beginPath();ctx.arc(b.x,b.y,.18+.2*f,0,Math.PI*2);ctx.fill();}}
   else line(a,b,s.trailColor==="inherit"?dotColor(p.i):s.trailColor,alpha,s.trailWidth);
  }}
  for(const p of g.dots){if(p.opacity<=0)continue;ctx.globalAlpha=p.opacity;ctx.fillStyle=dotFill(p);ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();if(s.dotStyle==="star"){ctx.globalAlpha=p.opacity*.9;ctx.strokeStyle=s.highlightColor||"#fff";ctx.lineWidth=.22;ctx.beginPath();ctx.moveTo(p.x-p.r*.65,p.y);ctx.lineTo(p.x+p.r*.65,p.y);ctx.moveTo(p.x,p.y-p.r*.65);ctx.lineTo(p.x,p.y+p.r*.65);ctx.stroke();}}
  if(g.arrow>0){const a=g.arrow,v=Math.min(1,a*1.7),b=Math.max(0,Math.min(1,(a-.4)/.6));line({x:12,y:7.45},{x:12,y:7.45+8.75*v},s.arrowColor,1,1.2);const l=3.57;if(b>0){const q={x:12-l,y:16.2-l};if(b<=.5)line(q,{x:q.x+2*l*b,y:q.y+2*l*b},s.arrowColor,1,1.2);else{line(q,{x:12,y:16.2},s.arrowColor,1,1.2);line({x:12,y:16.2},{x:12+2*l*(b-.5),y:16.2-2*l*(b-.5)},s.arrowColor,1,1.2);}}}
  ctx.restore();
 }
 return Object.freeze({paint});
});
