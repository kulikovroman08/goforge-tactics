import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const files=['tasks.js','backend-labs.js','sync.js','app.js'].map(name=>fs.readFileSync(name,'utf8'));
const storage=new Map();
function launch(seed=17){
 const node=()=>({textContent:'',className:'',style:{},dataset:{},append(){},replaceChildren(){},disabled:false});
 const ctx=vm.createContext({window:{scrollTo(){}},document:{getElementById:node,createElement:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},navigator:{},confirm:()=>true,console,seed});
 vm.runInContext('Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}',ctx);
 for(const script of files)vm.runInContext(script,ctx);
 return s=>vm.runInContext(s,ctx);
}
let run=launch();
const topics=Array.from(run('topics()'));
let total=0,families=0;
for(const topic of topics){
 run('state=fresh();state.mode="topic";state.topic='+JSON.stringify(topic));
 const result=run(`(()=>{
  const bank=TASKS.filter(t=>t.topic===state.topic),ids=new Set(),types=new Set(),familyCount=new Set(bank.map(t=>t.templateId)).size;
  for(let i=0;i<bank.length;i++){
    const t=pick();if(!t||t.topic!==state.topic||ids.has(t.id))throw Error('Repeated or misplaced task: '+t?.id);
    ids.add(t.id);types.add(t.templateId);
    if(i===familyCount-1&&types.size!==familyCount)throw Error('Family repeated before coverage in '+state.topic);
    rememberShown(t.id);state.active={id:t.id,solved:false};
  }
  const last=state.active.id;
  state.active={id:last,solved:false};
  if(bank.length>1&&pick().id===last)throw Error('Immediate repeat after cycle');
  return {count:ids.size,types:types.size};
 })()`);
 total+=result.count;families+=result.types;
}
assert.equal(total,2526);assert.equal(families,528);
console.log('PASS: all 28 topics, 2526 distinct positions, 528 families; one full presentation cycle without duplicates, first family cycle covers all types');

// A clean run also reaches every position before repeating; tests count unique
// completed positions rather than individual attempts.
let solved=0;
for(const topic of topics){
 run('state=fresh();state.mode="topic";state.topic='+JSON.stringify(topic));
 const result=run(`(()=>{
  const bank=TASKS.filter(t=>t.topic===state.topic),ids=new Set();
  for(let i=0;i<bank.length;i++){
   const t=pick();if(ids.has(t.id))throw Error('Repeat during clean run: '+t.id);
   ids.add(t.id);rememberShown(t.id);
   state.active={id:t.id,solved:true};
   state.attempts.push({id:t.id,templateId:t.templateId,topic:t.topic,clean:true,at:Date.now()});
  }
  const c=topicCounts().get(state.topic);
  return c.total===c.completed&&c.completed===c.clean&&c.new===0?c.completed:-1;
 })()`);
 assert.ok(result>0,topic);solved+=result;
}
assert.equal(solved,2526);
console.log('PASS: all 2526 positions reachable with clean answers; unique completion counters');

// Regression: v29.14 could loop four failed families indefinitely with a
// review-preferring RNG. Even all-wrong answers must open all unfamiliar
// types first, and all distinct positions before any exact repeat.
let wrongTotal=0;
run('Math.random=()=>0');
for(const topic of topics){
 run('state=fresh();state.mode="topic";state.topic='+JSON.stringify(topic));
 const result=run(`(()=>{
  const bank=TASKS.filter(t=>t.topic===state.topic),ids=new Set(),types=new Set();
  const familyCount=new Set(bank.map(t=>t.templateId)).size,rounds=[];
  for(let i=0;i<bank.length;i++){
   const t=pick();if(!t||ids.has(t.id))throw Error('Repeated after errors: '+t?.id);
   ids.add(t.id);types.add(t.templateId);
   if(i===familyCount-1&&types.size!==familyCount)throw Error('Errors hid unfamiliar families in '+state.topic);
   if(state.topic==="Go · Map"){
    rounds.push(t.templateId);
    if((i+1)%10===0&&new Set(rounds.slice(-10)).size!==10)throw Error('Map round is too repetitive');
   }
   rememberShown(t.id);state.active={id:t.id,solved:true};
   state.attempts.push({id:t.id,templateId:t.templateId,topic:t.topic,clean:false,at:Date.now()});
  }
  return ids.size;
 })()`);
 wrongTotal+=result;
}
assert.equal(wrongTotal,2526);
console.log('PASS: all-wrong regression covers 28 topics, 2526 positions, all 528 families first, ten diverse Map rounds');

