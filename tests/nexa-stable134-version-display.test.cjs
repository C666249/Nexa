const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const w=fs.readFileSync('ui/nexa-workspace.js','utf8'),n=fs.readFileSync('android/app/src/main/java/com/nexa/app/MainActivity.kt','utf8');
test('installed package version display is dynamic and safe, not latest remote or hard coded',()=>{
 const label=new Function(w.slice(w.indexOf(' function installedVersionLabel('),w.indexOf(' function renderTools('))+';return installedVersionLabel')();
 a.equal(label({getNexaInstalledVersion:()=>JSON.stringify({versionName:'1.0.127',versionCode:133})}),'当前版本 1.0.127 · Stable 133');
 a.equal(label({getNexaInstalledVersion:()=>JSON.stringify({versionName:'1.0.128',versionCode:134})}),'当前版本 1.0.128 · Stable 134');
 for(const bridge of [undefined,{}, {getNexaInstalledVersion:()=>'{bad'}, {getNexaInstalledVersion:()=>JSON.stringify({versionName:'<script>',versionCode:134})},{getNexaInstalledVersion:()=>JSON.stringify({versionName:'1.0.128',versionCode:0})}])a.equal(label(bridge),'当前版本无法读取');
 a.match(n,/getNexaInstalledVersion\(\): String = try/);a.match(n,/packageManager.getPackageInfo\(packageName, 0\)/);a.match(n,/info.longVersionCode else info.versionCode.toLong\(\)/);a.match(w,/toolButton\('检查更新',installedVersionLabel\(window.AndroidBridge\),'data-nx-stable-update'\)/);a.match(w,/checkNexaStableUpdate/);
 a.equal(w,fs.readFileSync('android/app/src/main/assets/nexa-workspace.js','utf8'));
});