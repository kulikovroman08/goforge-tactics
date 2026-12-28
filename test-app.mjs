import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const storage=new Map();
function launch(){
 const nodes=new Map();
 const node=()=>({textContent:"",className:"",style:{},dataset:{},append(){},replaceChildren(){},click(){},disabled:false});
 const ctx=vm.createContext({window:{scrollTo(){}},document:{getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},createElement:node,querySelectorAll(){return []}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},navigator:{},confirm:()=>true,console});
 vm.runInContext(fs.readFileSync("tasks.js","utf8"),ctx);
 vm.runInContext(fs.readFileSync("backend-labs.js","utf8"),ctx);
 vm.runInContext(fs.readFileSync("theory.js","utf8"),ctx);
 vm.runInContext(fs.readFileSync("sync.js","utf8"),ctx);
 vm.runInContext(fs.readFileSync("app.js","utf8"),ctx);
 return {run:s=>vm.runInContext(s,ctx)};
}
let a=launch();
a.run('state.active={id:"combo-reverse-01",order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false,step:0,moves:[],totalErrors:0,usedHelp:false}; save(); go("game"); finish()');
assert.equal(a.run("state.active.step"),1);
assert.equal(a.run("state.attempts.length"),0);
a=launch();
assert.equal(a.run("state.active.step"),1);
assert.equal(a.run("state.active.moves.length"),1);
a.run('go("game"); state.active.bad.push(1); save(); finish(); finish()');
assert.equal(a.run("state.attempts.length"),1);
assert.equal(a.run("state.attempts[0].clean"),false);
assert.equal(a.run("state.attempts[0].errors"),1);
a.run("finish()");
assert.equal(a.run("state.attempts.length"),1);
a.run('state.active={id:"ptr-copy-01",order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false}; finish()');
assert.equal(a.run("state.attempts[1].clean"),true);
a.run('state.active={id:"ptr-copy-02",order:[0,1,2,3],bad:[],hint:true,shown:false,solved:false}; finish()');
assert.equal(a.run("state.attempts[2].clean"),false);
a=launch();
assert.equal(a.run("state.attempts.length"),3);
assert.equal(a.run("valid(JSON.parse(JSON.stringify(state)))"),true);
assert.equal(a.run("valid({version:1,attempts:[],recent:[],active:{id:'missing'}})"),false);
a.run('state.mode="topic"; state.topic="System Design"; next()');
assert.equal(a.run("byId.get(state.active.id).topic"),"System Design");
console.log("OK: multi-step, resume, scoring, hints, persistence, backup schema, topic mode");


 // A stale tab must not overwrite progress recorded by a newer tab.
 storage.clear();
 let first=launch(),second=launch();
 first.run('state.active={id:"ptr-copy-01",order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false}; finish()');
 assert.equal(first.run("state.attempts.length"),1);
 second.run('state.active={id:"ptr-copy-02",order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false}; finish()');
 assert.equal(second.run("storageConflict"),true);
 assert.equal(launch().run("state.attempts[0].id"),"ptr-copy-01");
 assert.equal(launch().run("state.attempts.length"),1);
 // Review should return an unseen variant of a failed family, not a random topic.
 storage.clear();
 a=launch();
 a.run('state.attempts=[{id:"ptr-copy-01",templateId:"ptr-copy",topic:"Go · Указатели",clean:false,at:Date.now()}];state.mode="review"');
 assert.equal(a.run("pick().templateId"),"ptr-copy");
 assert.notEqual(a.run("pick().id"),"ptr-copy-01");
 // Clean solutions advance the review schedule; errors reset it.
 a.run('state.attempts=[1,2,3].map(at=>({id:"ptr-copy-01",templateId:"ptr-copy",clean:true,at}))');
 assert.equal(a.run('progress().get("ptr-copy").due'),3+7*86400000);
 a.run('state.attempts.push({id:"ptr-copy-01",templateId:"ptr-copy",clean:false,at:4})');
 assert.equal(a.run('progress().get("ptr-copy").due'),4);
 assert.equal(a.run('progress().get("ptr-copy").streak'),0);
 // A future review must not displace a due or new family.
 a.run('state=fresh();state.mode="topic";state.topic=byId.get("ptr-copy-01").topic;state.attempts=[{id:"ptr-copy-01",templateId:"ptr-copy",clean:true,at:Date.now()}]');
 for(let i=0;i<50;i++)assert.notEqual(a.run("pick().templateId"),"ptr-copy");
 // An empty review queue is valid.
 a.run('state=fresh();state.mode="review"');
 assert.equal(a.run("pick()"),null);
 console.log("OK: stale-tab protection, unseen variants, review intervals, future-review priority");


 // Reports persist, keep the original question, exclude flagged tasks, and do not award XP.
 storage.clear();a=launch();
 a.run('state.active={id:"ptr-copy-01",order:[0,1,2,3],bad:[1],hint:false,shown:false,solved:false,step:0,moves:[]};save()');
 assert.equal(a.run('reportTask("unclear","Не понимаю условие")'),true);
 assert.equal(a.run("state.attempts.length"),0);
 assert.equal(a.run("state.reports.length"),1);
 assert.equal(a.run("state.reports[0].task.question"),a.run('byId.get("ptr-copy-01").question'));
 assert.equal(a.run("state.reports[0].task.wrongAnswers.length"),1);
 a.run('reportTask("bug","Проверить ответ")');
 assert.equal(a.run("state.reports.length"),1);
 a=launch();
 assert.equal(a.run("state.reports[0].note"),"Проверить ответ");
 assert.equal(a.run("state.reports[0].reason"),"bug");
 a.run('state.mode="review";state.attempts=[{id:"ptr-copy-01",templateId:"ptr-copy",topic:"Go · Указатели",clean:false,at:Date.now()}]');
 for(let i=0;i<30;i++)assert.notEqual(a.run("pick().id"),"ptr-copy-01");
 a.run('go("reports");removeReport("ptr-copy-01",0)');
 assert.equal(a.run("state.reports.length"),0);
 assert.equal(a.run('valid({version:1,attempts:[],recent:[],active:null})'),true);
 assert.equal(a.run('valid({version:1,attempts:[],recent:[],active:null,reports:[{}]})'),false);
 console.log("OK: task reports, snapshot, deduplication, persistence, skip, legacy backups");


 // Daily mix covers all eligible topics before repeating, even on skips.
 storage.clear();a=launch();
 a.run('state.mode="mix";state.mixTopics=[]');
 const visited=[];
 const available=a.run('topics().length');
 for(let i=0;i<available*2;i++){
  a.run('next()');
  visited.push(a.run('byId.get(state.active.id).topic'));
 }
 assert.equal(new Set(visited.slice(0,available)).size,available);
 assert.equal(new Set(visited.slice(available)).size,available);
 for(let i=1;i<visited.length;i++)assert.notEqual(visited[i],visited[i-1]);
 a=launch();
 const last=a.run('state.mixTopics.at(-1)');
 a.run('next()');
 assert.notEqual(a.run('byId.get(state.active.id).topic'),last);
 a.run('state.mode="topic";state.topic="Go · Указатели";next()');
 assert.equal(a.run('byId.get(state.active.id).topic'),"Go · Указатели");
 a.run('start("mix")');
 assert.equal(a.run('state.mode'),"mix");
 assert.equal(a.run('state.topic'),null);
 console.log("OK: daily mix topic rotation, persistence, topic isolation");

 storage.clear();a=launch();
 a.run('state.active={id:"slice-copy-short-01",order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false};save()');
 assert.equal(a.run('studyModule(byId.get(state.active.id)).title'),"copy: длина получателя");
 assert.equal(a.run('studyModule(byId.get("ptr-copy-01")).title'),"Go · Указатели");
 a.run('studyHelp();finish()');
 assert.equal(a.run('state.attempts[0].clean'),false);
 assert.equal(a.run('state.attempts[0].hint'),true);
 a.run('state.active={id:"slice-copy-short-01",order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false};save();finish();studyHelp()');
 assert.equal(a.run('state.attempts[1].clean'),true);
 console.log("OK: theory mapping, assisted scoring, post-solution study");

