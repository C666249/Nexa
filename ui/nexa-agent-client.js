/* Study Hub route handling + real SSE streaming, validated only at completion. */
(function(root){'use strict';
const routes=Object.freeze({international:Object.freeze(['https://apihub.agnes-ai.com/v1','https://apihub.agnes-ai.cn/v1']),china:Object.freeze(['https://api.agnes-ai.cn/v1']),deepseek:Object.freeze(['https://api.deepseek.com/v1'])});
const models=['agnes-3.0-flash','agnes-2.0-flash','agnes-2.5-flash'];
function modelFor(name,model){return name==='deepseek'?(model==='deepseek-flash'?'deepseek-flash':'deepseek-chat'):models.includes(model)?model:models[0];}
function routeList(cfg){const list=routes[cfg.name==='deepseek'?'deepseek':cfg.region==='china'?'china':'international'];return cfg.route==='primary'?[list[0]]:cfg.route==='alternate'&&list.length===2?[list[1],list[0]]:list;}
function httpError(status){const map={400:'请求参数不兼容',401:'API Key 无效或已过期',402:'余额不足或套餐受限',403:'密钥或模型权限不足',404:'接口或模型不可用',408:'服务器超时',422:'模型或参数不受支持',429:'请求限流或额度不足'};return Object.assign(Error('HTTP '+status+' · '+(map[status]||(status>=500?'服务商暂时异常':'请求失败'))),{status});}
function providerMarker(text){
 return /^\s*(?:<\/?think(?:>|\s)|data:\s*(?:\{|\[DONE\])|\[DONE\]\s*$)/i.test(text);
}
// Only unwrap a display value. An inner object can never authorize a tool.
function readableText(value){
 let text=value.trim();
 for(let depth=0;depth<4;depth++){
  if(!text||providerMarker(text)||controlLike(text))return null;
  if(!/^["{]/.test(text))return text;
  let parsed;
  try{parsed=JSON.parse(text);}catch(_){return /^(?:"\s*\{|\{\s*"reply"\s*:)/.test(text)?null:text;}
  if(typeof parsed==='string'){text=parsed.trim();continue;}
  if(parsed&&Object.hasOwn(parsed,'reply')){
   if(Object.keys(parsed).length!==1||typeof parsed.reply!=='string')return null;
   text=parsed.reply.trim();continue;
  }
  return text;
 }
 return null;
}
// Extract only the top-level reply JSON string, never expose tool arguments or partial JSON.
function replyPrefix(raw){
 let s=String(raw).trimStart();const fence=String.fromCharCode(96).repeat(3);if(s.startsWith(fence))s=s.slice(3).replace(/^json\s*/i,'').trimStart();
 const match=s.match(/^\{\s*"reply"\s*:\s*"/);if(!match)return '';
 let encoded='',i=match[0].length;
 for(;i<s.length;i++){const ch=s[i];if(ch==='"')break;if(ch==='\\'){if(i+1>=s.length)break;const e=s[i+1];if(e==='u'){if(i+5>=s.length||!/^[0-9a-f]{4}$/i.test(s.slice(i+2,i+6)))break;encoded+=s.slice(i,i+6);i+=5;}else{if(!'"/\\bfnrt'.includes(e))break;encoded+=ch+e;i++;}}else{if(ch.charCodeAt(0)<32)break;encoded+=ch;}}
 try{let value=JSON.parse('"'+encoded+'"');if(/[\uD800-\uDBFF]$/.test(value))value=value.slice(0,-1);if(/^\s*[{"<]/.test(value)||providerMarker(value)||controlLike(value)||value.trimStart().startsWith(fence))return '';return value;}catch(_){return '';}
}
// Plain text is display-only. Never reinterpret malformed control JSON as an executable command.
function controlLike(value){
 let s=String(value||'').trim();const fence=String.fromCharCode(96).repeat(3);
 for(let i=0;i<4;i++){if(s.startsWith(fence))s=s.slice(3).replace(/^json\s*/i,'').trim();s=s.replace(/^[\uFEFF\u200B]+/,'').trim();try{const parsed=JSON.parse(s);if(typeof parsed==='string'){s=parsed.trim();continue;}if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){if(['tool','args','output','clarify','import_selection'].some(k=>Object.prototype.hasOwnProperty.call(parsed,k)))return true;if(typeof parsed.reply==='string'){s=parsed.reply.trim();continue;}}}catch(_){}break;}
 const flat=s.replace(/^[\s"'“”‘’\x60\\]+/,'').replace(/\\+"/g,'"').replace(/[“”]/g,'"');
 return /^\{\s*["']?\s*(?:tool|args|output|clarify|import_selection)(?:["']|\s|[:：]|$)/i.test(flat)||/^(?:tool|args|output|clarify|import_selection)\s*[:：=]/i.test(flat)||/^\{\s*["']?[\w_]*$/.test(flat);
}
function displayReply(raw,{partial=false}={}){
 const s=String(raw||'').trim(),fence=String.fromCharCode(96).repeat(3);
 if(!s||s.length>30000||controlLike(s))return null;
 if(s.startsWith('{')||s.startsWith('[')||s.startsWith(fence)){
  let body=s;if(body.startsWith(fence))body=body.slice(3).replace(/^json\s*/i,'').trim();
  // Accept only a single reply envelope with a missing final brace, never extra fields.
  const m=body.match(/^\{\s*"reply"\s*:\s*("(?:[^"\\\x00-\x1f]|\\.)*")\s*$/s);
  if(m){try{const reply=readableText(JSON.parse(m[1]));if(reply&&!/^\s*\{/.test(reply)&&!reply.startsWith(fence))return {reply};}catch(_){}}
  if(partial&&/^\{\s*"reply"\s*:\s*"/.test(body)&&!/"\s*,\s*"/.test(body)){
   const prefix=replyPrefix(body);if(prefix.trim())return {reply:prefix.trim(),partial:true};
  }
  return null;
 }
 if(/^(?:tool|args|output|clarify|import_selection)\s*[:=]/i.test(s))return null;
 const reply=readableText(s);return reply?{reply}:null;
}
function decodeBytes(decoder,bytes,stream=false){
 try{return decoder.decode(bytes,{stream});}catch(_){throw Error('服务商响应编码无效，请重试或切换模型');}
}
function checkFinish(reason){
 if(reason==null||reason==='stop')return;
 if(reason==='length')throw Error('模型回复达到长度上限，请缩小请求范围后重试');
 if(reason==='content_filter')throw Error('服务商未提供完整回复，请调整请求');
 throw Error('模型返回了当前协议不支持的结束状态，请重试或切换模型');
}
const MAX_EVENT_CHARS=100000,MAX_JSON_BYTES=1024*1024,MAX_STREAM_BYTES=8*1024*1024;
function abortable(run,signal){
 if(!signal)return Promise.resolve().then(run);
 const cancelled=()=>Object.assign(Error('请求已取消'),{name:'AbortError'});
 if(signal.aborted)return Promise.reject(cancelled());
 return new Promise((resolve,reject)=>{
  const abort=()=>{clean();reject(cancelled());},clean=()=>signal.removeEventListener('abort',abort);
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve().then(()=>{if(signal.aborted)throw cancelled();return run();}).then(
   value=>{clean();resolve(value);},error=>{clean();reject(error);}
  );
 });
}
function cancelQuietly(target){
 try{Promise.resolve(target?.cancel?.()).catch(()=>{});}catch(_){}
}
async function readJson(response,signal){
 const decoder=new TextDecoder('utf-8',{fatal:true}),reader=response.body?.getReader?.();let raw='',size=0;
 if(!reader){
  // Old hosts may expose only arrayBuffer or json; still enforce a size cap before parsing bytes.
  if(!response.arrayBuffer)return abortable(()=>response.json(),signal);
  const bytes=await abortable(()=>response.arrayBuffer(),signal);
  if(bytes.byteLength>MAX_JSON_BYTES)throw Error('服务商 JSON 响应过大');
  return JSON.parse(decodeBytes(decoder,bytes));
 }
 try{
  while(true){
   const part=await abortable(()=>reader.read(),signal);
   size+=part.value?.byteLength||0;
   if(size>MAX_JSON_BYTES)throw Error('服务商 JSON 响应过大');
   raw+=decodeBytes(decoder,part.value,!part.done);
   if(part.done)return JSON.parse(raw);
  }
 }finally{cancelQuietly(reader);}
}
async function decodeStream(response,options,arm){
 if(!response.body?.getReader)throw Error('当前 WebView 不支持流式读取');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 const signal=options.transportSignal||options.signal;
 let buffer='',event=[],eventLength=0,wire=0,text='',done=false,stopped=false;
 function dispatch(){if(!event.length)return;const data=event.join('\n');event=[];eventLength=0;if(data==='[DONE]'){done=true;return;}
  let packet;try{packet=JSON.parse(data);}catch(_){throw Error('流式响应事件格式无效');}
  if(!packet||typeof packet!=='object'||Array.isArray(packet))throw Error('流式响应事件格式无效');
  if(packet.error)throw Error('服务商流式响应错误');
  const choice=packet.choices?.[0],delta=choice?.delta?.content;
  checkFinish(choice?.finish_reason);
  if(stopped&&delta)throw Error('流式响应在结束后仍包含正文');
  if(choice?.finish_reason==='stop')stopped=true;
  if(typeof delta==='string'&&delta){text+=delta;if(text.length>30000)throw Error('模型回复超过长度限制');options.onDelta?.(text);}
  else if(typeof choice?.delta?.reasoning_content==='string')options.onPhase?.('reasoning');
 }
 function line(s){
  if(s.length>MAX_EVENT_CHARS)throw Error('流式事件过大');
  if(!s){dispatch();return;}
  if(s.startsWith('data:')){
   eventLength+=s.length+1;if(eventLength>MAX_EVENT_CHARS)throw Error('流式事件过大');
   event.push(s.slice(5).replace(/^ /,''));
  }
 }
 try{
  while(!done){
   const part=await abortable(()=>reader.read(),signal);
   arm(options.idle||45000);wire+=part.value?.byteLength||0;
   if(wire>MAX_STREAM_BYTES)throw Error('流式响应过大');
   buffer+=decodeBytes(decoder,part.value,!part.done);
   // Defer a trailing CR until the next chunk or EOF to avoid creating a phantom line on split CRLF.
   const breaks=/\r\n|\n|\r(?!$)/g;let m,last=0;
   while(!done&&(m=breaks.exec(buffer))){line(buffer.slice(last,m.index));last=breaks.lastIndex;}
   buffer=buffer.slice(last);
   if(!done&&buffer.length>MAX_EVENT_CHARS)throw Error('流式事件过大');
   if(part.done&&!done){
    if(buffer)line(buffer.replace(/\r$/,''));
    dispatch();if(!done&&!stopped)throw Error('流式响应在完成前中断，请重试');break;
   }
  }
 }finally{cancelQuietly(reader);}
 return text;
}
async function request(cfg,options={}){
 const key=String(cfg.key||'').trim();if(!key)throw Error('请先配置 API Key');
 const list=routeList(cfg),fetcher=options.fetcher||root.fetch.bind(root);
 const expires=Date.now()+(Number.isFinite(options.totalTimeout)&&options.totalTimeout>0?Math.min(options.totalTimeout,150000):150000);
 for(let i=0;i<list.length;i++){
  if(options.signal?.aborted)throw Error('请求已取消');
  if(Date.now()>=expires)throw Error('请求超过总时间，请缩小任务范围后重试');
  const controller=new AbortController(),cancel=()=>controller.abort();options.signal?.addEventListener('abort',cancel,{once:true});
  let phase='connect',timer,expired=false;const arm=ms=>{clearTimeout(timer);timer=setTimeout(cancel,ms);};
  const deadline=setTimeout(()=>{expired=true;cancel();},Math.max(1,expires-Date.now()));
  try{
   options.onRoute?.(list[i],i>0);arm(options.timeout||18000);
   let stream=!!options.stream;
   const send=()=>abortable(()=>fetcher(list[i]+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({model:modelFor(cfg.name,cfg.model),messages:options.messages,max_tokens:options.maxTokens||1800,temperature:.1,stream}),signal:controller.signal,cache:'no-store',redirect:'error',credentials:'omit'}),controller.signal);
   let response=await send();
   // A provider may reject streaming explicitly. No local tools have executed at this point.
   if(stream&&[400,415,422].includes(response.status)){cancelQuietly(response.body);stream=false;options.onPhase?.('fallback');arm(options.timeout||18000);response=await send();}
   phase='body';if(!response.ok)throw httpError(response.status);options.onPhase?.('response');arm(options.idle||45000);
   let value;
   if(stream&&/text\/event-stream/i.test(response.headers?.get?.('content-type')||'')){value=await decodeStream(response,{...options,transportSignal:controller.signal},arm);}
   else{
    let data;
    try{data=await readJson(response,controller.signal);}
    catch(e){if(e instanceof SyntaxError)throw Error('服务商返回了无效的响应格式，请重试或切换线路');throw e;}
    if(data?.error)throw Error('服务商返回错误，请检查模型及账户权限');
    const choice=data?.choices?.[0];checkFinish(choice?.finish_reason);value=choice?.message?.content;
   }
   if(typeof value!=='string'||!value.trim())throw Error('服务商未返回正文');
   if(options.signal?.aborted)throw Error('请求已取消');if(expired||Date.now()>=expires)throw Error('请求超过总时间，请缩小任务范围后重试');
   if(controller.signal.aborted)throw Object.assign(Error('响应超时'),{name:'AbortError'});
   return {text:value,route:list[i],model:modelFor(cfg.name,cfg.model)};
  }catch(e){
   if(options.signal?.aborted)throw Error('请求已取消');
   if(expired||Date.now()>=expires)throw Error('请求超过总时间，请缩小任务范围后重试');
   const network=e?.name==='AbortError'||e?.name==='TypeError';
   if(network&&phase==='connect'&&i+1<list.length)continue;
   if(network)throw Error(phase==='connect'?'网络连接失败或跨域请求被拦截，请检查线路、DNS 或网络':'读取响应中断或超时，请重试');
   throw e;
  }finally{clearTimeout(timer);clearTimeout(deadline);options.signal?.removeEventListener('abort',cancel);controller.abort();}
 }
 throw Error('无法连接服务商');
}
const api={routes,models,modelFor,routeList,request,replyPrefix,displayReply,readableText,decodeStream,controlLike};if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaAgentClient=api;
})(globalThis);
