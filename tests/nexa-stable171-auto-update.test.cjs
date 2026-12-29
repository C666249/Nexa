const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const u=fs.readFileSync('android/app/src/main/java/com/nexa/app/NexaStableUpdater.kt','utf8');
const m=fs.readFileSync('android/app/src/main/java/com/nexa/app/MainActivity.kt','utf8');
test('silent valid foreground check never downloads or toasts on current/failed version',()=>{
 const auto=u.slice(u.indexOf('internal fun checkAutomatically'),u.indexOf('fun check(activity'));
 assert.match(auto,/thread\(name = "NexaStableAutoCheck"\)/);
 assert.match(auto,/getOrNull\(\) \?: return@thread/);
 assert.match(auto,/checked\.release\.code <= checked\.installed/);
 assert.doesNotMatch(auto,/toast\(|download\(|cleanOldApks\(/);
 assert.match(auto,/ticket == generation/);
 assert.match(m,/override fun onStart\(\)/);
 assert.match(m,/override fun onStop\(\)/);
 assert.match(m,/updateVisitConsumed = true/);
 assert.match(m,/updateVisit == visit/);
 assert.match(m,/!updateResumed \|\| !hasWindowFocus\(\)/);
});
test('manual check and release verification retain original safe path and truthful metadata',()=>{
 assert.match(u,/activity\.consumeUpdateVisit\(\)/);
 assert.match(u,/signer\(current\) != pin/);
 assert.match(u,/certificateSha256"\) != pin/);
 assert.match(u,/apkDigest\(file\) != release\.sha/);
 assert.match(u,/next\.versionName != release\.name/);
 assert.match(u,/release\.notes\.ifBlank/);
 assert.match(u,/ApplicationInfo\.FLAG_DEBUGGABLE/);
 assert.match(fs.readFileSync('.github/scripts/stable-release.py','utf8'),/releaseNotes=release_notes/);
 assert.match(fs.readFileSync('.github/workflows/publish-stable.yml','utf8'),/57ad983bf70aec4d668d2a0e6f7ea850afd0f0724f021f926372bf27b28eeddb/);
});

test('release manifest accepts real version notes and blocks missing notes starting with 171',()=>{
 const path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'nexa171-manifest-'));
 const script=path.resolve('.github/scripts/stable-release.py');
 const pin='57ad983bf70aec4d668d2a0e6f7ea850afd0f0724f021f926372bf27b28eeddb';
 const env={...process.env,RELEASE_PACKAGE:'com.nexa.app',RELEASE_APP:'Nexa',RELEASE_SLUG:'nexa',GITHUB_REPOSITORY:'C666249/Nexa',GITHUB_SHA:'a'.repeat(40),GITHUB_REF:'refs/heads/stable',SIGNER_SHA256:pin,BASE_VERSION_CODE:'44'};
 try{
  const out=path.join(base,'stable-out');fs.mkdirSync(out);fs.mkdirSync(path.join(base,'release-notes'));
  function run(code,notes){
   fs.writeFileSync(path.join(out,'signer.txt'),'Signer #1 certificate SHA-256 digest: '+pin+'\n');
   fs.writeFileSync(path.join(out,'badging.txt'),"package: name='com.nexa.app' versionCode='"+code+"' versionName='1.0."+code+"'\n");
   fs.writeFileSync(path.join(out,'signed.apk'),'synthetic artifact for manifest validation');
   if(notes!==null)fs.writeFileSync(path.join(base,'release-notes',code+'.md'),notes);
   return cp.spawnSync('python3',[script],{cwd:base,env,encoding:'utf8'});
  }
  assert.equal(run(170,null).status,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out,'stable-update.json'),'utf8')).releaseNotes,'');
  assert.notEqual(run(171,null).status,0);
  assert.equal(run(171,'真实更新内容').status,0);
  const result=JSON.parse(fs.readFileSync(path.join(out,'stable-update.json'),'utf8'));
  assert.equal(result.releaseNotes,'真实更新内容');
  assert.equal(result.versionCode,171);assert.equal(result.certificateSha256,pin);
  assert.equal(result.apkUrl,'https://github.com/C666249/Nexa/releases/download/nexa-stable-171/Nexa-Stable-171.apk');
 }finally{fs.rmSync(base,{recursive:true,force:true})}
});