assert.equal(a.run('labFrames("slice-copy-short",0).at(-1).rows[1].values.length'),0);
assert.equal(a.run('labFrames("slice-copy-short",5).at(-1).rows[1].values.join(",")'),"7,8,9,0,0");
assert.equal(a.run('labFrames("go-copy-overlap").at(-1).rows[0].values.join(",")'),"1,1,2,3");
assert.equal(a.run('labFrames("combo-slice-clone",2,true).at(-1).rows[0].values[0]'),9);
assert.equal(a.run('labFrames("combo-slice-clone").at(-1).rows[0].values[0]'),1);
assert.equal(a.run('labFrames("final-slice-delete").at(-1).rows[0].values.join(",")'),"1,3,4");

assert.equal(a.run("TASKS.every(t=>Boolean(studyModule(t)))"),true);
assert.equal(a.run("Object.keys(TOPIC_THEORY).length"),28);

assert.equal(a.run('pointerTrace(byId.get("ptr-copy-01")).at(-1).vars.x'),70);
assert.equal(a.run('pointerTrace(byId.get("ptr-copy-01")).at(-1).vars.old'),20);
assert.equal(a.run('pointerTrace(byId.get("ptr-redirect-01")).at(-1).refs.q'),"x");
assert.equal(a.run('solutionLines(byId.get("slice-copy-short-01")).length'),4);

