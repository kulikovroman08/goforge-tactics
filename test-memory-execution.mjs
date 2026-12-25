import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const c={window:{}};
for(const file of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),c);
const tasks=c.window.TASKS.filter(t=>['Go · Указатели','Go · Слайсы'].includes(t.topic));
const plain=x=>JSON.parse(JSON.stringify(x));
const compact=x=>x.replace(/\s+/g,'');
assert.equal(tasks.length,320);
assert.equal(new Set(tasks.map(t=>t.templateId)).size,32);
let frameTotal=0;
for(const t of tasks){
 const frames=plain(c.memoryExecutionFrames(t)),visible=plain(c.taskExplanationFrames(t,t.steps?.[0]||t));
 assert.equal(visible.kind,'state',t.id);assert.equal(visible.frames.length,frames.length,t.id);
 const lines=c.explanationSource(t).split('\n');
 for(const [i,f] of frames.entries()){
  assert.ok(f.sourceLine>0&&f.sourceLine<=lines.length&&compact(lines[f.sourceLine-1]).includes(compact(f.code)),t.id+' '+f.code);
  assert.equal(visible.frames[i].sourceLine,f.sourceLine,t.id);
  assert.equal(visible.frames[i].note,f.note,t.id+' overwritten note');
  assert.ok(f.note.length>15&&!/NaN|undefined/.test(JSON.stringify(f)),t.id);
  for(const [name,h] of Object.entries(f.memory.headers)){
   if(h.array===null){assert.equal(h.len,0,t.id);assert.equal(h.cap,0,t.id);assert.equal(f.state[name],null,t.id);}
   else{const block=f.memory.blocks[h.array];assert.ok(block,t.id+' backing array');assert.ok(h.len>=0&&h.offset>=0&&h.offset+h.len<=block.length,t.id);if(h.cap!==null){assert.ok(h.cap>=h.len&&h.offset+h.cap<=block.length,t.id)}assert.deepEqual(f.state[name],block.slice(h.offset,h.offset+h.len),t.id+' view');}
  }
 }
 if(!t.steps)assert.equal(frames.at(-1).state.result,t.answers[0],t.id);
 if(t.templateId==='ptr-local-reassign'){
  assert.deepEqual(frames.map(f=>f.sourceLine),[1,2,3,7,4,5,6,8]);
  assert.ok(!('p' in frames[2].refs));assert.equal(frames[3].refs.p,'x');assert.equal(frames[4].refs.p,'y');assert.ok(!('p' in frames[6].refs));assert.equal(frames[0].vars.x,frames.at(-1).vars.x);
 }
 if(t.templateId==='slice-grow'||t.templateId==='slice-cap-limit'){
  const last=frames.at(-1),[x,y]=t.templateId==='slice-grow'?['s','t']:['a','b'];assert.notEqual(last.memory.headers[x].array,last.memory.headers[y].array,t.id);assert.equal(last.memory.headers[y].cap,null,t.id);assert.deepEqual(last.state[x],frames[0].state[x],t.id);
 }
 if(t.templateId==='slice-reuse'||t.templateId==='slice-offset'){
  const [x,y]=t.templateId==='slice-reuse'?['a','b']:['s','t'],last=frames.at(-1);
  assert.equal(last.memory.headers[x].array,last.memory.headers[y].array,t.id);assert.notDeepEqual(last.state[x],frames[0].state[x],t.id);
 }
 if(t.templateId==='slice-header'){const last=frames.at(-1);assert.equal(last.memory.headers.s.array,last.memory.headers.t.array);assert.equal(last.memory.headers.t.len,last.memory.headers.s.len+1);}
 if(t.templateId==='slice-copy-short'){const copy=frames[2];assert.notEqual(copy.memory.headers.a.array,copy.memory.headers.b.array);assert.equal(copy.state.n,Math.min(copy.memory.headers.a.len,copy.memory.headers.b.len));}
 if(t.templateId==='go-copy-overlap'){const a=frames[0].state.s,expected=[a[0],...a.slice(0,3)];assert.deepEqual(frames.at(-1).state.s,expected);}
 if(t.templateId==='final-slice-delete'){const a=frames[0].state.s, last=frames.at(-1);assert.deepEqual(last.state.s,[a[0],...a.slice(2)]);assert.deepEqual(last.memory.blocks.A,[a[0],a[2],a[3],a[3]]);}
 if(t.templateId==='slice-append-param'){const last=frames.at(-1),withLocal=frames.find(f=>f.code.startsWith('s=append'));assert.equal(withLocal.memory.headers.a.array,withLocal.memory.headers.s.array);assert.equal(withLocal.memory.headers.a.len,1);assert.equal(withLocal.memory.headers.s.len,2);assert.ok(!last.memory.headers.s);assert.equal(last.memory.headers.a.len,1);}
 frameTotal+=frames.length;
}
console.log('PASS:',tasks.length,'pointer/slice tasks, 32 families,',frameTotal,'exact source-bound frames and memory states');
