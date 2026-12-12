/* DOT independent research; local synthetic tasks only. */
(function() {
  'use strict';
  const W=globalThis.DotChatWire, R=globalThis.DotAgentRuntime;
  const panel=document.getElementById('panel'), output=document.getElementById('result');
  const origin='dot-research-fixture:', runId='run-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const get=async k=>JSON.parse(localStorage.getItem(origin+runId+':'+k)||'null');
  const put=async(k,v)=>localStorage.setItem(origin+runId+':'+k,JSON.stringify(v));
  const journal={get:(t,g)=>get(t+':journal:'+g),set:(t,g,v)=>put(t+':journal:'+g,v)};
  const text=(tag,msg)=>{const x=document.createElement(tag);x.textContent=msg;panel.append(x);return x;};
  const button=(msg,action)=>{const x=text('button',msg);x.type='button';x.onclick=action;return x;};
  const fields={id:{type:'string'},title:{type:'string'},minute:{type:'integer'}};
  const tools=R.registry([
    {name:'create_todo',kind:'write',description:'建立模拟待办',fields:{id:fields.id,title:fields.title},
      run:async a=>{await put('todo:'+a.id,a);return {stored:true};},
      verify:async a=>({verified:(await get('todo:'+a.id))?.title===a.title})},
    {name:'set_reminder',kind:'write',description:'登记模拟提醒',fields:{id:fields.id,minute:fields.minute},
      run:async a=>{if(!await get('todo:'+a.id))throw Error('no target');await put('alarm:'+a.id,{...a,simulatedAck:true});},
      verify:async a=>{const d=await get('alarm:'+a.id);return {verified:d?.minute===a.minute&&d.simulatedAck};}}
  ]);
  const readouts=[];
  const request=e=>{if(e.type==='effect'&&e.state==='verified')readouts.push(e.id);};
  function makeTask(minute) {
    const effects=['精读','计时','复盘'].flatMap((title,i)=>[
      {id:'todo-'+i,tool:'create_todo',args:{id:String(i),title}},
      {id:'alarm-'+i,tool:'set_reminder',args:{id:String(i),minute},after:['todo-'+i]}]);
    return {id:'browser-training',mode:'action',text:'创建三条练习记录，并在所选时段提醒（合成数据）。',effects,allowed:['create_todo','set_reminder']};
  }
  const active=new AbortController();
  async function runFixture(task) {
    let n=0;
    return R.run({task,tools,journal,signal:active.signal,emit:request,ask:({messages,tools,signal})=>W.ask({
      endpoint:'https://fixture.invalid',key:'fixture',model:'fixture',profile:W.profiles.agnes,messages,tools,signal,
      fetcher:async()=>{
        const effects=task.effects.slice(n*2,n*2+2);n++;
        const tool_calls=effects.map((e,i)=>({id:'fixture-'+n+'-'+i,type:'function',function:{name:e.tool,arguments:JSON.stringify(e.args)}}));
        return Response.json({choices:[{index:0,finish_reason:'tool_calls',message:{tool_calls,content:null}}]});
      }
    })});
  }
  const assert=(b,s)=>{if(!b)throw Error(s);};
  async function choose(minute,smoke=false) {
    panel.replaceChildren();
    const task=makeTask(minute), selected=minute/60+':00';
    const gate=await runFixture(task);
    assert(gate.status==='waiting_confirmation','gate');
    text('h2','确认：三条待办，每晚 '+selected+' 提醒');
    for (const t of task.effects.filter(x=>x.tool==='create_todo'))text('p',t.args.title);
    const completion=new Promise((resolve,reject)=>{
      button('确认并执行模拟任务',async()=>{
        panel.replaceChildren();text('p','执行中…');
        try{
          const result=await runFixture({...task,approvedScope:gate.scope});
          panel.replaceChildren();text('h2',result.status==='verified_complete'?'3 条待办、3 个模拟提醒已核验':'未全部核验');
          text('pre',result.goals.map(g=>g.id+': '+g.state).join('\n'));
          output.textContent='选择时段：'+selected;
          resolve(result);
        }catch(e){reject(e);}
      });
      button('取消',()=>{active.abort();panel.replaceChildren();output.textContent='已取消，未写入。';resolve(null);});
    });
    if(smoke){
      assert(!await get('todo:0'),'before approval');
      panel.querySelector('button').click();
      const x=await completion;
      assert(x?.status==='verified_complete'&&readouts.length===6,'verified count');
      assert((await get('alarm:2'))?.minute===minute,'selected time forwarded');
      document.body.dataset.smoke='pass';
    }else await completion;
  }
  const fail=e=>{output.textContent=String(e?.message??e);document.body.dataset.smoke='fail';};
  text('h2','先选提醒时段');button('晚上 8:00',()=>choose(1200).catch(fail));button('晚上 9:00',()=>choose(1260).catch(fail));
  if(new URLSearchParams(location.search).has('smoke')){
    // Native click on the visible second choice; button binds resulting consent and fixture.
    const b=panel.querySelectorAll('button')[1];
    b.onclick=()=>choose(1260,true).catch(fail);b.click();
  }
})();
