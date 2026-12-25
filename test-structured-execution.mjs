import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const c={window:{}};
for(const file of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),c);
const tasks=c.window.TASKS.filter(t=>['Go · Map','Go · Структуры'].includes(t.topic));assert.equal(tasks.length,150);assert.equal(new Set(tasks.map(t=>t.templateId)).size,16);
const plain=x=>JSON.parse(JSON.stringify(x)),compact=x=>x.replace(/\s+/g,'');
let n=0;
for(const t of tasks){const frames=plain(c.structuredExecutionFrames(t)),visible=plain(c.taskExplanationFrames(t,t.steps?.[0]||t)),lines=c.explanationSource(t).split('\n');assert.equal(visible.kind,'state',t.id);assert.equal(visible.frames.length,frames.length,t.id);
 for(const [i,f] of frames.entries()){assert.ok(f.sourceLine>0&&f.sourceLine<=lines.length&&compact(lines[f.sourceLine-1]).includes(compact(f.code)),t.id+' '+f.code);assert.equal(visible.frames[i].sourceLine,f.sourceLine,t.id);assert.equal(visible.frames[i].note,f.note,t.id);assert.ok(f.note.length>15&&!/NaN|undefined/.test(JSON.stringify(f)),t.id);}
 if(!t.steps)assert.equal(frames.at(-1).state.result,t.answers[0],t.id);
 if(t.templateId==='map-alias'||t.templateId==='go-clear-map'){const last=frames.at(-1),[a,b]=t.templateId==='map-alias'?['a','b']:['m','q'];assert.equal(last.memory.links[a],last.memory.links[b]);assert.deepEqual(last.state[a],last.state[b]);assert.deepEqual(last.memory.records.M,last.state[a]);}
 if(t.templateId==='final-map-set'){assert.deepEqual(frames.map(f=>f.sourceLine),[1,2,3,4,5,6]);assert.deepEqual(frames.slice(0,4).map(f=>Object.keys(f.memory.records.M).length),[0,1,2,2]);}
 if(t.templateId==='struct-copy-slice'){const last=frames.at(-1);assert.equal(last.memory.headers['a.IDs'].array,last.memory.headers['b.IDs'].array);assert.deepEqual(last.state.a.IDs,last.state.b.IDs);assert.deepEqual(last.memory.blocks.A,last.state.a.IDs);}
 if(t.templateId==='map-struct-value-copy'){const last=frames.at(-1);assert.notEqual(last.state.m[1].N,last.state.s.N);}
 if(t.templateId==='map-pointer-field'){const last=frames.at(-1);assert.equal(last.refs.s,'O');assert.equal(last.memory.records.O.N,Number(t.answers[0].split(' ')[0]));}
 if(t.templateId==='go-method-value'||t.templateId==='go-method-pointer'){assert.deepEqual(frames.map(f=>f.sourceLine),[1,2,4,5,2,5,6]);assert.ok(!frames[2].memory.links['локальный receiver u']);assert.ok(!frames.at(-1).memory.links['локальный receiver u']);const field=t.code.includes('Set(n int)')?'N':'Name';if(t.templateId==='go-method-value')assert.equal(frames[2].state.u[field],frames.at(-1).state.u[field]);else assert.notEqual(frames[2].state.u[field],frames.at(-1).state.u[field]);}
 n+=frames.length;
}console.log('PASS:',tasks.length,'map/struct tasks,',n,'source-bound frames');
