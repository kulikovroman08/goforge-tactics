import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const c={window:{}};
for(const file of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),c);
const tasks=c.window.TASKS;
const families=['algo-insertion-step','algo-stack-pop','algo-queue-pop','algo-dedup','algo-move-zero','algo-frequency','algo-min-index','algo-palindrome','algo-set-intersection','final-algo-max-subarray','final-algo-brackets'];
let n=0;
for(const t of tasks.filter(t=>families.includes(t.templateId))){
 const raw=c.reviewedAlgorithmFrames(t);
 assert.ok(raw.length>=3,t.id);
 assert.equal(raw.at(-1).state.result,t.answers[0],t.id);
 const visible=c.taskExplanationFrames(t,t);
 assert.equal(visible.kind,'state',t.id);
 assert.equal(visible.frames.length,raw.length,t.id);
 for(const frame of raw){assert.ok(frame.note.length>20,t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(frame)),t.id)}
 n++;
}
const ex=c.reviewedAlgorithmFrames(tasks.find(t=>t.id==='algo-insertion-step-01'));
assert.deepEqual(Array.from(ex.filter(f=>f.code==='s[j+1]=s[j]').map(f=>f.state.s.join(','))),['12,35,35','12,12,35']);
assert.ok(ex.some(f=>f.note.includes('s[-1]')));
for(const [s,expectedShifts,expected] of [[[12,35,20],1,'[12 20 35]'],[[12,35,40],0,'[12 35 40]'],[[12,35,35],0,'[12 35 35]']]){
 const frames=c.reviewedAlgorithmFrames({templateId:'algo-insertion-step',code:tasks.find(t=>t.id==='algo-insertion-step-01').code.replace(/\{[^}]+\}/,'{'+s+'}')});
 assert.equal(frames.filter(f=>f.code==='s[j+1]=s[j]').length,expectedShifts);
 assert.equal(frames.at(-1).state.result,expected);
}
console.log('Reviewed algorithm explanations:',n,'positions;',families.length,'families');
const concepts=tasks.filter(t=>t.templateId.startsWith('complex-'));
for(const t of concepts){
 const frames=c.reviewedAlgorithmReasoning(t);
 assert.ok(frames.length>=3,t.id);
 assert.ok(frames.every(f=>f.note.trim().length>0),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(frames)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,frames.length,t.id);
 if(t.id.includes('-gen-') && /^\d+$/.test(t.answers[0]))assert.ok(frames.at(-1).note.includes(t.answers[0]),t.id);
}
console.log('Reviewed algorithm reasoning:',concepts.length,'positions;',new Set(concepts.map(t=>t.templateId)).size,'families');
const details=['swap','two-pointers','combo-reverse','algo-binary-found','algo-binary-missing','algo-lower-bound','algo-two-sum-map','algo-prefix-sum','algo-window-max','algo-merge','algo-reverse-loop','combo-binary-search','algo-bubble-pass','algo-prefix-count','algo-reverse-runes'];
for(const t of tasks.filter(t=>details.includes(t.templateId))){
 const frames=c.reviewedAlgorithmDetailFrames(t),last=frames.at(-1).state;
 assert.ok(frames.length>=2,t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(frames)),t.id);
 if(t.question==='Что выведет код?')assert.equal(String(last.result??last.best),t.answers[0],t.id);
 if(t.templateId==='combo-binary-search')assert.equal(last.result,'2',t.id);
 if(t.templateId==='combo-reverse'||t.templateId==='swap')assert.ok(last.nums,t.id);
 const visible=c.taskExplanationFrames(t,t);
 assert.equal(visible.frames.length,frames.length,t.id);
 if(['combo-reverse','swap','two-pointers','combo-binary-search'].includes(t.templateId))assert.ok(visible.frames.some(f=>Object.hasOwn(f.state,'left')),t.id);
}
console.log('Reviewed detailed algorithm frames:',tasks.filter(t=>details.includes(t.templateId)).length,'positions;',details.length,'families');
const pg=tasks.filter(t=>t.topic==='PostgreSQL');
for(const t of pg){
 const f=c.reviewedDomainReasoning(t);assert.ok(f.length>=2,t.id);
 assert.ok(f.every(f=>f.note?.trim()),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,f.length,t.id);
}
console.log('Reviewed PostgreSQL reasoning:',pg.length,'positions;',new Set(pg.map(t=>t.templateId)).size,'families');
for(const t of pg.filter(t=>t.id.includes('-gen-'))){
 const f=c.reviewedDomainReasoning(t).at(-1).note;
 if(t.templateId==='sql2-rows-affected')assert.match(f,t.answers[0]==='1'?/Затронута 1 строка/:/изменяет 0 строк/,t.id);
 if(t.templateId==='sql2-join-where')assert.ok(f.includes('= '+t.answers[0]+' строк'),t.id);
 if(t.templateId==='pg-null')assert.ok(f.includes('возвращаем '+t.answers[0])||f.includes('Результат '+t.answers[0]),t.id);
 if(t.templateId==='sql2-not-in-null')assert.ok(f.includes(t.answers[0]==='NULL'?'возвращает NULL':'= TRUE'),t.id);
}
const messaging=tasks.filter(t=>['Kafka','Redis'].includes(t.topic));
for(const t of messaging){
 const f=c.reviewedDomainReasoning(t);assert.ok(f.length>=2,t.id);
 assert.ok(f.every(f=>f.note?.trim()),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,f.length,t.id);
}
console.log('Reviewed messaging and cache reasoning:',messaging.length,'positions;',new Set(messaging.map(t=>t.templateId)).size,'families');
const transports=tasks.filter(t=>['HTTP','gRPC','Сети','Observability'].includes(t.topic));
for(const t of transports){
 const f=c.reviewedDomainReasoning(t);assert.ok(f.length>=2,t.id);
 assert.ok(f.every(f=>f.note?.trim()),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,f.length,t.id);
 if(t.templateId==='obs2-sli')assert.ok(f.at(-1).note.includes(t.answers[0]),t.id);
 if(t.templateId==='grpc2-stream')assert.ok(f.at(-1).note.includes(t.answers[0]),t.id);
 if(t.templateId==='http2-etag'&&t.id.includes('-gen-'))assert.ok(f.at(-1).note.includes(t.answers[0]),t.id);
}
console.log('Reviewed networking and observability reasoning:',transports.length,'positions;',new Set(transports.map(t=>t.templateId)).size,'families');
const fundamentals=tasks.filter(t=>['Go · Фундамент','Go · Generics','Go · Runtime','Go · Строки','Go · Интерфейсы','Go · Ошибки'].includes(t.topic));
let evaluated=0,reasoned=0;
for(const t of fundamentals){
 const raw=c.reviewedGoFrames(t).length?c.reviewedGoFrames(t):c.reviewedDeferFrames(t);
 if(raw.length){assert.equal(raw.at(-1).state.result,t.answers[0],t.id);evaluated++;}
 else {assert.ok(c.reviewedDomainReasoning(t).length>=2,t.id);reasoned++;}
 const f=c.taskExplanationFrames(t,t).frames;assert.ok(f.length>=2,t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
}
console.log('Reviewed Go fundamental explanations:',evaluated,'code;',reasoned,'reasoning;',new Set(fundamentals.map(t=>t.templateId)).size,'families');
for(const t of fundamentals.filter(t=>t.id.includes('-gen-')&&['runtime-heap-profile','generic-zero','runtime-gc-goal'].includes(t.templateId))){
 assert.ok(c.reviewedDomainReasoning(t).at(-1).note.includes(t.answers[0]),t.id);
}
const memory=tasks.filter(t=>["Go · Указатели","Go · Слайсы","Go · Map","Go · Структуры","Go · Циклы","Go · Функции"].includes(t.topic));
for(const t of memory){
 const raw=c.reviewedMemoryFrames(t);assert.ok(raw.length>=2,t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(raw)),t.id);
 if(!t.steps)assert.equal(raw.at(-1).state.result,t.answers[0],t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,raw.length,t.id);
}
console.log('Reviewed Go memory and control flow explanations:',memory.length,'positions;',new Set(memory.map(t=>t.templateId)).size,'families');
const concurrency=tasks.filter(t=>t.topic==='Concurrency');
for(const t of concurrency){
 const raw=c.reviewedConcurrencyFrames(t);
 if(raw.length&&!t.steps)assert.equal(raw.at(-1).state.result,t.answers[0],t.id);
 else if(!raw.length)assert.ok(c.reviewedDomainReasoning(t).length>=2,t.id);
 const f=c.taskExplanationFrames(t,t).frames;assert.ok(f.length>=2,t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
}
console.log('Reviewed concurrency explanations:',concurrency.length,'positions;',new Set(concurrency.map(t=>t.templateId)).size,'families');
const testing=tasks.filter(t=>t.topic==='Тестирование');
for(const t of testing){
 const f=c.reviewedDomainReasoning(t);assert.ok(f.length>=2,t.id);
 assert.ok(f.every(f=>f.note?.trim()),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,f.length,t.id);
}
console.log('Reviewed testing explanations:',testing.length,'positions;',new Set(testing.map(t=>t.templateId)).size,'families');
const tools=tasks.filter(t=>['Docker','Kubernetes','Go · Архитектура'].includes(t.topic));
for(const t of tools){
 const f=c.reviewedDomainReasoning(t);assert.ok(f.length>=2,t.id);
 assert.ok(f.every(f=>f.note?.trim()),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,f.length,t.id);
}
console.log('Reviewed operations and architecture explanations:',tools.length,'positions;',new Set(tools.map(t=>t.templateId)).size,'families');
const reviews=tasks.filter(t=>['Production','Code Review'].includes(t.topic));
for(const t of reviews){
 const raw=c.reviewedCodeReviewFrames(t);
 if(raw.length)assert.equal(raw.at(-1).state.result,t.answers[0],t.id);
 else assert.ok(c.reviewedDomainReasoning(t).length>=2,t.id);
 const f=c.taskExplanationFrames(t,t).frames;assert.ok(f.length>=2,t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
}
console.log('Reviewed production and code review explanations:',reviews.length,'positions;',new Set(reviews.map(t=>t.templateId)).size,'families');
const design=tasks.filter(t=>t.topic==='System Design');
for(const t of design){
 const f=c.reviewedDomainReasoning(t);assert.ok(f.length>=2,t.id);
 assert.ok(f.every(f=>f.note?.trim()),t.id);
 assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);
 assert.equal(c.taskExplanationFrames(t,t).frames.length,f.length,t.id);
}
console.log('Reviewed system design explanations:',design.length,'positions;',new Set(design.map(t=>t.templateId)).size,'families');
// Coverage is tracked across the actual entry point, not just authored text.
const allFamilies=new Set(tasks.map(t=>t.templateId));assert.equal(tasks.length,2526);assert.equal(allFamilies.size,528);
for(const t of tasks){
 const m=c.taskExplanationFrames(t,t.steps?.[0]||t);
 assert.ok(m.title==="Разбор правила и примера"||m.title==="Проверенный пошаговый разбор",t.id+" still uses generic fallback");
 assert.ok(m.frames.length>=2,t.id);
 assert.ok(m.frames.every(f=>f.code&&f.note),t.id);
 if(t.steps&&c.reviewedDomainReasoning(t).length)assert.equal(c.solutionStages(t).length,t.steps.length,t.id);
}
console.log('PASS: all 2526 positions / 528 families route to reviewed explanations');

for(const t of memory.filter(t=>t.templateId==="slice-copy-short")){
 const frames=c.reviewedMemoryFrames(t);
 assert.ok(frames[2].state.n>=0,t.id);
 assert.equal(frames.at(-1).state.n,Number(t.answers[0].split(" ").at(-1)),t.id);
}
