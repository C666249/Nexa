const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const j=fs.readFileSync('ui/nexa-agent.js','utf8'),c=fs.readFileSync('ui/nexa.css','utf8'),g=fs.readFileSync('android/app/build.gradle.kts','utf8'),w=fs.readFileSync('ui/nexa-workspace.js','utf8');
test('version name suffix equals monotonic Android version code; one installed version label',()=>{
 const code=g.match(/versionCode\s*=\s*(\d+)/)[1],name=g.match(/versionName\s*=\s*"1\.0\.(\d+)(?:-rc\.\d+)?"/)[1];a.equal(code,name);a.ok(Number(code)>=135);
 const label=new Function(w.slice(w.indexOf(' function installedVersionLabel('),w.indexOf(' function renderTools('))+';return installedVersionLabel')();a.equal(label({getNexaInstalledVersion:()=>JSON.stringify({versionName:'1.0.135',versionCode:135})}),'当前版本 1.0.135');
 a.equal(label({getNexaInstalledVersion:()=>JSON.stringify({versionName:'1.0.155-rc.1',versionCode:155})}),'当前版本 1.0.155-rc.1');
});
test('audit SVG has separate rotor and direct trace icon ink cannot affect it',()=>{
 a.match(j,/rotor.append\(arrow\);more.append\(caption,rotor\)/);a.match(j,/querySelector\('\.nexa-memory-audit-rotor'\)\|\|control.querySelector\('\.nexa-fmv-disclosure-chevron'\)/);
 a.match(c,/nexa-memory-audit-toggle>\.nexa-memory-audit-rotor\{[^}]*width:14px;height:14px;min-width:14px;flex:0 0 14px[^}]*transform-origin:50% 50%/);
 a.match(c,/nexa-memory-audit-toggle\[aria-expanded=true\]>\.nexa-memory-audit-rotor\{transform:rotate\(180deg\)/);
 a.match(c,/nexa-memory-audit-toggle\[data-disclosure-motion=true\]>\.nexa-memory-audit-rotor\{transition:transform 420ms cubic-bezier\(\.22,1\.35,\.36,1\)/);
 a.match(c,/nexa-memory-audit-rotor>svg.nexa-memory-audit-chevron\{[^}]*transform:none!important;transition:none!important;animation:none!important/);
 a.match(c,/nexa-agent-trace-entry\[data-state=success\]\[data-fresh=true\]>svg path/);a.doesNotMatch(c,/nexa-agent-trace-entry\[data-state=success\]\[data-fresh=true\] svg path/);
 a.match(j,/setDisclosureTarget\(summary,d.open,false\)/);a.match(j,/setDisclosureTarget\(d.querySelector\('summary'\),opening\)/);
 for(const p of ['nexa-agent.js','nexa.css','nexa-workspace.js'])a.equal(fs.readFileSync('ui/'+p,'utf8'),fs.readFileSync('android/app/src/main/assets/'+p,'utf8'));
});
