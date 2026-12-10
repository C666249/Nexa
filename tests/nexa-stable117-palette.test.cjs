const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),api=require('../ui/fmv-orbit-motion.js'),renderer=require('../ui/fmv-orbit-canvas.js');
test('confirmed muted three-color palette paints inherited trails without black underlay or white glow',()=>{
 const j=fs.readFileSync('ui/nexa-agent.js','utf8'),match=j.match(/FMVOrbitCanvas\.paint\(ctx,latestJumpGeometry\(jumpPhase,jumpMorph\),(\{[^\n]+\})\);/);a.ok(match);
 const colors=['#587b9d','#796b9a','#527f77'],preset={dotColor:colors,dotStyle:'solid',trailColor:'inherit',trailStyle:'line',trailWidth:.62,arrowColor:'#47596c'};a.deepEqual(preset.dotColor,colors);a.equal(preset.trailColor,'inherit');a.equal(preset.trailStyle,'line');
 const fills=[],strokes=[],ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},arc(){},fill(){fills.push(this.fillStyle)},stroke(){strokes.push(this.strokeStyle)}};
 renderer.paint(ctx,api.frame(.12,0,{point:1.15,trailLength:.032,trailSamples:14,trailOpacity:.46}),preset);a.deepEqual([...new Set(fills)].sort(),colors.slice().sort());a.deepEqual([...new Set(strokes)].sort(),colors.slice().sort());strokes.length=0;renderer.paint(ctx,api.frame(.12,1),preset);a.ok(strokes.includes('#47596c'));
 a.match(j,/latestButton.hidden=closed\|\|atBottom\(\)\|\|!userAway/);a.equal(j,fs.readFileSync('android/app/src/main/assets/nexa-agent.js','utf8'));
});