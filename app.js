"use strict";
window.GOFORGE_APP_BUILD="v29.15";
const TASKS=window.TASKS, byId=new Map(TASKS.map(t=>[t.id,t])), KEY="goforge-tactics-v1", day=86400000;
const view=document.getElementById("view"), notice=document.getElementById("notice");
const fresh=()=>({version:1,attempts:[],active:null,recent:[],reports:[],mode:"mix",topic:null});
let state=fresh(), page="home", lastSaved=null, storageConflict=false;
function validReports(r){return r===undefined||Array.isArray(r)&&r.every(x=>x&&typeof x.id==="string"&&Number.isInteger(x.step)&&x.step>=0&&["unclear","bug","explanation","other"].includes(x.reason)&&typeof x.note==="string"&&Number.isFinite(x.at)&&x.task&&typeof x.task.question==="string"&&Array.isArray(x.task.answers))}
function valid(s){return s&&(s.sessionAt===undefined||Number.isFinite(s.sessionAt))&&(s.reportDeletes===undefined||Array.isArray(s.reportDeletes)&&s.reportDeletes.every(r=>r&&typeof r.id==="string"&&Number.isInteger(r.step)&&r.step>=0&&Number.isFinite(r.at)))&&(s.shownTasks===undefined||Array.isArray(s.shownTasks)&&s.shownTasks.every(x=>x&&typeof x.id==="string"&&Number.isFinite(x.at)&&x.at>=0))&&(s.mixTopics===undefined||Array.isArray(s.mixTopics)&&s.mixTopics.every(x=>typeof x==="string"))&&validReports(s.reports)&&s.version===1&&Array.isArray(s.attempts)&&Array.isArray(s.recent)&&s.attempts.every(a=>a&&typeof a.id==="string"&&typeof a.templateId==="string"&&typeof a.clean==="boolean"&&Number.isFinite(a.at))&&(!s.active||(byId.has(s.active.id)&&Array.isArray(s.active.order)&&s.active.order.length===4&&new Set(s.active.order).size===4&&s.active.order.every(i=>Number.isInteger(i)&&i>=0&&i<4)&&Array.isArray(s.active.bad)&&s.active.bad.every(i=>Number.isInteger(i)&&i>0&&i<4)&&typeof s.active.hint==="boolean"&&typeof s.active.solved==="boolean"&&(s.active.step===undefined||(Number.isInteger(s.active.step)&&s.active.step>=0&&s.active.step<(byId.get(s.active.id).steps?.length||1)))&&(s.active.moves===undefined||Array.isArray(s.active.moves)&&s.active.moves.every(x=>typeof x==="string"))&&(s.active.totalErrors===undefined||Number.isInteger(s.active.totalErrors)&&s.active.totalErrors>=0)))}
try{const raw=localStorage.getItem(KEY);lastSaved=raw;if(raw){const parsed=JSON.parse(raw);if(valid(parsed))state={...parsed,reports:parsed.reports||[]};else notice.textContent="Сохранение не распознано. Импортируйте резервную копию."}}catch(e){notice.textContent="Хранилище недоступно: сделайте резервную копию."}
function checkStorage(){
 if(storageConflict)return false;
 try{
  if(localStorage.getItem(KEY)!==lastSaved){
   storageConflict=true;
   notice.textContent="Прогресс изменён в другой вкладке. Эта вкладка больше не записывает данные. Экспортируйте её прогресс при необходимости и обновите страницу.";
   return false;
  }
 }catch(e){return true}
 return true;
}
function save(){try{
 if(!checkStorage())return false;
 if(!cloudApplying)state.sessionAt=Math.max(Date.now(),(state.sessionAt||0)+1);
 const raw=JSON.stringify(state);localStorage.setItem(KEY,raw);lastSaved=raw;if(typeof cloudSchedule==='function')cloudSchedule();return true;
}catch(e){notice.textContent="Не удалось сохранить прогресс на телефоне. Экспортируйте копию.";return false}}
if(typeof window.addEventListener==="function")window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)checkStorage()});
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
function button(txt,fn,cls){const n=el("button",txt,cls);n.onclick=fn;return n}
function panel(){const n=el("div",undefined,"panel");view.append(n);return n}
function title(t){view.append(el("h2",t))}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const topics=()=>[...new Set(TASKS.map(t=>t.topic))];
function progress(){const m=new Map();for(const a of state.attempts){const p=m.get(a.templateId)||{n:0,ok:0,streak:0,last:0,due:0};p.n++;p.ok+=Number(a.clean);p.streak=a.clean?p.streak+1:0;p.last=a.at;p.due=a.at+(a.clean?[1,3,7,14,30][Math.min(p.streak-1,4)]*day:0);m.set(a.templateId,p)}return m}
// Keep the last presentation of each position (including skipped tasks).
// Old backups have no shownTasks; their attempts and active task seed the queue.
function presentationHistory(){
 const seen=new Map();
 for(const a of [...state.attempts,...(state.shownTasks||[])])if(byId.has(a.id))seen.set(a.id,Math.max(seen.get(a.id)??-1,a.at));
 if(state.active&&!seen.has(state.active.id))seen.set(state.active.id,state.sessionAt??Date.now());
 return seen;
}
function rememberShown(id){
 const history=state.shownTasks||[];
 const at=Math.max(Date.now(),history.reduce((n,x)=>Math.max(n,x.at),0)+1);
 state.shownTasks=[...history.filter(x=>x.id!==id),{id,at}];
}
function topicCounts(){
 const attempted=new Set(state.attempts.map(a=>a.id)),clean=new Set(state.attempts.filter(a=>a.clean).map(a=>a.id));
 const flagged=new Set((state.reports||[]).map(r=>r.id)),counts=new Map();
 for(const t of TASKS){
  const c=counts.get(t.topic)||{total:0,completed:0,clean:0,new:0,deferred:0};
  c.total++;
  if(attempted.has(t.id)){c.completed++;if(clean.has(t.id))c.clean++}
  else if(flagged.has(t.id))c.deferred++;
  else c.new++;
  counts.set(t.topic,c);
 }
 return counts;
}
function pick(){
 const p=progress(),now=Date.now(),attempted=new Set(state.attempts.map(a=>a.id)),seen=presentationHistory();
 const families=new Map(),flagged=new Set((state.reports||[]).map(r=>r.id));
 let availableTasks=TASKS.filter(t=>!flagged.has(t.id)&&(state.mode!=="topic"||t.topic===state.topic)&&(state.mode!=="review"||p.has(t.templateId)&&p.get(t.templateId).streak===0));
 const alternatives=availableTasks.filter(t=>t.id!==state.active?.id);
 if(alternatives.length)availableTasks=alternatives;
 for(const t of availableTasks){
  if(!families.has(t.templateId))families.set(t.templateId,[]);
  families.get(t.templateId).push(t);
 }
 let keys=[...families.keys()];if(!keys.length)return null;
 if(state.mode==="mix"){
  const available=[...new Set(keys.map(k=>families.get(k)[0].topic))];
  const recentTopics=(state.mixTopics||state.attempts.slice(-28).map(a=>a.topic)).filter(x=>available.includes(x));
  const last=recentTopics.at(-1),candidates=available.filter(x=>x!==last);
  const pool=candidates.length?candidates:available;
  const oldest=Math.min(...pool.map(x=>recentTopics.lastIndexOf(x)));
  const selected=shuffle(pool.filter(x=>recentTopics.lastIndexOf(x)===oldest))[0];
  keys=keys.filter(k=>families.get(k)[0].topic===selected);
 }
 // Family recency includes skipped questions, not just completed attempts.
 const lastByFamily=new Map();
 for(const [id,at] of seen){
  const k=byId.get(id)?.templateId;
  if(k)lastByFamily.set(k,Math.max(lastByFamily.get(k)??-1,at));
 }
 const recent=new Set(keys.filter(k=>lastByFamily.has(k))
  .sort((a,b)=>lastByFamily.get(b)-lastByFamily.get(a))
  .slice(0,Math.min(3,keys.length-1)));
 const away=ks=>{const far=ks.filter(k=>!recent.has(k));return far.length?far:ks};
 const never=keys.filter(k=>families.get(k).some(t=>!seen.has(t.id)));
 const incomplete=keys.filter(k=>families.get(k).some(t=>!attempted.has(t.id)));
 // A never-presented variant takes priority over an abandoned one. Spaced
 // reviews are allowed deliberately; they must not starve new material.
 const freshKeys=never.length?never:incomplete;
 const due=new Set(keys.filter(k=>!recent.has(k)&&p.has(k)&&(p.get(k).streak===0||p.get(k).due<=now)));
 const newFamilies=keys.filter(k=>!lastByFamily.has(k));
 let pool;
 if(state.mode==="review")pool=away(keys).sort((a,b)=>(lastByFamily.get(a)??-1)-(lastByFamily.get(b)??-1)).slice(0,3);
 // A failed answer must not interrupt the first tour of unfamiliar types.
 else if(newFamilies.length)pool=newFamilies;
 else {
  pool=away(freshKeys.length?freshKeys:keys);
  if(freshKeys.length){
   // Balance the number of distinct positions presented in each family.
   // In Map, this gives every type one variant per round, even if all
   // answers are wrong. A due family cannot monopolize new material.
   const exposures=new Map();
   for(const id of seen.keys()){
    const k=byId.get(id)?.templateId;
    if(k)exposures.set(k,(exposures.get(k)||0)+1);
   }
   const least=Math.min(...pool.map(k=>exposures.get(k)||0));
   pool=pool.filter(k=>(exposures.get(k)||0)===least);
  }
  // Spaced review is a preference inside the diverse candidate pool, not
  // a separate path which can repeatedly bypass the rest of the topic.
  pool=pool.sort((a,b)=>(lastByFamily.get(a)??-1)-(lastByFamily.get(b)??-1)).slice(0,3);
  const review=pool.filter(k=>due.has(k));
  if(review.length&&Math.random()<1/3)pool=review;
 }
 const candidates=pool.map(k=>{
  const variants=families.get(k),unshown=variants.filter(t=>!seen.has(t.id)),unattempted=variants.filter(t=>!attempted.has(t.id));
  let available=unshown.length?unshown:unattempted.length?unattempted:variants;
  const least=Math.min(...available.map(t=>seen.get(t.id)??-1));
  available=available.filter(t=>(seen.get(t.id)??-1)===least);
  const history=state.attempts.filter(a=>a.topic===available[0].topic).slice(-20);
  const rate=history.length>=5?history.filter(a=>a.clean).length/history.length:.5;
  const target=rate>=.8?3:rate>=.5?2:1;
  return {pool:available,preferred:available.filter(t=>t.difficulty<=target)};
 });
 const eligible=candidates.filter(c=>c.preferred.length);
 const prefer=eligible.length&&Math.random()<.8,selected=shuffle(prefer?eligible:candidates)[0];
 return shuffle(prefer?selected.preferred:selected.pool)[0];
}
function next(){if(!checkStorage())return;const t=pick();if(!t){state.active=null;save();go("home");notice.textContent=state.mode==="review"?"Нет неотмеченных ошибок в этом режиме.":"Нет доступных неотмеченных задач.";return}if(state.active&&!state.active.solved&&!(state.shownTasks||[]).some(x=>x.id===state.active.id))rememberShown(state.active.id);rememberShown(t.id);if(state.mode==="mix")state.mixTopics=[...(state.mixTopics||state.attempts.slice(-28).map(a=>a.topic)),t.topic].slice(-28);state.active={id:t.id,order:shuffle([0,1,2,3]),bad:[],hint:false,shown:false,solved:false,step:0,moves:[],totalErrors:0,usedHelp:false};save();go("game")}
function start(mode,topic=null){if(!checkStorage())return;if(state.active&&!state.active.solved&&!confirm("Начать новую задачу вместо текущей?"))return;state.mode=mode;state.topic=topic;next()}
function steps(t){return t.steps||[{question:t.question,answers:t.answers,hint:t.hint}]}
function finish(shown=false){
 if(!checkStorage())return;
 const a=state.active;if(!a||a.solved)return;const t=byId.get(a.id);
 const i=a.step||0,all=steps(t),current=all[i];
 a.totalErrors=(a.totalErrors||0)+a.bad.length;
 a.usedHelp=Boolean(a.usedHelp||a.hint||shown);
 a.shown=Boolean(a.shown||shown);
 a.moves=[...(a.moves||[]),current.answers[0]];
 if(i+1<all.length){a.step=i+1;a.bad=[];a.hint=false;a.order=shuffle([0,1,2,3]);save();render();return}
 a.solved=true;
 state.attempts.push({id:t.id,templateId:t.templateId,topic:t.topic,skill:t.skill,at:Date.now(),clean:!a.usedHelp&&!a.totalErrors,errors:a.totalErrors,hint:a.usedHelp});
 state.recent.push(t.templateId);state.recent=state.recent.slice(-20);save();render()
}
const reasons={unclear:"Непонятное условие",bug:"Возможная ошибка в задаче или ответе",explanation:"Непонятное объяснение",other:"Другое замечание"};
function reportTask(reason,note=""){
 if(!checkStorage()||!state.active||!Object.hasOwn(reasons,reason))return false;
 const a=state.active,t=byId.get(a.id),i=a.step||0,s=steps(t)[i];
 const previous=state.reports||[];
 const report={id:t.id,templateId:t.templateId,topic:t.topic,step:i,reason,note:String(note).trim().slice(0,2000),at:Math.max(Date.now(),...(state.reportDeletes||[]).filter(r=>r.id===t.id&&r.step===i).map(r=>r.at+1)),task:{question:s.question,goal:t.question,code:t.code||"",answers:[...s.answers],hint:s.hint,explanation:t.explanation,moves:[...(a.moves||[])],wrongAnswers:a.bad.map(k=>s.answers[k])}};
 state.reports=[...previous.filter(r=>r.id!==t.id||r.step!==i),report];
 if(!save()){state.reports=previous;return false}
 return true;
}
function reportForm(){
 const a=state.active;if(!a)return;
 const existing=(state.reports||[]).find(r=>r.id===a.id&&r.step===(a.step||0));
 const p=panel();p.append(el("h2","Что непонятно?"),el("small","Отметка не начисляет штраф и исключает эту позицию из автоматического подбора до снятия отметки."));
 const select=el("select");for(const [k,v] of Object.entries(reasons)){const option=el("option",v);option.value=k;select.append(option)}select.value=existing?.reason||"unclear";
 const input=el("textarea");input.placeholder="Комментарий (необязательно)";input.maxLength=2000;input.rows=3;input.value=existing?.note||"";
 p.append(select,input,button("Сохранить отметку",()=>{if(reportTask(select.value,input.value)){notice.textContent="Задача отмечена для разбора.";render()}},"wide primary"),button("Отметить и пропустить",()=>{if(reportTask(select.value,input.value)){notice.textContent="Задача отмечена. Пропуск без начисления XP.";next()}},"wide"),button("Отмена",render,"wide"));
}
function removeReport(id,step){
 if(!checkStorage())return;
 const previous=state.reports||[],oldDeletes=state.reportDeletes;
 const at=Math.max(Date.now(),...previous.filter(r=>r.id===id&&r.step===step).map(r=>r.at+1));
 state.reports=previous.filter(r=>r.id!==id||r.step!==step);
 state.reportDeletes=[...(oldDeletes||[]).filter(r=>r.id!==id||r.step!==step),{id,step,at}];
 if(!save()){state.reports=previous;state.reportDeletes=oldDeletes}render();
}
function reportExport(){
 const reports=state.reports||[];
 const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,kind:"goforge-task-reports",reports},null,2)],{type:"application/json"}));
 const a=el("a");a.href=url;a.download="goforge-reports-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function reportButton(){
 const marked=(state.reports||[]).some(r=>r.id===state.active.id&&r.step===(state.active.step||0));
 view.append(button(marked?"⚑ Отмечено — изменить":"⚑ Баг / непонятно",()=>{render();reportForm()},"wide"));
}
function studyModule(t){return t.module||(typeof THEORY!=="undefined"&&(THEORY[t.templateId]||TOPIC_THEORY[t.topic]))||null}
function studyHelp(){if(!checkStorage())return false;if(!state.active.solved){state.active.hint=true;state.active.usedHelp=true;return save()!==false}return true}
function studyPrompt(t,current){return ["GoForge Tactics: "+t.id,"Тема: "+t.topic,"Вопрос: "+current.question,"Код: "+(t.code||"—"),"Варианты: "+current.answers.join(" | "),"Объясни простыми словами, пошагово, с новым примером, применением в production и вопросом для собеседования. Затем проверь моё понимание."].join("\n")}
function studyLab(t){
 const root=el("div");let size=2,alias=false,step=0;
 function draw(){root.replaceChildren();const specific=labFrames(t.templateId,size,alias);const frames=specific.length?specific:(studyModule(t)?.frames||[]);if(!frames.length)return;const f=frames[step];
 root.append(el("h3","🔬 Под капотом"),el("small","Учебная модель: шаги показывают результат, а не реальные инструкции процессора."));
 if(t.templateId==="slice-copy-short"){const controls=el("div",undefined,"actions");controls.append(button("− длина",()=>{size=Math.max(0,size-1);step=0;draw()}),el("strong","len(dst) = "+size),button("+ длина",()=>{size=Math.min(5,size+1);step=0;draw()}));root.append(controls)}
 if(t.templateId==="combo-slice-clone")root.append(button(alias?"Режим: общий массив — переключить":"Режим: отдельный массив — переключить",()=>{alias=!alias;step=0;draw()},"wide"));
 root.append(el("small","Шаг "+(step+1)+" из "+frames.length),el("pre",f.code));
 for(const r of f.rows){root.append(el("p",r.name));const cells=el("div");cells.style.display="flex";cells.style.gap="6px";cells.style.flexWrap="wrap";for(const [i,v] of r.values.entries()){const cell=el("div");cell.style.border="1px solid currentColor";cell.style.borderRadius="6px";cell.style.padding="6px 12px";cell.append(el("small","["+i+"]"),el("div",String(v)));cells.append(cell)}if(!r.values.length)cells.append(el("small","Нет ячеек по длине"));root.append(cells)}
 root.append(el("p",f.note));const g=el("div",undefined,"actions"),prev=button("← Назад",()=>{step--;draw()}),next=button("Дальше →",()=>{step++;draw()});prev.disabled=step===0;next.disabled=step===frames.length-1;g.append(prev,next,button("Сначала",()=>{step=0;draw()}));root.append(g);
 }draw();return root;
}

