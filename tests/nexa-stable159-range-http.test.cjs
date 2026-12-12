const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),p=require('node:path'),{spawnSync}=require('node:child_process');
test('real local HTTP: four simultaneous range requests, resumed bytes, truncated retry, fallback, bad range, digest, cancel',()=>{
 const tmp=fs.mkdtempSync(p.join(os.tmpdir(),'nexa-range-'));
 try {
  const engine=p.resolve('android/app/src/main/java/com/nexa/app/RangeApkDownload.java'),fixture=p.resolve('tests/fixtures/RangeDownloadCheck.java');
  const c=spawnSync('javac',['--add-modules','jdk.httpserver','-encoding','UTF-8','-d',tmp,engine,fixture],{encoding:'utf8',timeout:30000});
  a.equal(c.status,0,c.error?.message||c.stderr);
  const r=spawnSync('java',['--add-modules','jdk.httpserver','-cp',tmp,'com.nexa.app.RangeDownloadCheck',tmp],{encoding:'utf8',timeout:60000});
  a.equal(r.status,0,r.error?.message||r.stderr);a.match(r.stdout,/PASS: real HTTP four lanes/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
