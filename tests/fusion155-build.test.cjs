const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('155 is isolated from production signing, stable releases and branch credentials',()=>{
 const yaml=fs.readFileSync('.github/workflows/agent-fusion-155.yml','utf8');
 assert.match(yaml,/branches: \[agent-core-fusion-155\]/);
 assert.match(yaml,/contents: read/);
 assert.match(yaml,/persist-credentials: false/);
 assert.doesNotMatch(yaml,/secrets\.|environment:|contents: write|gh release|stable-update|signingConfig|git push/);
 assert.match(yaml,/c3a9dc371bd8ec593c9db4d6177c0582260be165/);
 assert.match(yaml,/actions\/upload-artifact@/);
});
test('155 packages the complete mirrored asset set',()=>{
 for(const f of fs.readdirSync('ui'))assert.ok(fs.readFileSync('ui/'+f).equals(fs.readFileSync('android/app/src/main/assets/'+f)),f);
});