function interactiveTaskExplanation(t,current){
 const model=taskExplanationFrames(t,current),root=el("section",undefined,"panel task-trace");let step=0;
 const display=v=>v===undefined?"—":v===null?"nil":typeof v==="object"?JSON.stringify(v):String(v);
 function draw(){root.replaceChildren();const f=model.frames[step],prev=model.frames[step-1];root.append(el("h3",model.kind==="state"?"Как работает именно этот код":"Как рассуждать в этой задаче"),el("small",(model.kind==="state"?"Учебная модель состояния · ":model.title==="Разбор правила и примера"?"Разбор правила и примера · ":"Текстовый разбор; подробная модель ещё не подготовлена · ")+(step+1)+"/"+model.frames.length));
 if(t.code&&model.kind==="state"){const code=el("div",undefined,"trace-code");const lines=explanationSource(t).split("\n"),compact=x=>String(x).replace(/\s+/g,"");let match=Number.isInteger(f.sourceLine)?f.sourceLine-1:lines.findIndex(x=>compact(x)===compact(f.code));if(match<0&&f.code?.length>5)match=lines.findIndex(x=>compact(x).includes(compact(f.code)));for(const [i,line] of lines.entries()){const row=el("div",undefined,"trace-line"+(i===match?" trace-current":""));const content=el("span",undefined,"trace-line-content");if(i===match&&Number.isInteger(f.sourceLine)){const offsets=line.split("").flatMap((ch,j)=>/\s/.test(ch)?[]:[j]),from=Number.isInteger(f.sourceOffset)?f.sourceOffset:compact(line).indexOf(compact(f.code)),to=from+compact(f.code).length-1;if(from>=0&&offsets[to]!==undefined){const a=offsets[from],b=offsets[to]+1;content.append(el("span",line.slice(0,a)),el("mark",line.slice(a,b),"trace-fragment"),el("span",line.slice(b)));}else content.textContent=line;}else content.textContent=line;row.append(el("span",String(i+1),"trace-line-number"),content);code.append(row);}root.append(code);if(Number.isInteger(f.sourceLine)){root.append(el("small","Сейчас выполняем · строка "+f.sourceLine),el("pre",f.code,"trace-statement"));}else if(match<0)root.append(el("small","Текущее учебное действие: "+f.code));}
 else root.append(el("pre",f.code||""));
 const nav=el("div",undefined,"actions trace-nav"),back=button("← Назад",()=>{step--;draw()}),next=button(step===model.frames.length-1?"С начала":"Дальше →",()=>{step=step===model.frames.length-1?0:step+1;draw()},"primary");back.disabled=step===0;nav.append(back,next);root.append(nav,el("p",f.note||"","trace-note"));
 if(f.calc)root.append(el("pre",f.calc,"trace-calculation"));if(f.changes?.length){root.append(el("small","Что получилось на этом шаге"));for(const change of f.changes)root.append(el("p",change,"trace-calculation"))}const cells=(name,values,old,highlight=[])=>{const group=el("div",undefined,"trace-group");group.append(el("strong",name));const row=el("div",undefined,"trace-cells");for(const [i,v] of values.entries()){const cell=el("div",undefined,"trace-cell"+(old&&display(v)!==display(old[i])?" trace-changed":"")+(highlight.includes(i)?" trace-window":""));cell.append(el("small","["+i+"]"),el("strong",display(v)));row.append(cell)}if(!values.length)row.append(el("small","Пусто"));group.append(row);root.append(group)};
 function stateRows(obj,old={}){for(const [k,v] of Object.entries(obj||{})){if(Array.isArray(v)){cells(k,v,old[k],k==="s"?(f.highlight||[]):[]);continue}const group=el("div",undefined,"trace-variable"+(Object.hasOwn(old,k)&&display(v)!==display(old[k])?" trace-changed":""));group.append(el("small",k),el("strong",display(v)));root.append(group)}}
 if(f.memory&&(Object.keys(f.memory.blocks||{}).length||Object.keys(f.memory.headers||{}).length||Object.keys(f.memory.records||{}).length||Object.keys(f.memory.links||{}).length||Object.keys(f.memory.channels||{}).length)){
 root.append(el("h3","Схема памяти"));root.append(el("small","A, B, M и другие буквы — условные метки памяти, а не переменные Go или реальные адреса."));
 for(const [name,h] of Object.entries(f.memory.headers||{})){const group=el("div",undefined,"trace-variable memory-header"+(JSON.stringify(h)!==JSON.stringify(prev?.memory?.headers?.[name])?" trace-changed":""));group.append(el("strong",name+(h.array===null?" → nil":" → массив "+h.array+", начало ["+h.offset+"]")),el("p","len = "+h.len+" · cap "+(h.cap===null?"≥ "+h.len+" (точная ёмкость не задана)":"= "+h.cap)));root.append(group);}
 for(const [name,data] of Object.entries(f.memory.blocks||{})){cells(name==="UTF8"?"UTF-8 · байты в строке":"Память "+name+" · "+(Object.values(f.memory.headers||{}).some(h=>h.array===name&&h.cap===null)?"известные ячейки":"ячейки массива"),data,prev?.memory?.blocks?.[name]);}
 for(const [name,target] of Object.entries(f.memory.links||{})){root.append(el("p",name+" → "+(target??"nil"),"trace-variable"));}
 for(const [name,ch] of Object.entries(f.memory.channels||{})){const group=el("div",undefined,"trace-variable");group.append(el("strong","Канал "+name+" · "+ch.status),el("p","len = "+ch.buffer.length+" · cap = "+ch.cap));root.append(group);if(ch.status!=="nil")cells("Буфер "+name+" · FIFO (начало слева)",ch.buffer,prev?.memory?.channels?.[name]?.buffer);}
 for(const [name,data] of Object.entries(f.memory.records||{})){const group=el("div",undefined,"trace-group");group.append(el("strong",(name==="M"?"Таблица ":"Объект ")+name));if(!Object.keys(data).length)group.append(el("p","Пусто"));for(const [key,value] of Object.entries(data)){const row=el("div",undefined,"trace-variable"+(JSON.stringify(prev?.memory?.records?.[name]?.[key])!==JSON.stringify(value)?" trace-changed":""));row.append(el("small",key),el("strong",display(value)));group.append(row);}root.append(group);if(name==="M")root.append(el("small","Порядок показа записей условный, не порядок обхода Go map."));}
 }
 for(const row of f.rows||[])cells(row.name,row.values,prev?.rows?.find(r=>r.name===row.name)?.values);
 if(Object.keys(f.state||{}).length||Object.keys(f.vars||{}).length||Object.keys(f.refs||{}).length)root.append(el("small",model.kind==="state"?"Переменные и данные исходного кода":"Результат шага"));stateRows(f.state,prev?.state);stateRows(f.vars,prev?.vars);if(f.refs)stateRows(Object.fromEntries(Object.entries(f.refs).map(([k,v])=>[k,v===null?"nil":"→ "+v])),Object.fromEntries(Object.entries(prev?.refs||{}).map(([k,v])=>[k,v===null?"nil":"→ "+v])));
 if(Object.keys(f.locals||{}).length){root.append(el("h3","Локальные переменные текущего блока / вызова"));stateRows(f.locals,prev?.locals);}
 if(Object.keys(f.derived||{}).length){root.append(el("small","Дополнительные пояснения модели — не переменные Go"));stateRows(f.derived,prev?.derived)}if(step===model.frames.length-1)root.append(el("p","Вывод: "+(current.explanation||t.explanation),"trace-note"));
 }
 draw();return root;
}
function solutionPanel(t,current,a){
 const p=panel(),m=studyModule(t);
 p.append(el("h2","Почему такой ответ?"),el("strong","Правильный ответ: "+current.answers[0],"ok"));
 if(t.steps&&a.moves?.length)p.append(el("h3","Все правильные ходы"),el("pre",a.moves.join("\n")));
 p.append(interactiveTaskExplanation(t,current));
 const details=el("details");details.append(el("summary","Дополнительные пояснения и теория"));p.append(details);
 details.append(el("h3","Как прийти к ответу"));for(const s of solutionStages(t)){details.append(el("p",s.question));if(s.hint)details.append(el("p","На что смотреть: "+s.hint));details.append(el("strong","Ответ: "+s.answer));if(s.explanation&&s.explanation!==t.explanation)details.append(el("p",s.explanation))}details.append(el("h3","Главное правило"),el("p",t.explanation));
 if(m){details.append(el("h3","Мини-теория"),el("p",m.rule),el("h3","Другой пример по теме (не код текущей задачи)"),studyLab(t),el("p","На собеседовании: "+m.interview),el("p","В production: "+m.production))}if(window.GoForgeWriting?.bank[t.topic])p.append(button("Закрепить тему — пишем руками",()=>{window.openWriting(t.topic);go("writing")},"wide"));
 return p;
}
function studyButtons(t,current){
 const m=studyModule(t);
 if(m)view.append(button("📖 Изучить тему",()=>{if(!studyHelp())return;render();const p=panel();p.append(el("h2",m.title),el("p",m.rule),studyLab(t),el("pre",m.code),el("h3","Разбор текущей задачи"),el("p",t.explanation),el("p","Подсказка: "+current.hint));for(const [i,s] of m.steps.entries())p.append(el("p",(i+1)+". "+s));p.append(el("h3","На собеседовании"),el("p",m.interview),el("h3","В production"),el("p",m.production),button("Закрыть теорию",render,"wide"));p.scrollIntoView?.({block:"start"});},"wide"));
 view.append(button("Скопировать вопрос для ChatGPT",async()=>{if(!studyHelp())return;const prompt=studyPrompt(t,current);try{await navigator.clipboard.writeText(prompt);notice.textContent="Вопрос скопирован. Вставь его в чат проекта GoForge."}catch{const p=panel(),input=el("textarea");input.value=prompt;input.rows=8;p.append(input);input.select?.();notice.textContent="Скопируй вопрос вручную."}},"wide"));
}
function go(p){if(p!=="design")window.stopDesignFlow?.();page=p;render();window.scrollTo(0,0)}
function render(){view.replaceChildren();document.getElementById("xp").textContent=state.attempts.filter(a=>a.clean).length*10+" XP";if(page==="design"){window.renderDesign(view);return}if(page==="labs"){window.renderLabs(view,window.labTopic);return}if(page==="writing"){window.renderWriting(view);return}if(page==="home"){title("Тренировка");view.append(button("System Design · конструктор",()=>go("design"),"wide primary"),button("Интерактивные лаборатории",()=>go("labs"),"wide"),button("Пишем руками",()=>{window.openWriting();go("writing")},"wide primary"));const p=panel();p.append(el("small","Все 28 тем · новые задачи и повторение по интервалам"),el("h2","Ежедневная игра"),button(state.mode==="mix"&&state.active&&!state.active.solved?"Продолжить микс":"Играть — все темы",()=>state.mode==="mix"&&state.active&&!state.active.solved?go("game"):start("mix"),"wide primary"));if(state.mode!=="mix"&&state.active&&!state.active.solved)p.append(button("Продолжить "+(state.mode==="topic"?state.topic:"работу над ошибками"),()=>go("game"),"wide"));const g=el("div",undefined,"grid");g.append(button("Работа над ошибками",()=>start("review")),button("System Design · вопросы",()=>start("topic","System Design")),button("Все темы",()=>go("topics")),button("Статистика",()=>go("stats")));view.append(g,button("На разбор · "+(state.reports||[]).length,()=>go("reports"),"wide"),el("p",TASKS.length+" позиций · "+new Set(TASKS.map(t=>t.templateId)).size+" шаблонов","muted"));return}
if(page==="topics"){title("Темы");view.append(button("System Design · конструктор",()=>go("design"),"wide primary"),button("Лаборатории технологий",()=>go("labs"),"wide"));const counts=topicCounts();for(const t of topics()){const guided=["Redis","PostgreSQL","Kafka","HTTP","gRPC","Сети","Production","Observability"].includes(t);if(guided)view.append(button(t+" · изучить на практике",()=>{window.labTopic=t;go("labs")},"wide primary"));const c=counts.get(t);view.append(button(t+" · задачи "+c.total+" · пройдено "+c.completed+" · новых "+c.new+(c.deferred?" · на разбор "+c.deferred:""),()=>start("topic",t),"wide"));if(window.GoForgeWriting?.bank[t])view.append(button(t+" · пишем руками",()=>{window.openWriting(t);go("writing")},"wide"));}return}
if(page==="game"){
 const a=state.active;if(!a){go("home");return}
 const t=byId.get(a.id),all=steps(t),i=a.step||0,current=all[i];
 view.append(el("p",t.topic+" · "+t.skill+" · уровень "+t.difficulty,"muted"));
 if(t.lab&&t.intro){const p=panel();p.append(el("strong","Коротко о технологии"),el("p",t.intro));if(["Redis","PostgreSQL","Kafka","HTTP","gRPC","Сети","Production","Observability"].includes(t.topic))p.append(button("Сначала разобраться на интерактивном примере",()=>{window.labTopic=t.topic;go("labs")},"wide"));}
 if(t.code)view.append(el("pre",t.code));
 if(all.length>1){
   view.append(el("p",t.question),el("small","Ход "+(i+1)+" из "+all.length));
   const moves=a.moves||[];if(moves.length)view.append(el("pre",moves.join("\n"),"ok"));
   if(t.lab&&i>0)view.append(el("p",solutionStages(t)[i-1].explanation,"panel"));
 }
 title(current.question);
 if(!a.solved){const open=button("Разобрать пошагово · подсказка",()=>{if(!studyHelp())return;open.disabled=true;const trace=interactiveTaskExplanation(t,current);open.parentNode.insertBefore(trace,open.nextSibling)},"wide");view.append(open)}
 for(const k of a.order){
   const b=button(current.answers[k],()=>{if(!checkStorage())return;if(k===0)finish();else{a.bad.push(k);save();render()}},"wide"+(a.solved&&k===0?" correct":a.bad.includes(k)?" wrong":""));
   b.disabled=a.solved||a.bad.includes(k);view.append(b)
 }
 if(a.solved){const p=panel(),clean=!(a.usedHelp||a.hint||a.shown||a.totalErrors||a.bad.length);
   p.append(el("strong",clean?"Верно! +10 XP":"Разбор · 0 XP",clean?"ok":""),button("Следующая задача",next,"wide primary"));solutionPanel(t,current,a);studyButtons(t,current);reportButton();return
 }
 if(a.bad.length)view.append(el("p","Неверный ход. Попробуй ещё.","bad"));
 if(a.hint)view.append(el("p",current.hint,"panel"));
 const g=el("div",undefined,"actions");
 g.append(button("Подсказка",()=>{if(!checkStorage())return;a.hint=true;save();render()}),button(all.length>1?"Показать ход":"Решение",()=>finish(true)));
 view.append(g);studyButtons(t,current);reportButton();return
}
if(page==="reports"){
 title("Задачи на разбор");const reports=state.reports||[];
 view.append(el("p","Отметки сохраняются на устройстве. Экспортируй файл и пришли в чат для проверки."));
 if(!reports.length){view.append(el("p","Пока нет отмеченных задач.","muted"));return}
 view.append(button("Экспорт замечаний ("+reports.length+")",reportExport,"wide primary"));
 for(const r of [...reports].reverse()){
  const p=panel();p.append(el("small",r.topic+" · "+r.id+" · ход "+(r.step+1)),el("strong",reasons[r.reason]),el("p",r.task.question));
  if(r.task.code)p.append(el("pre",r.task.code));if(r.note)p.append(el("p",r.note));
  const options=el("details"),summary=el("summary","Ответы и объяснение");options.append(summary,...r.task.answers.map((x,i)=>el("p",(i===0?"Эталон: ":"Вариант: ")+x)),el("p",r.task.explanation));p.append(options,button("Снять отметку",()=>{if(confirm("Убрать задачу из списка разбора?"))removeReport(r.id,r.step)},"wide"));
 }return
}
if(page==="stats"){title("Прогресс");const n=state.attempts.length,ok=state.attempts.filter(a=>a.clean).length;const p=panel();p.append(el("h2",ok+" / "+n),el("p","Самостоятельно · "+(n?Math.round(100*ok/n):0)+"%"),el("p","Ошибок: "+state.attempts.reduce((s,a)=>s+(a.errors||0),0)+" · с подсказками: "+state.attempts.filter(a=>a.hint).length));const counts=topicCounts();for(const topic of topics()){const a=state.attempts.filter(x=>x.topic===topic),k=a.filter(x=>x.clean).length,c=counts.get(topic);const p=panel(),line=el("div",undefined,"line");line.append(el("span",topic),el("span",k+"/"+a.length));const bar=el("div",undefined,"bar"),span=el("span");span.style.width=(a.length?100*k/a.length:0)+"%";bar.append(span);p.append(line,bar,el("small","Пройдено "+c.completed+" из "+c.total+" · самостоятельно "+c.clean+" · новых "+c.new+(c.deferred?" · на разбор "+c.deferred:"")))}return}
if(page==="settings"){title("Настройки");if(typeof cloudPanel==="function")cloudPanel();const p=panel();p.append(el("p","Прогресс хранится на этом устройстве. Очистка данных браузера может его удалить."),button("Экспорт прогресса",()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));const a=el("a");a.href=url;a.download="goforge-progress-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},"wide"));const f=el("input");f.type="file";f.accept=".json,application/json";f.hidden=true;f.onchange=async()=>{try{const s=JSON.parse(await f.files[0].text());if(!valid(s))throw Error("Неверный формат");if(confirm("Заменить текущий прогресс резервной копией?")){if(!checkStorage())return;const previous=state;state={...s,reports:s.reports||[]};if(save()){go("home");notice.textContent="Прогресс импортирован."}else{state=previous;render()}}}catch(e){notice.textContent="Не удалось импортировать: "+e.message}};p.append(button("Импорт прогресса",()=>f.click(),"wide"),f);view.append(el("p","Установка: меню Chrome → Добавить на главный экран / Установить приложение.","muted"));return}}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>go(b.dataset.page));render();if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{notice.textContent="Офлайн-режим не активирован."});

if(typeof cloudInit==="function"&&typeof window.addEventListener==="function"&&typeof document.addEventListener==="function")cloudInit();
