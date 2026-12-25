import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const c={window:{}};
for(const file of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),c);
const tasks=c.window.TASKS.filter(t=>t.topic==='Алгоритмы');
const raw=v=>JSON.parse(JSON.stringify(v));
const compact=s=>s.replace(/\s+/g,'');
const actual=tasks.filter(t=>!t.templateId.startsWith('complex-'));
assert.equal(tasks.length,323);assert.equal(new Set(tasks.map(t=>t.templateId)).size,41);
assert.equal(actual.length,260);
let totalFrames=0;
for(const t of actual){
 const frames=raw(c.algorithmExecutionFrames(t)),visible=raw(c.taskExplanationFrames(t,t.steps?.[0]||t));
 assert.equal(visible.kind,'state',t.id);
 assert.equal(visible.frames.length,frames.length,t.id);
 const lines=c.explanationSource(t).split('\n');
 for(const [i,f] of frames.entries()){
  assert.ok(Number.isInteger(f.sourceLine)&&f.sourceLine>0&&f.sourceLine<=lines.length,t.id+' source line');
  assert.ok(compact(lines[f.sourceLine-1]).includes(compact(f.code)),t.id+' exact statement: '+f.code);
  assert.equal(visible.frames[i].sourceLine,f.sourceLine,t.id+' visible line');
  assert.ok(f.note.length>20&&!/undefined|NaN/.test(JSON.stringify(f)),t.id);
 }
 if(t.question==='Что выведет код?')assert.equal(frames.at(-1).state.result,t.answers[0],t.id);
 // No future variables in the initial declaration.
 const first=frames[0].state;assert.equal(Object.keys(first).length,1,t.id);
 if(t.templateId==='algo-merge'){
  const [a,b]=[...t.code.matchAll(/\[\]int\{([^}]+)\}/g)].map(m=>m[1].split(',').map(Number)),all=[...a,...b].sort((a,b)=>a-b);
  assert.deepEqual(frames[0].state,{a});
  assert.deepEqual(frames[1].state,{a,b});
  assert.deepEqual(frames[2].state,{a,b,r:[]});
  assert.deepEqual(frames[3].state,{a,b,r:[],i:0,j:0});
  let i=0,j=0,r=[],idx=4;
  while(i<a.length&&j<b.length){
   assert.equal(frames[idx++].code,'i<len(a)&&j<len(b)');
   const compare=frames[idx++];assert.equal(compare.code,'if a[i]<b[j]');
   assert.equal(compare.calc,`${a[i]} < ${b[j]} = ${a[i]<b[j]}`);
   const isA=a[i]<b[j];r.push(isA?a[i]:b[j]);
   const append=frames[idx++];assert.deepEqual(append.state.r,r);assert.equal(append.state.i,i);assert.equal(append.state.j,j);
   assert.equal(append.code,isA?'r=append(r,a[i])':'r=append(r,b[j])');
   if(isA)i++;else j++;
   const advance=frames[idx++];assert.equal(advance.code,isA?'i++':'j++');assert.equal(advance.state.i,i);assert.equal(advance.state.j,j);
  }
  assert.match(frames[idx++].calc,/false$/);
  r.push(...a.slice(i));assert.deepEqual(frames[idx++].state.r,r);
  r.push(...b.slice(j));assert.deepEqual(frames[idx++].state.r,r);assert.deepEqual(r,all);
  assert.equal(frames[idx].code,'fmt.Println(r)');
 }
 if(t.templateId==='algo-bubble-pass'){
  const a=t.code.match(/\{([^}]+)\}/)[1].split(',').map(Number);let k=0;
  for(let i=0;i<a.length-1;i++){
   const x=a[i],y=a[i+1],condition=frames.filter(f=>f.code==='if s[i]>s[i+1]')[i];
   assert.deepEqual(condition.state.s,a);
   if(x>y){[a[i],a[i+1]]=[y,x];const exchange=frames.filter(f=>f.code==='s[i],s[i+1]=s[i+1],s[i]')[k++];assert.deepEqual(exchange.state.s,a);assert.equal(exchange.state.i,i);}
  }
  assert.deepEqual(frames.at(-1).state.s,a);
  assert.equal(frames.at(-1).state.result,'['+a.join(' ')+']');
 }
 totalFrames+=frames.length;
}
// Exact phone screenshot regression: 20 steps instead of 11 grouped frames.
const t=tasks.find(t=>t.id==='algo-merge-07'),f=raw(c.algorithmExecutionFrames(t));
assert.equal(f.length,20);
assert.deepEqual(f.filter(f=>f.code==='if a[i]<b[j]').map(f=>f.calc),['10 < 11 = true','13 < 11 = false','13 < 12 = false']);
assert.deepEqual(f.filter(f=>f.code.startsWith('r=append')).map(f=>f.state.r),[[10],[10,11],[10,11,12],[10,11,12,13],[10,11,12,13]]);
assert.equal(f.at(-1).state.result,'[10 11 12 13]');
const concepts=tasks.filter(t=>t.templateId.startsWith('complex-'));
assert.equal(concepts.length,63);
for(const t of concepts){const f=raw(c.taskExplanationFrames(t,t));assert.equal(f.kind,'reasoning',t.id);assert.ok(f.frames.length>=3,t.id);assert.ok(f.frames.every(x=>x.note.length>15),t.id);if(t.id.includes('-gen-'))assert.ok(f.frames.at(-1).note.includes(t.answers[0]),t.id);}
console.log('PASS:',tasks.length,'algorithm positions, 41 families;',actual.length,'source-bound code traces,',totalFrames,'frames;',concepts.length,'reasoning questions.');
