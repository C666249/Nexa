const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const load = name => fs.readFileSync(require('node:path').join(__dirname, '..', name), 'utf8');

test('Stable updater uses only its own package and release manifest', () => {
  const updater = load('android/app/src/main/java/com/nexa/app/NexaStableUpdater.kt');
  const manifest = load('android/app/src/main/AndroidManifest.xml');
  assert.match(updater, /PACKAGE = "com\.nexa\.app"/);
  assert.match(updater, /nexa-stable-channel\/stable-update\.json/);
  assert.match(updater, /signer\(next\) != pin/);
  assert.match(updater, /verifyApk\(pm, file, release, pin\)/);
  assert.match(updater, /noBackupFilesDir/);
  assert.match(updater, /temp\.renameTo\(file\)/);
  assert.match(updater, /installer\.mySessions\.filter \{ it\.appPackageName == PACKAGE \}/);
  assert.doesNotMatch(updater, /已有等待确认的 Stable 安装/);
  assert.match(updater, /received \* 1000 \/ release\.size/);
  assert.match(updater, /if \(!committed\).*abandonSession/);
  assert.match(manifest, /android\.permission\.REQUEST_INSTALL_PACKAGES/);
  assert.match(manifest, /NexaStableInstallReceiver" android:exported="false"/);
  const workspace = load('ui/nexa-workspace.js');
  assert.match(workspace, /检查更新.*data-nx-stable-update/);
  assert.match(workspace, /checkNexaStableUpdate/);
  assert.equal(workspace, load('android/app/src/main/assets/nexa-workspace.js'));
});

test('four range workers feed one existing aggregate progress bar with original HTTPS and install guards', () => {
  const updater = load('android/app/src/main/java/com/nexa/app/NexaStableUpdater.kt');
  const engine = load('android/app/src/main/java/com/nexa/app/RangeApkDownload.java');
  assert.match(updater, /RangeApkDownload\(parts, release.size, release.sha,/);
  assert.match(updater, /snapshot.received.coerceIn\(0L, release.size\)/);
  assert.match(updater, /progress.setDownloadProgress\(tenths\)/);
  assert.equal((updater.match(/ProgressBar\(activity,/g)||[]).length,1);
  assert.match(updater, /connection.setRequestProperty\("Range", range\)/);
  assert.match(updater, /connection.setRequestProperty\("Accept-Encoding", "identity"\)/);
  assert.match(updater, /url.host !in setOf\("github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"\)/);
  assert.match(updater, /connection.instanceFollowRedirects = false/);
  assert.match(updater, /\$RANGE_PREFIX\$\{release.code\}-\$\{release.sha\}/);
  assert.match(updater, /verifyApk\(pm, temp, release, pin\)/);
  assert.match(updater, /if \(!temp.renameTo\(file\)\)/);
  assert.match(engine, /lanes=ranges\?4:1/);
  assert.match(engine, /Executors.newFixedThreadPool\(lanes\)/);
  assert.match(engine, /validRange\(c.getHeaderField\("Content-Range"\),from,end,size\)/);
  assert.match(engine, /if\(total!=size\|\|!sha.equals\(hex\(digest.digest\(\)\)\)\)/);
});
