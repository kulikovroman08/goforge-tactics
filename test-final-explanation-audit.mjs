import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const f of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);
const tasks=c.window.TASKS,compact=x=>String(x).replace(/\s+/g,'');const topics=new Set(tasks.map(t=>t.topic)),families=new Set(tasks.map(t=>t.templateId));assert.equal(tasks.length,2526);assert.equal(topics.size,28);assert.equal(families.size,528);
let state=0,reasoning=0,stateFrames=0,reasoningFrames=0,answerChecks=0,explicitOffsets=0,fill=0,multi=0;
for(const t of tasks){const r=c.taskExplanationFrames(t,t.steps?.[0]||t),frames=r.frames;assert.ok(frames.length>=2,t.id);assert.ok(frames.every(x=>typeof x.note==='string'&&x.note.trim()),t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(frames)),t.id);const last=frames.at(-1),answer=t.steps?.at(-1)?.answers[0]??t.answers[0];
 if(r.kind==='state'){state++;stateFrames+=frames.length;const lines=c.explanationSource(t).split('\n');for(const f of frames){assert.ok(Number.isInteger(f.sourceLine)&&f.sourceLine>=1&&f.sourceLine<=lines.length,t.id);const src=compact(lines[f.sourceLine-1]),frag=compact(f.code);assert.ok(frag&&src.includes(frag),t.id+' source '+f.code);if(Number.isInteger(f.sourceOffset)){assert.equal(src.slice(f.sourceOffset,f.sourceOffset+frag.length),frag,t.id+' exact fragment');explicitOffsets++;}}
  if(t.steps){for(const hop of t.steps)assert.ok(c.explanationSource(t).includes(hop.answers[0]),t.id+' solved source hop');multi++;continue;}
  if(['swap','two-pointers'].includes(t.templateId)){assert.ok(c.explanationSource(t).includes(answer),t.id);fill++;continue;}
  const v=last.derived?.['Результат вычисления']??last.derived?.['Вывод программы']??last.state?.result;assert.equal(String(v),String(answer),t.id);answerChecks++;
 }else{assert.equal(r.kind,'reasoning',t.id);reasoning++;reasoningFrames+=frames.length;assert.equal(last.state?.['Ответ'],answer,t.id);answerChecks++;}
}
assert.equal(state,1318);assert.equal(reasoning,1208);assert.equal(stateFrames,12526);assert.equal(reasoningFrames,4995);assert.equal(answerChecks+fill+multi,tasks.length);
console.log(`PASS final audit: ${topics.size} topics, ${families.size} families, ${tasks.length} positions. ${state} source traces (${stateFrames} frames, ${explicitOffsets} explicit fragment offsets); ${reasoning} reasoning (${reasoningFrames} frames); ${answerChecks} final answers, ${fill} fill-in source checks, ${multi} multistep source checks (separate task-specific regression).`);
