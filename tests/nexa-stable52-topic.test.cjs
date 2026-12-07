const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const h=fs.readFileSync('ui/todo.html','utf8'),m=fs.readFileSync('ui/nexa-motion.js','utf8');
test('topics retain swipe deletion without the redundant in-topic delete button',()=>{
 a.doesNotMatch(h,/nexa-topic-delete|nexa-topic-management|删除此主题/);
 a.match(h,/data-topic-swipe-action="delete"/);
 a.match(h,/function deleteTopicFromList\(id\)/);
 a.match(h,/里面的子主题和笔记会保留，并提升到上一级/);
 a.match(h,/!e\.target\.closest\('\[data-topic-swipe-action\]'\)/);
});
test('actual topic deletion promotes children and navigates out of deleted topic',()=>{
 const start=h.indexOf('function deleteTopicPromoteChildren(id) {');
 const end=h.indexOf('function deleteTopicFromList(id)',start);
 const body=h.slice(start,end);
 const run=new Function('fail',`
 let noteTopics=[{id:1,parentTopicId:null},{id:2,parentTopicId:1},{id:3,parentTopicId:2}];
 let notes=[{id:11,topicId:2,updatedAt:99},{id:12,topicId:3}];
 let currentTopicId=2,currentVirtualNoteFolder=null,topicSummaryEditing=false,noteHomeView='tree',noteViewStack=[{topicId:null},{topicId:1}];
 const NOTE_TOPICS_KEY='t',NOTE_DOCS_KEY='n',NOTE_SCHEMA_VERSION_KEY='v';
 const localStorage={getItem:()=>null,removeItem:()=>{},setItem:()=>{}};
 const getTopicById=id=>noteTopics.find(t=>t.id===id);
 const saveNotes=()=>{if(fail)throw Error('quota');};
 const showToast=()=>{};
 `+body+`
 return {ok:deleteTopicPromoteChildren(2),topics:noteTopics,notes,currentTopicId};`);
 const v=run(false);
 a.equal(v.ok,true);a.equal(v.currentTopicId,1);
 a.deepEqual(v.topics,[{id:1,parentTopicId:null},{id:3,parentTopicId:1}]);
 a.deepEqual(v.notes,[{id:11,topicId:1,updatedAt:99},{id:12,topicId:3}]);
 const failed=run(true);a.equal(failed.ok,false);a.equal(failed.topics.length,3);a.equal(failed.notes[0].topicId,2);
});
test('shared note flight is exactly half duration',()=>{a.match(m,/\(now-start\)\/\(reverse\?357\.5:385\)/);});