assert.equal(a.run("TASKS.every(t=>solutionStages(t).every(s=>typeof s.answer==='string'))"),true);
assert.equal(a.run("TASKS.filter(t=>t.code).every(t=>guidedSolution(t).lines.length===t.code.split('\\n').filter(x=>x.trim()).length)"),true);
assert.equal(a.run('guidedSolution(byId.get("loop-continue-09")).specific'),true);

assert.equal(a.run('mergeProgress({...fresh(),attempts:[{id:"a",at:1,clean:true}]},{...fresh(),attempts:[{id:"a",at:1,clean:true},{id:"b",at:2,clean:false}]}).attempts.length'),2);
assert.equal(a.run('mergeProgress(fresh(),fresh()).attempts.length'),0);

assert.equal(a.run('sameProgress({a:1,b:[{x:2,y:3}]},{b:[{y:3,x:2}],a:1})'),true);
assert.equal(a.run('sameProgress({a:[1,2]},{a:[2,1]})'),false);
assert.equal(a.run('sameProgress({a:1},{a:2})'),false);
assert.equal(a.run('sameProgress(mergeProgress(fresh(),fresh()),fresh())'),true);

// R02: deletion survives merging, including legacy backups; newer reports can return.
assert.equal(a.run('mergeProgress({...fresh(),reportDeletes:[{id:"x",step:0,at:2}]},{...fresh(),reports:[{id:"x",step:0,at:1}]}).reports.length'),0);
assert.equal(a.run('mergeProgress({...fresh(),reportDeletes:[{id:"x",step:0,at:2}]},{...fresh(),reports:[{id:"x",step:0,at:3}]}).reports.length'),1);
assert.equal(a.run('mergeProgress({...fresh(),sessionAt:20,active:{id:"local"}},{...fresh(),sessionAt:10,active:{id:"remote"}}).active.id'),"local");
assert.equal(a.run('valid({...fresh(),reportDeletes:[{id:"x",step:0,at:2}]})'),true);
assert.equal(a.run('valid({...fresh(),reportDeletes:[{}]})'),false);
console.log("OK: report deletion merge, re-report, session timestamp, legacy schema");
assert.equal(a.run('TASKS.filter(t=>["ptr-compare","ptr-add","final-ptr-double","final-ptr-swap"].includes(t.templateId)).every(t=>pointerTrace(t).length===t.code.split("\\n").length)'),true);
assert.equal(a.run('pointerTrace(byId.get("final-ptr-double-01")).at(-1).vars.x'),23);
assert.equal(a.run('pointerTrace(byId.get("final-ptr-swap-01")).at(-1).vars.y'),63);
assert.equal(a.run('pointerTrace(byId.get("final-ptr-swap-01")).at(-1).refs.p'),"y");
console.log("OK: additional pointer traces");
assert.equal(a.run('TASKS.filter(t=>["slice-copy-short","go-copy-overlap","final-slice-delete","slice-offset"].includes(t.templateId)).every(t=>sliceTaskFrames(t).length>=3)'),true);
assert.equal(a.run('sliceTaskFrames(byId.get("final-slice-delete-01")).at(-1).rows[0].values.join(",")'),"21,2,3,3");
assert.equal(a.run('sliceTaskFrames(byId.get("go-copy-overlap-01")).at(-1).rows[0].values.join(",")'),"12,12,35,2");
assert.equal(a.run('sliceTaskFrames(byId.get("slice-copy-short-01")).at(-1).rows[0].values.join(",")'),"11");
assert.equal(a.run('sliceTaskFrames(byId.get("slice-offset-01")).at(-1).rows[0].values.join(",")'),"20,90,1");
console.log('OK: 40 task-specific slice traces');
assert.equal(a.run('TASKS.filter(t=>["slice-grow","slice-cap-limit","slice-reuse","array-copy","slice-append-param","slice-header","slice-append"].includes(t.templateId)).filter(t=>sliceTaskFrames(t).length>=3).length'),70);
assert.equal(a.run('sliceTaskFrames(byId.get("slice-reuse-01")).at(-1).rows[0].values.join(",")'),"11,2,51");
assert.equal(a.run('sliceTaskFrames(byId.get("slice-cap-limit-01")).at(-1).rows[0].values.join(",")'),"11,31,51");
assert.equal(a.run('sliceTaskFrames(byId.get("slice-append-param-01")).at(-1).rows[1].values.join(",")'),"11,31");
console.log('OK: 70 additional slice traces');
assert.equal(a.run('TASKS.filter(t=>["Go · Указатели","Go · Слайсы"].includes(t.topic)).length'),320);
assert.equal(a.run('TASKS.filter(t=>["Go · Указатели","Go · Слайсы"].includes(t.topic)).every(t=>pointerTrace(t).length>0||sliceTaskFrames(t).length>0)'),true);
assert.equal(a.run('pointerTrace(byId.get("ptr-local-reassign-01")).at(-1).vars.y'),33);
assert.equal(a.run('pointerTrace(byId.get("combo-copy-mutate-01")).at(-1).vars.old'),10);
assert.equal(a.run('sliceTaskFrames(byId.get("combo-filter-01")).at(-1).rows[1].values.join(",")'),"10,30");
assert.equal(a.run('sliceTaskFrames(byId.get("combo-slice-clone-01")).at(-1).rows[1].values.join(",")'),"2,45,2");
assert.equal(a.run('sliceTaskFrames(byId.get("final-array-pointer-01")).at(-1).rows[0].values.join(",")'),"21,2");
console.log('OK: all 320 pointer/slice tasks have frames; selected final states');
const objectTasks=a.run('TASKS.filter(t=>["Go · Map","Go · Структуры"].includes(t.topic)).map(t=>({id:t.id,family:t.templateId,answer:t.answers[0],frames:mapStructFrames(t)}))');
assert.equal(objectTasks.length,150);
for(const t of objectTasks){assert.ok(t.frames.length>=2,t.id);const s=t.frames.at(-1).state;let actual;const arr=v=>'['+v.join(' ')+']';switch(t.family){case 'map-count':actual=`${s.m.go} ${s.m.sql}`;break;case 'map-ok':actual=`${s.v} ${s.ok}`;break;case 'map-delete':case 'map-nil-read':actual=`${s.v} ${s.ok} ${s.len}`;break;case 'map-alias':actual=`${s.M.x} ${s.M.x}`;break;case 'go-clear-map':actual=`${Object.keys(s.M).length} ${Object.keys(s.M).length}`;break;case 'map-struct-value-copy':actual=`${s.m[1].N} ${s.s.N}`;break;case 'map-pointer-field':actual=`${s.S.N} ${s.S.N}`;break;case 'final-map-set':actual=`${s.len} ${s.ok}`;break;case 'struct-copy-slice':actual=`${arr(s.A)} ${arr(s.A)}`;break;case 'go-struct-array-copy':actual=`${arr(s.x.A)} ${arr(s.y.A)}`;break;case 'go-struct-pointer-copy':actual=`${s.x} ${s.x}`;break;case 'final-struct-embed':actual=`${s['x.N']} ${s['x.Base.N']}`;break;case 'go-method-value':case 'go-method-pointer':actual=String(s.u.Name??s.u.N);break;case 'combo-frequency':assert.equal(Object.values(s.counts).reduce((x,y)=>x+y,0),t.frames.length-1,t.id);continue;}assert.equal(actual,t.answer,t.id);}
console.log('OK: 150 map/struct traces, 140 final answers and 10 frequency totals');
const loopTasks=a.run('TASKS.filter(t=>["Go · Циклы","Go · Функции"].includes(t.topic)).map(t=>({id:t.id,family:t.templateId,answer:t.answers[0],frames:loopFunctionFrames(t)}))');
assert.equal(loopTasks.length,200);
for(const t of loopTasks){assert.ok(t.frames.length>=2,t.id);const s=t.frames.at(-1).state;let actual;switch(t.family){case 'loop-bound':actual='i < len(nums)';break;case 'combo-sum':assert.equal(t.frames[0].state.sum,0,t.id);continue;case 'loop-sum':case 'range-index':case 'loop-break':case 'loop-continue':case 'go-variadic':actual=String(s.sum);break;case 'final-loop-label':case 'final-loop-break-label':actual=String(s.s);break;case 'range-value-copy':actual='['+s.s.join(' ')+']';break;case 'go-variadic-alias':actual='['+s.a.join(' ')+']';break;case 'fn-return':case 'fn-mutate':case 'go-assign-if':actual=String(s.x);break;case 'go-shadow-if':actual=t.frames[1].state.inner+' '+s.x;break;case 'go-multiple-assign':actual=s.x+' '+s.y;break;case 'closure-state':actual=t.frames.slice(1).map(f=>f.state.x).join(' ');break;case 'fn-closure-independent':actual=t.frames.slice(1).map(f=>f.state.returned).join(' ');break;case 'fn-range-capture-modern':case 'fn-range-capture-assignment':actual=s.captured.join(' ');break;}assert.equal(actual,t.answer,t.id);}
console.log('OK: 200 loop/function traces');
const sortTasks=a.run('TASKS.filter(t=>["algo-insertion-step","algo-bubble-pass","algo-merge"].includes(t.templateId)).map(t=>({id:t.id,answer:t.answers[0],frames:algorithmFrames(t)}))');
assert.equal(sortTasks.length,30);
for(const t of sortTasks){assert.ok(t.frames.length>=3,t.id);const s=t.frames.at(-1).state;assert.equal('['+(s.r??s.s).join(' ')+']',t.answer,t.id);}
assert.equal(a.run('algorithmFrames(byId.get("algo-insertion-step-01"))[1].state.s.join(",")'),'12,35,35');
console.log('OK: 30 sorting/merge traces and final answers');
const searchTasks=a.run('TASKS.filter(t=>["algo-binary-found","algo-binary-missing","algo-lower-bound","combo-binary-search","algo-two-sum-map","algo-prefix-sum","algo-prefix-count","algo-window-max","algo-reverse-loop","combo-reverse","swap","two-pointers"].includes(t.templateId)).map(t=>({id:t.id,family:t.templateId,answer:t.answers[0],code:t.code,frames:algorithmFrames(t)}))');
assert.equal(searchTasks.length,120);
for(const t of searchTasks){assert.ok(t.frames.length>=2,t.id);const s=t.frames.at(-1).state,initial=t.frames[0].state;let actual;switch(t.family){case 'algo-binary-found':case 'algo-binary-missing':case 'algo-lower-bound':actual=String(s.ans);break;case 'combo-binary-search':assert.equal(s.ans,initial.s.indexOf(initial.target),t.id);continue;case 'algo-two-sum-map':actual=`${s.j} ${s.i}`;break;case 'algo-prefix-sum':case 'algo-prefix-count':actual=String(s.result);break;case 'algo-window-max':actual=String(s.best);break;case 'algo-reverse-loop':actual='['+s.s.join(' ')+']';break;case 'combo-reverse':assert.deepEqual([...s.s],[...initial.s].reverse(),t.id);continue;case 'swap':assert.deepEqual([...s.s],[initial.s[2],initial.s[1],initial.s[0]],t.id);continue;case 'two-pointers':assert.equal(s.l,initial.l+1,t.id);assert.equal(s.r,initial.r-1,t.id);continue;}assert.equal(actual,t.answer,t.id);}
assert.equal(a.run('algorithmFrames(byId.get("algo-binary-missing-01")).at(-1).state.l'),2);
assert.equal(a.run('algorithmFrames(byId.get("algo-prefix-sum-01")).at(-1).state.p.join(",")'),'0,3,23,27,31');
console.log('OK: 120 search/window/prefix/two-pointer traces and final states');

