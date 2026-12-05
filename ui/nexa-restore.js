/* Runs before the legacy app reads or normalizes localStorage. Native staging is restartable. */
(function(){
 if(typeof AndroidBridge==='undefined'||!AndroidBridge.pendingNexaBackup)return;
 const raw=AndroidBridge.pendingNexaBackup();if(!raw)return;
 try{
  const pending=JSON.parse(raw);if(pending.error)throw Error(pending.error);
  try { NexaBackup.validate(pending.web); }
  catch(validationError){
   // No web writes yet, and pending() has already rolled back any interrupted native commit.
   // Release this failed staging transaction so the next import does not get stuck.
   const cancelled=AndroidBridge.cancelNexaBackup();
   if(cancelled!=='ok')throw Error(validationError.message+'；'+cancelled);
   throw validationError;
  }
  // A previously interrupted transaction may have written a subset of these exact values.
  const keys=new Set([...Object.keys(pending.before),...Object.keys(pending.web)]);
  for(const key of keys){const value=localStorage.getItem(key);if(value!==null&&value!==pending.before[key]&&value!==pending.web[key])throw Error('恢复期间数据发生变化，已停止覆盖');}
  try{NexaBackup.restore(localStorage,pending.web);}
  catch(error){
   const message=error.name==='QuotaExceededError'?'网页数据超过当前存储容量':error.message;
   // An interrupted import can already own partial values. Keep its journal unless the original is intact.
   if([...keys].every(key=>localStorage.getItem(key)===(pending.before[key]??null))){
    const cancelled=AndroidBridge.cancelNexaBackup();
    if(cancelled!=='ok')throw Error(message+'；'+cancelled);
   }
   throw Error(message);
  }
  const status=AndroidBridge.commitNexaBackup();
  if(status!=='ok'){
   for(const key of Object.keys(pending.web))if(!(key in pending.before))localStorage.removeItem(key);
   NexaBackup.restore(localStorage,pending.before);throw Error(status);
  }
  window.nexaRestoreMessage='完整恢复成功，旧 To-Do 数据未删除。请检查附件并避免两边重复提醒。';
 }catch(e){window.nexaRestoreMessage='恢复未完成：'+e.message+'。请保留备份，不要清除应用数据。';}
 if(AndroidBridge.finishNexaRestore)AndroidBridge.finishNexaRestore();
})();
