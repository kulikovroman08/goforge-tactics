import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const f of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);const tasks=c.window.TASKS.filter(t=>['Тестирование','Production','Code Review'].includes(t.topic)),compact=x=>String(x).replace(/\s+/g,'');assert.equal(tasks.length,216);assert.equal(new Set(tasks.map(t=>t.templateId)).size,86);let code=0,reason=0,steps=0,calc=0;
for(const t of tasks){const isCode=t.question==='Что выведет код?',f=isCode?c.reviewExecutionV2(t):c.reviewReasoningV2(t),visible=c.taskExplanationFrames(t,t.steps?.[0]||t),q=t.question,a=(q.match(/\d+/g)||[]).map(Number),gen=t.id.includes('-gen-');assert.equal(visible.kind,isCode?'state':'reasoning',t.id);assert.equal(visible.frames.length,f.length,t.id);assert.ok(f.length>=2&&f.every(x=>x.note.length>(isCode?8:15)),t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);steps+=f.length;
 if(isCode){code++;assert.equal(f.at(-1).state.result,t.answers[0],t.id);for(const x of f){const l=compact(t.code.split('\n')[x.sourceLine-1]),fragment=compact(x.code);assert.equal(l.slice(x.sourceOffset,x.sourceOffset+fragment.length),fragment,t.id);for(const h of Object.values(x.memory.headers)){assert.ok(Object.hasOwn(x.memory.blocks,h.array),t.id);assert.ok(x.memory.blocks[h.array].length>=h.len,t.id);assert.ok(h.cap===null||h.cap>=h.len,t.id);}}continue;}
 reason++;let answer;
 if(t.templateId==='test2-boundary')answer=[a[0]-1,a[0],a[1],a[1]+1].join(', ');
 if(gen)switch(t.templateId){
 case 'prod-metric-cardinality':answer=a[0]*a[1];break;
 case 'prod-timeouts':case 'prod-pool-leak':answer=a[0]-a[1];break;
 case 'test2-coverage':answer=(a[1]/a[0]*100)+'%';break;
 case 'last-review-time-duration':answer=`time.Sleep(${a[0]} * time.Millisecond)`;break;
 case 'last-prod-request-id':case 'last-test-idempotency-test':answer=1;break;
 case 'last-test-race-repro':answer=Math.min(a[0],a[1]);break;
 case 'last-test-pagination-test':answer=Math.ceil(a[0]/a[1]);break;
 case 'last-test-contract-negative':answer=`${a[0]-1}, ${a[1]+1}`;break;
 case 'last-test-benchmark-result':answer=`${a[0]/a[1]}×`;break;
 case 'cr4-unlock-early':answer=a[1];break;
 }
 if(answer!==undefined){assert.equal(String(answer),t.answers[0],t.id);calc++;}
}
assert.equal(code,40);assert.equal(reason,176);console.log(`PASS: 216 Production/Code Review/Testing positions / 86 families; ${code} exact code traces, ${reason} reasoned, ${steps} steps, ${calc} independent calculations`);