// New scenarios retain legacy IDs and prioritize fresh backend practice.
a.run('state=fresh();state.mode="topic"');
for(const topic of ["PostgreSQL","Kafka","Redis","HTTP","gRPC","Сети","Docker","Kubernetes","Observability","Production","Тестирование","Go · Архитектура","System Design"]){
 a.run('state.topic='+JSON.stringify(topic));
 // Both ordinary questions and practical scenarios must be selectable.
 const ids=a.run('TASKS.filter(t=>t.topic===state.topic).map(t=>t.id)');
 const picked=new Set();
 for(let i=0;i<ids.length;i++){a.run('next()');picked.add(a.run('state.active.id'))}
 assert.equal(picked.size,ids.length,topic);
 assert.ok(a.run('TASKS.some(t=>t.topic===state.topic&&t.lab)'),topic);
}
assert.equal(a.run('TASKS.filter(t=>t.lab).length'),28);
assert.equal(a.run('TASKS.filter(t=>t.lab).every(t=>t.intro&&t.steps.every(s=>s.explanation)&&studyModule(t))'),true);
console.log("OK: all backend positions, including practical scenarios, are selectable");

const coverage=a.run("taskExplanationCoverage(TASKS)");assert.equal(Object.keys(coverage).length,28);for(const [topic,c] of Object.entries(coverage)){assert.equal(c.total,c.state+c.reasoning,topic);assert.ok(c.total>0)}assert.equal(a.run('taskExplanationFrames(byId.get("algo-bubble-pass-01"),byId.get("algo-bubble-pass-01")).kind'),"state");assert.ok(a.run('taskExplanationFrames(byId.get("algo-bubble-pass-01"),byId.get("algo-bubble-pass-01")).frames.length')>3);console.log("Explanation coverage by topic",JSON.stringify(coverage));

