/* DOT independent research. Original implementation; no upstream code copied. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DotChatWire = factory();
})(globalThis, function() {
  'use strict';
  const fail = code => Object.assign(new Error(code), {code});
  const validEnd = (reason, count) => {
    if ((count && reason !== 'tool_calls') || (!count && reason !== 'stop')) throw fail('incomplete_turn');
  };
  const validCalls = calls => {
    if (!Array.isArray(calls) || calls.length > 16) throw fail('bad_call_bundle');
    const seen = new Set();
    return calls.map(c => {
      if (typeof c?.id !== 'string' || !c.id.trim() || c.id.length > 256 || seen.has(c.id) ||
          c.type !== 'function' || typeof c.function?.name !== 'string' || !c.function.name ||
          c.function.name.length > 128 || typeof c.function.arguments !== 'string' ||
          c.function.arguments.length > 32000) throw fail('bad_call_bundle');
      seen.add(c.id);
      return {id:c.id, type:'function', function:{name:c.function.name, arguments:c.function.arguments}};
    });
  };
  function turn(message, finish) {
    if (!message || (message.role && message.role !== 'assistant')) throw fail('bad_message');
    const tool_calls = validCalls(message.tool_calls ?? []);
    validEnd(finish, tool_calls.length);
    if (message.content != null && typeof message.content !== 'string') throw fail('bad_message');
    if (message.reasoning_content != null && typeof message.reasoning_content !== 'string') throw fail('bad_message');
    if ((message.content?.length ?? 0) > 64000 || (message.reasoning_content?.length ?? 0) > 256000) throw fail('turn_too_large');
    if (!tool_calls.length && !message.content?.trim()) throw fail('empty_reply');
    return {role:'assistant',content:message.content ?? null,
      ...(message.reasoning_content == null ? {} : {reasoning_content:message.reasoning_content}),
      ...(tool_calls.length ? {tool_calls} : {})};
  }
  function json(data) {
    if (data?.error || data?.choices?.length !== 1 || (data.choices[0].index ?? 0) !== 0) throw fail('bad_response');
    return turn(data.choices[0].message, data.choices[0].finish_reason);
  }
  async function sse(body, signal) {
    const reader = body?.getReader?.();
    if (!reader) throw fail('no_stream_reader');
    const dec = new TextDecoder('utf-8', {fatal:true});
    let buf='', event=[], finish=null, content='', reasoning='', ended=false, size=0;
    const calls = new Map();
    const stop = () => { Promise.resolve(reader.cancel()).catch(()=>{}); };
    signal?.addEventListener('abort', stop, {once:true});
    const guard = () => {if (signal?.aborted) throw fail('cancelled');};
    function packet() {
      if (!event.length) return;
      const raw=event.join('\n'); event=[];
      if (ended) throw fail('trailing_sse');
      if (raw === '[DONE]') {ended=true; return;}
      let p; try {p=JSON.parse(raw);} catch {throw fail('bad_sse');}
      if (p.error || !Array.isArray(p.choices) || p.choices.length > 1) throw fail('bad_sse');
      if (!p.choices.length) return;
      const c=p.choices[0], d=c.delta ?? {};
      if ((c.index ?? 0) !== 0 || finish != null) throw fail('trailing_choice');
      for (const k of ['content','reasoning_content']) if(d[k]!=null && typeof d[k] !== 'string') throw fail('bad_sse');
      content+=d.content??''; reasoning+=d.reasoning_content??'';
      if (d.tool_calls != null && !Array.isArray(d.tool_calls)) throw fail('bad_sse');
      for (const t of d.tool_calls??[]) {
        if (!Number.isInteger(t.index)||t.index<0||t.index>15) throw fail('bad_call_index');
        const x=calls.get(t.index)??{function:{name:'',arguments:''}};
        for (const k of ['type','id']) if (t[k]!=null) {
          if (typeof t[k]!=='string'||(x[k]!=null&&x[k]!==t[k])) throw fail('conflicting_call_id');
          x[k]=t[k];
        }
        for (const k of ['name','arguments']) if (t.function?.[k]!=null) {
          if (typeof t.function[k]!=='string') throw fail('bad_sse');
          x.function[k]+=t.function[k];
        }
        calls.set(t.index,x);
      }
      if (c.finish_reason!=null) finish=c.finish_reason;
    }
    function line(l) {
      l=l.replace(/\r$/,'');
      if (!l) packet();
      else if (l.startsWith('data:')) event.push(l.slice(5).replace(/^ /,''));
    }
    try {
      while(!ended) {
        guard();
        const {value,done}=await reader.read(); guard(); size+=value?.byteLength??0;
        if(size>1024*1024)throw fail('turn_too_large');
        buf+=dec.decode(value,{stream:!done});
        let i; while((i=buf.indexOf('\n'))>=0){line(buf.slice(0,i));buf=buf.slice(i+1);}
        if(done){if(buf)line(buf);packet();break;}
      }
      guard();
      // Require both the semantic finish and the SSE marker. Unknown provider deviations fail closed.
      if(!ended || buf.trim() || event.length) throw fail('incomplete_stream');
      const indexes=[...calls.keys()].sort((a,b)=>a-b);
      if (indexes.some((n,i)=>n!==i)) throw fail('bad_call_index');
      return turn({content:content||null,reasoning_content:reasoning||undefined,
        tool_calls:indexes.map(i=>calls.get(i))},finish);
    } finally {signal?.removeEventListener('abort',stop);stop();}
  }
  const profiles=Object.freeze({
    agnes:Object.freeze({returnReasoning:false, auto:true}),
    deepseekPlain:Object.freeze({returnReasoning:false, thinking:'disabled', auto:false}),
    deepseekThinking:Object.freeze({returnReasoning:true, thinking:'enabled', auto:false})
  });
  function payload(profile,model,messages,tools,stream) {
    if (!Object.values(profiles).includes(profile)) throw fail('unknown_profile');
    const wire=messages.map(m=>{
      const {reasoning_content,...publicFields}=m;
      return profile.returnReasoning&&m.role==='assistant'&&typeof reasoning_content==='string'
        ? {...publicFields,reasoning_content}:publicFields;
    });
    return {model,messages:wire,stream,max_tokens:1800,
      ...(tools.length ? {tools,...(profile.auto ? {tool_choice:'auto'}:{})} : {}),
      ...(profile.thinking ? {thinking:{type:profile.thinking}} : {})};
  }
  async function readJson(body, signal) {
    const reader=body?.getReader?.();
    if (!reader) throw fail('no_stream_reader');
    const dec=new TextDecoder('utf-8',{fatal:true});
    const stop=()=>{Promise.resolve(reader.cancel()).catch(()=>{});};
    signal?.addEventListener('abort',stop,{once:true});
    let size=0, raw='';
    try {
      for (;;) {
        if(signal?.aborted)throw fail('cancelled');
        const {value,done}=await reader.read();
        if(signal?.aborted)throw fail('cancelled');
        size+=value?.byteLength??0;
        if(size>1024*1024)throw fail('turn_too_large');
        raw+=dec.decode(value,{stream:!done});
        if(done)break;
      }
      return json(JSON.parse(raw));
    } finally {signal?.removeEventListener('abort',stop);stop();}
  }
  async function ask({fetcher, endpoint, key, profile, model, messages,tools,stream=true,signal}) {
    if (signal?.aborted) throw fail('cancelled');
    const r=await fetcher(endpoint,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
      body:JSON.stringify(payload(profile,model,messages,tools,stream)),signal});
    if(signal?.aborted)throw fail('cancelled');
    if(!r.ok){const e=fail(r.status===429?'rate_limit':(r.status>=500?'provider_unavailable':'http_error'));e.status=r.status;throw e;}
    return /text\/event-stream/i.test(r.headers.get('content-type')??'') ? sse(r.body,signal) : readJson(r.body,signal);
  }
  return Object.freeze({json,sse,ask,payload,profiles});
});
