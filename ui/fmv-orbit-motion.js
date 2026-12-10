/* FMV-ORBIT-MOTION-001 v1.0.0 | dependency-free pure geometry */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FMVOrbit=api;})(typeof globalThis!=='undefined'?globalThis:this,function factory(){
 const T=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),wrap=x=>((x%1)+1)%1,smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
 const rx=(p,a)=>[p[0],p[1]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.sin(a)+p[2]*Math.cos(a)],ry=(p,a)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)],rz=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];
 const modes=Object.freeze({precession:Object.freeze({count:3,period:9600}),circle3:Object.freeze({count:3,period:2400}),circle5:Object.freeze({count:5,period:3000})});
 const defaults=Object.freeze({mode:"precession",yaw:35*T/360,pitch:.53,depth:.65,radius:1,point:1,trailLength:.035,trailSamples:12,trailOpacity:.8,direction:1});
 function position(mode,t,i){
  if(!modes[mode])throw Error("Unknown orbit mode");
  t=wrap(t);
  if(mode==="precession"){const a=T*(t*3+i/3+.075),c=Math.cos(a),s=Math.sin(a);return rz(ry(i===0?[c,s,0]:i===1?[0,c,s]:[s,0,c],T*t),.42*Math.sin(T*t));}
  const a=-T*(t+i/modes[mode].count)+Math.PI/2;return [Math.cos(a),Math.sin(a),0];
 }
 function frame(phase,morph=0,options={}){
  const o={...defaults,...options},mode=o.mode,n=modes[mode]?.count;if(!n)throw Error("Unknown orbit mode");
  phase=wrap(phase);const gather=smooth(morph/.68),remain=1-gather,arrow=smooth((morph-.48)/.52);
  const depth=clamp(o.depth),samples=Math.max(2,Math.min(32,Math.round(o.trailSamples))),length=Math.max(0,Math.min(.16,o.trailLength));
  function sample(t,i){const v=rx(ry(position(mode,t,i),o.yaw),o.pitch),z=clamp(.5+.5*v[2]),factor=1/(1-.27*depth*v[2]);return {x:12+v[0]*factor*6.5*o.radius*remain,y:12-v[1]*factor*6.5*o.radius*remain,depth:z};}
  const dots=Array.from({length:n},(_,i)=>{const p=sample(phase,i),z=p.depth,trail=Array.from({length:samples},(_,k)=>sample(phase-o.direction*length*(1-k/(samples-1)),i));return {i,...p,r:(mode==="circle5"?.98:1.104)*o.point*(1+depth*(z-.5)*.88)*(1-.38*gather),opacity:(1-depth*.62*(1-z))*remain,trail,trailOpacity:clamp(o.trailOpacity)*remain};}).sort((a,b)=>a.depth-b.depth||a.i-b.i);
  return {dots,arrow};
 }
 return Object.freeze({modes,defaults,position,frame,smooth});
});