const expanded=a.run("taskExplanationCoverage(TASKS)");for(const topic of ["Concurrency","Go · Интерфейсы","Go · Ошибки","Go · Строки","Go · Фундамент"])assert.ok(expanded[topic].state>0,topic);assert.ok(expanded["Алгоритмы"].state>150);assert.equal(a.run('extraTaskFrames(byId.get("algo-stack-pop-01")).at(-1).state.len'),2);assert.equal(a.run('extraTaskFrames(byId.get("go-channel-close-01")).at(-1).state.ok'),false);assert.equal(a.run('extraTaskFrames(byId.get("final-interface-nil-pointer-01")).at(-1).state.ok'),true);console.log("Expanded explanation coverage",JSON.stringify(expanded));

assert.equal(a.run('extraTaskFrames(byId.get("go-channel-close-gen-01")).at(-1).state.ok2'),false);assert.equal(a.run('extraTaskFrames(byId.get("go-channel-close-01")).at(-1).state.v'),0);

const windowTasks=a.run('TASKS.filter(t=>t.templateId==="algo-window-max").map(t=>({id:t.id,answer:t.answers[0],frames:taskExplanationFrames(t,t).frames}))');for(const t of windowTasks){assert.equal(String(t.frames.at(-1).state.best),t.answer,t.id);for(const f of t.frames){assert.ok(!Object.hasOwn(f.state,"l")&&!Object.hasOwn(f.state,"r"),t.id);assert.ok(f.sourceLine,t.id);assert.ok(f.note.length>20,t.id)}}const screenshotTask={templateId:"algo-window-max",code:"s := []int{6, 23, 7, 24}\nsum := s[0]+s[1]\nbest := sum\nfor i:=2; i<len(s); i++ {\n sum += s[i]-s[i-2]\n if sum > best { best=sum }\n}\nfmt.Println(best)",question:"Что выведет код?",answers:["31"],explanation:"Окно обновляется за O(1)."};const screenshotFrames=a.run("taskExplanationFrames("+JSON.stringify(screenshotTask)+","+JSON.stringify(screenshotTask)+").frames");assert.equal(screenshotFrames.at(-1).state.best,31);assert.ok(screenshotFrames.some(f=>f.calc==="30 + 24 − 23 = 31 = 7 + 24"));assert.deepEqual([...screenshotFrames.find(f=>f.calc==="30 + 24 − 23 = 31 = 7 + 24").highlight],[2,3]);const invalid=a.run('TASKS.flatMap(t=>{const m=taskExplanationFrames(t,t.steps?.[0]||t);if(m.kind!=="state")return [];const ids=new Set(explanationSource(t).match(/[\\p{L}_][\\p{L}\\p{N}_]*/gu)||[]);return m.frames.flatMap(f=>Object.keys(f.state||{}).filter(k=>!ids.has(k)).map(k=>t.id+":"+k))})');assert.equal(invalid.length,0);console.log("OK: window calculation, screenshot regression, source identifiers in every state model");