// A failed family comes back after the first tour of unfamiliar types, using
// a different variant. Explicit error review still focuses it immediately.
run('state=fresh();state.mode="topic";state.topic="Go · Указатели";Math.random=()=>0');
run(`state.active={id:"ptr-copy-01",solved:true};rememberShown(state.active.id);
 state.attempts=[{id:"ptr-copy-01",templateId:"ptr-copy",topic:state.topic,clean:false,at:Date.now()}]`);
const pointerFamilies=run('new Set(TASKS.filter(t=>t.topic===state.topic).map(t=>t.templateId)).size');
for(let i=0;i<pointerFamilies-1;i++){
 assert.notEqual(run('pick().templateId'),'ptr-copy');
 run('(()=>{const t=pick();rememberShown(t.id);state.active={id:t.id,solved:false}})()');
}
assert.equal(run('pick().templateId'),'ptr-copy');
assert.notEqual(run('pick().id'),'ptr-copy-01');
run('state.mode="review"');assert.equal(run('pick().templateId'),'ptr-copy');
console.log('PASS: errors revisited with new variants after new family tour; focused review retained');

// The original due interval remains a preference inside the diverse pool.
run('state=fresh();state.mode="topic";state.topic="Go · Указатели";state.attempts=[{id:"ptr-copy-01",templateId:"ptr-copy",topic:state.topic,clean:true,at:Date.now()}]');
assert.notEqual(run('pick().templateId'),'ptr-copy');
for(let i=0;i<pointerFamilies-1;i++)run('(()=>{const t=pick();rememberShown(t.id);state.active={id:t.id,solved:false}})()');
run('state.attempts[0].at=Date.now()-2*86400000');
assert.equal(run('pick().templateId'),'ptr-copy');
console.log('PASS: elapsed clean review eligible after unfamiliar families');

// Persist across entry, reload, and older backup migration.
storage.clear();run=launch(18);
run('state.mode="topic";state.topic="HTTP";next()');
const first=run('state.active.id');
run('start("topic","HTTP")');
const second=run('state.active.id');assert.notEqual(first,second);
run=launch(19);
run('start("topic","HTTP")');
assert.notEqual(run('state.active.id'),first);
assert.notEqual(run('state.active.id'),second);
assert.equal(run('state.shownTasks.length'),3);
assert.equal(run('valid(JSON.parse(JSON.stringify(state)))'),true);
assert.equal(run('valid({...fresh(),shownTasks:[{id:"x",at:"oops"}]})'),false);
assert.equal(run('valid(fresh())'),true);
console.log('PASS: abandoned tasks remembered through reload and topic reentry; legacy backup remains valid');

// Duplicate attempts and reports do not inflate coverage; marked unseen
// tasks are deferred and excluded until the report is removed.
run('state=fresh();state.mode="topic";state.topic="HTTP";const testT=TASKS.find(t=>t.topic===state.topic);state.attempts=[1,2].map(at=>({id:testT.id,templateId:testT.templateId,topic:testT.topic,clean:true,at}));const marked=TASKS.find(t=>t.topic==="HTTP"&&t.id!==testT.id);state.reports=[{id:marked.id}]');
assert.equal(run('topicCounts().get("HTTP").total'),39);
assert.equal(run('topicCounts().get("HTTP").completed'),1);
assert.equal(run('topicCounts().get("HTTP").clean'),1);
assert.equal(run('topicCounts().get("HTTP").new'),37);
assert.equal(run('topicCounts().get("HTTP").deferred'),1);
for(let i=0;i<38;i++){
 assert.notEqual(run('pick().id'),run('marked.id'));
 run('(()=>{const t=pick();rememberShown(t.id);state.active={id:t.id,solved:false}})()');
}
console.log('PASS: unique counts, flagged position excluded');
