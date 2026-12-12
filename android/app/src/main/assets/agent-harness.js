/* Browser-only Chat Completions adapter and bounded tool loop. No app storage or DOM. */
(function(root){
 'use strict';
 const error=(code,message,extra)=>Object.assign(Error(message),{code,...extra});
 const invalid=()=>error('protocol','工具响应不完整或格式无效');
 const cancelled=()=>error('cancelled','请求已取消');
 const check=signal=>{if(signal?.aborted)throw cancelled();};
 const exhausted=()=>error('budget','本轮时间、请求或上下文已达上限，未继续执行');
 function budget({ttl=180000,maxRequests=10,maxChars=150000,clock=()=>performance.now()}={}){
  const end=clock()+ttl;
  let requests=0;
  const remaining=()=>{const left=end-clock();if(left<=0)throw exhausted();return left;};
  return {remaining,get requests(){return requests;},charge(length){
   remaining();
   if(requests>=maxRequests||length>maxChars)throw exhausted();
   requests++;
  }};
 }
 // A stalled bridge may ignore abort. Detach its late resolution from this turn.
 function bounded(promise,signal){
  return new Promise((resolve,reject)=>{
   const abort=()=>reject(cancelled());
   if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
   Promise.resolve(promise).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
 }
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 function fields(v,s,path=''){
  const fail=(code,field)=>{throw error(code,'参数校验失败：'+field,{field});};
  const types=[].concat(s.type);
  if(v===null&&types.includes('null'))return;
  const type=types[0];
  if(!(type==='integer'?Number.isSafeInteger(v):type==='array'?Array.isArray(v):type==='object'?object(v):typeof v===type))fail('type',path||'$');
  if(type==='object'){
   for(const k of Object.keys(v))if(!Object.hasOwn(s.properties,k))fail('unknown_parameter',path+k);
   for(const k of s.required||[])if(!Object.hasOwn(v,k))fail('required',path+k);
   for(const [k,x] of Object.entries(v))fields(x,s.properties[k],path+k+(s.properties[k].type==='object'?'.':''));
  }else if(type==='array'){
   if(v.length<s.minItems||v.length>s.maxItems)fail('range',path);
   v.forEach((x,i)=>fields(x,s.items,path+'['+i+']'+(s.items.type==='object'?'.':'')));
  }else if(v<s.minimum||v>s.maximum||v.length>s.maxLength||s.enum&&!s.enum.includes(v))fail('range',path);
 }
 function validate(registry,call){
  const tool=registry.find(t=>t.name===call.function.name);
  if(!tool)throw error('unknown_tool','未知工具',{available:registry.map(t=>t.name)});
  let args;
  try{args=JSON.parse(call.function.arguments);}catch(_){throw error('invalid_json','参数必须是 JSON 对象');}
  fields(args,tool.parameters);
  return {tool,args:tool.normalize?tool.normalize(args):args};
 }

 // Assemble fragments by index, never by arrival order. No execution until finish.
 function collector(cfg,event){
  let text='',reason='',finish=null;
  const calls=new Map();
  function add(packet,stream){
   if(!object(packet)||packet.error||!Array.isArray(packet.choices))throw invalid();
   if(Number.isSafeInteger(packet.usage?.total_tokens)&&packet.usage.total_tokens>=0)event({type:'usage',tokens:packet.usage.total_tokens});
   if(!packet.choices.length&&packet.usage)return;
   const choice=packet.choices[0],d=stream?choice?.delta:choice?.message;
   if(packet.choices.length!==1||!object(d)||choice.index!=null&&choice.index!==0||finish!==null)throw invalid();
   if(d.role!=null&&d.role!=='assistant'||d.function_call||d.refusal)throw invalid();
   if(d.reasoning_content!=null){
    if(typeof d.reasoning_content!=='string')throw invalid();
    if(cfg.reasoning)reason+=d.reasoning_content;
    if(reason.length>64000)throw invalid();
    event({type:'reasoning'});
   }
   if(d.content!=null){
    if(typeof d.content!=='string')throw invalid();
    text+=d.content;if(text.length>30000)throw invalid();
    event({type:'content',length:text.length});
   }
   if(d.tool_calls!=null){
    if(!Array.isArray(d.tool_calls))throw invalid();
    for(const [i,part] of d.tool_calls.entries()){
     const index=stream?part?.index:i;
     if(!Number.isInteger(index)||index<0||index>=12||!object(part)||part.type!=null&&part.type!=='function'||part.function!=null&&!object(part.function))throw invalid();
     const c=calls.get(index)||{id:'',function:{name:'',arguments:''}};
     if(part.type==='function')c.type=part.type;
     if(part.id!=null){
      if(typeof part.id!=='string'||c.id&&part.id!==c.id)throw invalid();
      c.id=part.id;
     }
     for(const key of ['name','arguments']){
      const v=part.function?.[key];if(v==null)continue;
      if(typeof v!=='string')throw invalid();
      c.function[key]+=v;
     }
     if(c.id.length>256||c.function.name.length>128||c.function.arguments.length>30000)throw invalid();
     calls.set(index,c);
    }
   }
   if(choice.finish_reason!=null)finish=choice.finish_reason;
  }
  function result(){
   if(finish==='length'||finish==='content_filter')throw error(finish,'服务商未提供完整回复');
   if(finish!==(calls.size?'tool_calls':'stop')||!calls.size&&!text.trim())throw invalid();
   const ids=new Set(),ordered=[];
   for(let i=0;i<calls.size;i++){
    const c=calls.get(i);
    if(!c?.id.trim()||ids.has(c.id)||c.type!=='function'||!c.function.name.trim())throw invalid();
    ids.add(c.id);ordered.push(c);
   }
   return {role:'assistant',content:text||null,...(reason?{reasoning_content:reason}:{}),...(ordered.length?{tool_calls:ordered}:{})};
  }
  return {add,result};
 }
 async function decode(response,cfg,event,arm,signal){
  const stream=/text\/event-stream/i.test(response.headers.get('content-type')||'');
  const c=collector(cfg,event),reader=response.body?.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  if(!reader)throw invalid();
  let buffer='',lines=[],done=false,size=0;
  function dispatch(){
   if(!lines.length)return;
   const data=lines.join('\n');lines=[];
   if(data.trim()==='[DONE]'){done=true;return;}
   c.add(JSON.parse(data),true);
  }
  function line(s){
   if(!s)dispatch();
   else if(s.startsWith('data:'))lines.push(s.slice(5).replace(/^ /,''));
  }
  const stop=()=>{reader.cancel().catch(()=>{});};
  signal.addEventListener('abort',stop,{once:true});
  try{
   while(!done){
    check(signal);
    const part=await reader.read();check(signal);
    size+=part.value?.length||0;if(size>1500000)throw invalid();
    buffer+=decoder.decode(part.value,{stream:!part.done});
    arm();
    if(stream){
     const batch=buffer.split(/\r?\n/);buffer=batch.pop();
     for(const s of batch){if(done&&s.trim())throw invalid();line(s);}
     if(done&&buffer.trim())throw invalid();
    }
    if(part.done){
     if(stream){if(buffer)line(buffer);dispatch();}else c.add(JSON.parse(buffer),false);
     break;
    }
   }
   if(stream&&!done)throw invalid();
   return c.result();
  }catch(e){if(e instanceof SyntaxError||e instanceof TypeError)throw invalid();throw e;}
  finally{signal.removeEventListener('abort',stop);stop();}
 }
 async function request(cfg,options){
  const {signal,event=()=>{},fetcher=root.fetch.bind(root),messages,tools}=options;
  if(!cfg.key)throw error('auth','请先配置 API Key');
  const account=options.account||budget(options),left=account.remaining();
  const controller=new AbortController(),abort=()=>controller.abort();
  check(signal);signal?.addEventListener('abort',abort,{once:true});
  let idle;
  const arm=()=>{clearTimeout(idle);idle=setTimeout(abort,cfg.idle||45000);};
  const limit=cfg.deadline||120000;
  let expired=false;
  const deadline=setTimeout(()=>{expired=left<=limit;abort();},Math.min(left,limit));
  try{
   for(const stream of options.exact?[true]:[true,false]){
    check(signal);check(controller.signal);arm();
    const body=JSON.stringify({model:cfg.model,messages,tools,tool_choice:'auto',max_tokens:options.maxTokens||4000,stream,...cfg.fields});
    account.charge(body.length);
    const response=await bounded(fetcher(cfg.url,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:controller.signal,
     headers:{'Content-Type':'application/json',Authorization:'Bearer '+cfg.key},
     body}),controller.signal);
    check(controller.signal);
    if(response.ok){
     const value=await bounded(decode(response,cfg,event,arm,controller.signal),controller.signal);
     check(controller.signal);account.remaining();return value;
    }
    response.body?.cancel().catch(()=>{});
    const status=response.status;
    if(!options.exact&&stream&&[400,415,422].includes(status)){event({type:'non_stream'});continue;}
    const code=status===429?'rate_limit':status===408?'timeout':[400,415,422].includes(status)?'unsupported':status===401||status===403?'auth':status>=500?'unavailable':'http';
    throw error(code,'HTTP '+status+' · '+(code==='rate_limit'?'请求限流，请稍后再试':'服务商拒绝请求'),{status});
   }
  }catch(e){
   check(signal);
   if(expired)throw exhausted();
   if(controller.signal.aborted)throw error('timeout','等待服务商超时');
   if(e instanceof TypeError)throw error('network','网络请求失败');
   throw e;
  }finally{clearTimeout(idle);clearTimeout(deadline);signal?.removeEventListener('abort',abort);abort();}
 }

 async function run(options){
  const {registry,signal,event=()=>{},maxRounds=8,maxTools=16}=options;
  const account=options.account||budget(options);
  const tools=registry.map(({name,description,parameters})=>({type:'function',function:{name,description,parameters}}));
  const messages=options.messages.slice(),repeats=new Map();
  let count=0,corrections=0,retried=false;
  for(let round=1;round<=maxRounds;round++){
   check(signal);event({type:'request',round});
   let message;
   try{message=await request(options.cfg,{...options,messages,tools,account});}
   catch(e){
    check(signal);
    if(['protocol','timeout','network','unavailable'].includes(e.code)&&round<maxRounds&&!retried){
     retried=true;
     event({type:'retry',code:e.code});continue;
    }
    throw e;
   }
   check(signal);
   messages.push(message);
   if(!message.tool_calls){
    const feedback=options.review?.(message.content);
    if(!feedback)return {state:'answer',text:message.content,round,count};
    if(corrections++>=2)return {state:'unverified',round,count};
    messages.push({role:'user',content:feedback});continue;
   }
   if(count+message.tool_calls.length>maxTools)return {state:'budget',round,count};
   for(const call of message.tool_calls){
    check(signal);account.remaining();count++;
    const name=call.function.name;
    let prepared,result;
    try{prepared=validate(registry,call);}
    catch(e){
     const schema=registry.find(t=>t.name===name)?.parameters;
     result={ok:false,code:e.code||'invalid_parameter',field:e.field,message:e.message,schema,available:e.available};
    }
    const key=name+':'+JSON.stringify(prepared?.args??[result.code,result.field]);
    const repeat=(repeats.get(key)||0)+1;
    if(repeat>2)return {state:'stalled',round,count};
    repeats.set(key,repeat);
    if(prepared){
     const {tool,args}=prepared;
     event({type:'tool_start',name,id:call.id});
     try{
      result=await tool.execute(args,{signal,id:call.id,account});
      check(signal);
      if(!object(result)||typeof result.ok!=='boolean')throw error('unknown','缺少工具回执');
      if(result.total===0&&result.ok)result={...result,code:'empty'};
     }catch(e){
      check(signal);
      if(e.cancelled||e.code==='cancelled')throw cancelled();
      if(e.code==='budget'||tool.access!=='read'&&!e.recoverable)throw e;
      result={ok:false,code:e.code||'local_failure',message:e.message};
     }
    }
    if(!result.ok&&prepared)result={...result,schema:prepared.tool.parameters};
    if(!result.ok&&result.code==='invalid_json')call.function.arguments='{}';
    const content=JSON.stringify(result);
    if(content.length>48000)throw error('overflow','工具结果过大');
    messages.push({role:'tool',tool_call_id:call.id,content});
    event({type:'tool_result',name,id:call.id,ok:result.ok,code:result.code});
    if(result.terminal)return {state:result.terminal,round,count};
    if(result.ok&&prepared?.tool.access==='write')repeats.clear();
   }
  }
  return {state:'budget',round:maxRounds,count};
 }
 // No access to application tools or conversation data, exactly two wire requests.
 async function probe(cfg,{signal,fetcher,progress=()=>{}}={}){
  const tool={name:'probe_receipt',description:'读取一次性联调回执，无业务权限。',
   parameters:{type:'object',properties:{},required:[],additionalProperties:false}};
  const tools=[{type:'function',function:tool}],account=budget({ttl:90000,maxRequests:2});
  const messages=[{role:'user',content:'请先调用一次 probe_receipt，参数为空对象。收到工具结果后，只原样返回 receipt 字段的字符串，无引号或解释。'}];
  const usage=[];
  async function step(n){
   progress(n);
   return request(cfg,{account,signal,fetcher,tools,messages,exact:true,maxTokens:256,
    event:e=>{if(e.type==='usage')usage[n-1]=e.tokens;}});
  }
  const first=await step(1);
  if(first.tool_calls?.length!==1)throw error('probe_call','未收到单个工具调用');
  const call=first.tool_calls[0];
  validate([tool],call);check(signal);
  const receipt=Array.from(root.crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
  messages.push(first,{role:'tool',tool_call_id:call.id,content:JSON.stringify({receipt})});
  const last=await step(2);check(signal);
  if(last.tool_calls||last.content?.trim()!==receipt)throw error('probe_echo','第二轮未正确使用工具回执');
  return {ok:true,requests:account.requests,tokens:usage[0]!=null&&usage[1]!=null?usage[0]+usage[1]:null};
 }
 const api={run,request,validate,budget,probe};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AgentHarness=api;
})(globalThis);
