const {test}=require('node:test');
const a=require('node:assert/strict');
const motion=require('../ui/nexa-motion.js');
test('Stable search starts closed and grows to the exact Lab.8 geometry',()=>{
 a.equal(motion.pdvSearchGeometry(0,350).height,0);
 a.equal(motion.pdvSearchGeometry(0,350).width,42);
 a.equal(motion.pdvSearchGeometry(40/250,350).width,42);
 a.ok(motion.pdvSearchGeometry(120/250,350).width>42);
 a.deepEqual([motion.pdvSearchGeometry(1,350).height,motion.pdvSearchGeometry(1,350).width],[54,350]);
 a.deepEqual(motion.searchTiming,{sink:250,grow:210,overlap:210,close:420});
});
