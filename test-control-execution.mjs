import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const file of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),c);
const tasks=c.window.TASKS.filter(t=>['Go · Циклы','Go · Функции'].includes(t.topic));assert.equal(tasks.length,200);assert.equal(new Set(tasks.map(t=>t.templateId)).size,20);
const plain=x=>JSON.parse(JSON.stringify(x)),compact=x=>x.replace(/\s+/g,'');let n=0;
for(const t of tasks){const frames=plain(c.controlExecutionFrames(t)),visible=plain(c.taskExplanationFrames(t,t.steps?.[0]||t)),lines=c.explanationSource(t).split('\n');assert.equal(visible.kind,'state',t.id);assert.equal(visible.frames.length,frames.length,t.id);
 for(const [i,f] of frames.entries()){assert.ok(f.sourceLine>0&&f.sourceLine<=lines.length&&compact(lines[f.sourceLine-1]).slice(f.sourceOffset,f.sourceOffset+compact(f.code).length)===compact(f.code),t.id+' exact source '+f.code);assert.equal(visible.frames[i].sourceLine,f.sourceLine,t.id);assert.equal(visible.frames[i].sourceOffset,f.sourceOffset,t.id);assert.equal(visible.frames[i].note,f.note,t.id);assert.ok(f.note.length>15&&!/NaN|undefined/.test(JSON.stringify(f)),t.id);}
 if(!t.steps)assert.equal(frames.at(-1).state.result,t.answers[0],t.id);
 if(t.templateId==='loop-break'){const hit=frames.findIndex(f=>f.code==='break');assert.ok(hit>0);assert.ok(!frames.slice(hit+1).some(f=>f.code==='i++'||f.code==='sum+=i'));assert.ok(!('i' in frames.at(-1).state));}
 if(t.templateId==='loop-continue'){const hit=frames.findIndex(f=>f.code==='continue');assert.equal(frames[hit+1].code,'i++');assert.ok(!('i' in frames.at(-1).state));}
 if(t.templateId==='final-loop-label'){const hit=frames.findIndex(f=>f.code==='continue outer');assert.equal(frames[hit+1].code,'i++');assert.ok(!('j' in frames[hit+1].state));}
 if(t.templateId==='final-loop-break-label'){const hit=frames.findIndex(f=>f.code==='break outer');assert.equal(hit+1,frames.length-1);}
 if(t.templateId==='fn-return'){assert.ok(!('x' in frames[0].locals));assert.ok(!('x' in frames.at(-1).locals));assert.equal(frames[1].state.x,frames.at(-1).state.x);}
 if(t.templateId==='fn-mutate'){assert.ok(!('x' in frames[0].locals));assert.ok(!('x' in frames.at(-1).locals));const calls=frames.filter(f=>f.code==='add(&x)'&&f.locals.x);assert.deepEqual(calls.map(f=>f.sourceLine),[4,5]);}
 if(t.templateId==='go-shadow-if'){const inner=frames.find(f=>Object.hasOwn(f.locals,'x'));assert.notEqual(inner.locals.x,inner.state.x);assert.equal(frames.at(-1).state.x,frames[0].state.x);assert.ok(!('x' in frames.at(-1).locals));}
 if(t.templateId==='closure-state'){const calls=frames.filter(f=>f.code==='f()');assert.equal(calls.length,2);assert.ok(calls[0].sourceOffset<calls[1].sourceOffset);}
 if(t.templateId==='fn-range-capture-modern'||t.templateId==='fn-range-capture-assignment'){const last=frames.at(-1);assert.equal(last.memory.links['fs[0]'], 'A');assert.equal(last.memory.links['fs[1]'],t.templateId==='fn-range-capture-modern'?'B':'A');}
 if(t.templateId==='go-variadic-alias'){const f=frames.find(f=>f.code.startsWith('xs[0]='));assert.deepEqual(f.state.a,f.locals.xs);assert.ok(!('xs' in frames.at(-1).locals));}
 n+=frames.length;
}console.log('PASS:',tasks.length,'loop/function tasks,',n,'source-bound frames');