const audit=a.run('TASKS.map(t=>{const m=taskExplanationFrames(t,t.steps?.[0]||t);return {id:t.id,topic:t.topic,family:t.templateId,kind:m.kind,frames:m.frames.length,empty:m.frames.some(f=>!f.note||!f.code),short:t.explanation.length<45}})');assert.equal(audit.length,2526);assert.ok(audit.every(x=>x.frames>0&&!x.empty));const totals={};for(const x of audit){const p=totals[x.topic]??={state:0,reasoning:0,short:0};p[x.kind]++;if(x.short)p.short++}console.log("Explanation audit (structural, not semantic)",JSON.stringify(totals));assert.equal(a.run('labelTeachingState({code:"x := 1 // phantom"},{state:{x:1,phantom:2},vars:{ghost:3},refs:{unknown:"x"},rows:[{name:"fake",values:[1]}]}).state.phantom'),undefined);assert.equal(a.run('explainTeachingTransition({}, {state:{x:2}}, {state:{x:1}}).changes[0]'),"x: 1 → 2");

const memoryAudit=a.run('TASKS.filter(t=>Object.hasOwn(auditedMemoryNotes,t.templateId)).map(t=>({id:t.id,frames:taskExplanationFrames(t,t.steps?.[0]||t).frames.map(f=>({note:f.note,sourceLine:f.sourceLine}))}))');assert.ok(memoryAudit.length>100);for(const t of memoryAudit){assert.ok(t.frames.length>=2,t.id);assert.ok(t.frames.every(f=>f.sourceLine>0&&f.note.length>15),t.id)}console.log("Reviewed memory explanations:",memoryAudit.length);
