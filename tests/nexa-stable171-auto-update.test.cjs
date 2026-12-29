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
