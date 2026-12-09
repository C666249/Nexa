/* Study Hub stable client adapted for non-streaming Agent JSON. */
(function(root){'use strict';
const routes=Object.freeze({international:Object.freeze(['https://apihub.agnes-ai.com/v1','https://apihub.agnes-ai.cn/v1']),china:Object.freeze(['https://api.agnes-ai.cn/v1']),deepseek:Object.freeze(['https://api.deepseek.com/v1'])});
const models=['agnes-3.0-flash','agnes-2.0-flash','agnes-2.5-flash'];
function modelFor(name,model){return name==='deepseek'?'deepseek-chat':models.includes(model)?model:models[0];}
function routeList(cfg){const list=routes[cfg.name==='deepseek'?'deepseek':cfg.region==='china'?'china':'international'];return cfg.route==='primary'?[list[0]]:cfg.route==='alternate'&&list.length===2?[list[1],list[0]]:list;}
function httpError(status){const map={400:'请求参数不兼容',401:'API Key 无效或已过期',402:'余额不足或套餐受限',403:'密钥或模型权限不足',404:'接口或模型不可用',408:'服务器超时',422:'模型或参数不受支持',429:'请求限流或额度不足'};return Object.assign(Error('HTTP '+status+' · '+(map[status]||(status>=500?'服务商暂时异常':'请求失败'))),{status});}
async function request(cfg,options={}){
 const key=String(cfg.key||'').trim();if(!key)throw Error('请先配置 API Key');
 const list=routeList(cfg),fetcher=options.fetcher||root.fetch.bind(root);
 for(let i=0;i<list.length;i++){
  if(options.signal?.aborted)throw Error('请求已取消');
  const controller=new AbortController(),cancel=()=>controller.abort();options.signal?.addEventListener('abort',cancel,{once:true});
  let phase='connect',timer;const arm=ms=>{clearTimeout(timer);timer=setTimeout(cancel,ms);};
  try{
   options.onRoute?.(list[i],i>0);arm(options.timeout||18000);
   const response=await fetcher(list[i]+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({model:modelFor(cfg.name,cfg.model),messages:options.messages,max_tokens:options.maxTokens||1800,temperature:.1,stream:false}),signal:controller.signal,cache:'no-store',redirect:'error',credentials:'omit'});
   phase='body';if(!response.ok)throw httpError(response.status);arm(options.idle||45000);
   const data=await response.json();if(data.error)throw Error('服务商返回错误，请检查模型及账户权限');
   const value=data.choices?.[0]?.message?.content;if(typeof value!=='string'||!value.trim())throw Error('服务商未返回正文');
   if(options.signal?.aborted)throw Error('请求已取消');return {text:value,route:list[i],model:modelFor(cfg.name,cfg.model)};
  }catch(e){
   if(options.signal?.aborted)throw Error('请求已取消');
   const network=e?.name==='AbortError'||e?.name==='TypeError';
   if(network&&phase==='connect'&&i+1<list.length)continue;
   if(network)throw Error(phase==='connect'?'网络连接失败或跨域请求被拦截，请检查线路、DNS 或网络':'读取响应中断或超时，请重试');
   throw e;
  }finally{clearTimeout(timer);options.signal?.removeEventListener('abort',cancel);controller.abort();}
 }
 throw Error('无法连接服务商');
}
const api={routes,models,modelFor,routeList,request};if(typeof module==='object'&&module.exports)module.exports=api;else root.NexaAgentClient=api;
})(globalThis);
