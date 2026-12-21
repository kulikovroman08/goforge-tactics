"use strict";
const TASKS=window.TASKS, byId=new Map(TASKS.map(t=>[t.id,t])), KEY="goforge-tactics-v1", day=86400000;
const view=document.getElementById("view"), notice=document.getElementById("notice");
const fresh=()=>({version:1,attempts:[],active:null,recent:[],mode:"mix",topic:null});
let state=fresh(), page="home", lastSaved=null, storageConflict=false;
function valid(s){return s&&s.version===1&&Array.isArray(s.attempts)&&Array.isArray(s.recent)&&s.attempts.every(a=>a&&typeof a.id==="string"&&typeof a.templateId==="string"&&typeof a.clean==="boolean"&&Number.isFinite(a.at))&&(!s.active||(byId.has(s.active.id)&&Array.isArray(s.active.order)&&s.active.order.length===4&&new Set(s.active.order).size===4&&s.active.order.every(i=>Number.isInteger(i)&&i>=0&&i<4)&&Array.isArray(s.active.bad)&&s.active.bad.every(i=>Number.isInteger(i)&&i>0&&i<4)&&typeof s.active.hint==="boolean"&&typeof s.active.solved==="boolean"&&(s.active.step===undefined||(Number.isInteger(s.active.step)&&s.active.step>=0&&s.active.step<(byId.get(s.active.id).steps?.length||1)))&&(s.active.moves===undefined||Array.isArray(s.active.moves)&&s.active.moves.every(x=>typeof x==="string"))&&(s.active.totalErrors===undefined||Number.isInteger(s.active.totalErrors)&&s.active.totalErrors>=0)))}
try{const raw=localStorage.getItem(KEY);lastSaved=raw;if(raw){const parsed=JSON.parse(raw);if(valid(parsed))state=parsed;else notice.textContent="Сохранение не распознано. Импортируйте резервную копию."}}catch(e){notice.textContent="Хранилище недоступно: сделайте резервную копию."}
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
 const raw=JSON.stringify(state);localStorage.setItem(KEY,raw);lastSaved=raw;return true;
}catch(e){notice.textContent="Не удалось сохранить прогресс на телефоне. Экспортируйте копию.";return false}}
if(typeof window.addEventListener==="function")window.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)checkStorage()});
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
function button(txt,fn,cls){const n=el("button",txt,cls);n.onclick=fn;return n}
function panel(){const n=el("div",undefined,"panel");view.append(n);return n}
function title(t){view.append(el("h2",t))}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const topics=()=>[...new Set(TASKS.map(t=>t.topic))];
function progress(){const m=new Map();for(const a of state.attempts){const p=m.get(a.templateId)||{n:0,ok:0,streak:0,last:0,due:0};p.n++;p.ok+=Number(a.clean);p.streak=a.clean?p.streak+1:0;p.last=a.at;p.due=a.at+(a.clean?[1,3,7,14,30][Math.min(p.streak-1,4)]*day:0);m.set(a.templateId,p)}return m}
function pick(){
 const p=progress(),now=Date.now(),recent=state.recent.slice(-5),ids=new Set(state.attempts.map(a=>a.id));
 const families=new Map();
 for(const t of TASKS){
  if(state.mode==="topic"&&t.topic!==state.topic)continue;
  if(state.mode==="review"&&!(p.has(t.templateId)&&p.get(t.templateId).streak===0))continue;
  if(!families.has(t.templateId))families.set(t.templateId,[]);
  families.get(t.templateId).push(t);
 }
 let keys=[...families.keys()];if(!keys.length)return null;
 const far=keys.filter(k=>!recent.includes(k));if(far.length)keys=far;
 const groups=[keys.filter(k=>p.has(k)&&p.get(k).streak===0),keys.filter(k=>p.has(k)&&p.get(k).streak>0&&p.get(k).due<=now),keys.filter(k=>!p.has(k)),keys.filter(k=>p.has(k)&&p.get(k).streak>0&&p.get(k).due>now)];
 const r=Math.random(),order=r<.4?[0,1,2,3]:r<.75?[1,2,0,3]:[2,0,1,3];
 for(const index of order){
  const group=groups[index];if(!group.length)continue;
  const candidates=group.map(k=>{
   const variants=families.get(k),unseen=variants.filter(t=>!ids.has(t.id)),pool=unseen.length?unseen:variants;
   const history=state.attempts.filter(a=>a.topic===pool[0].topic).slice(-20);
   const rate=history.length>=5?history.filter(a=>a.clean).length/history.length:.5;
   const target=rate>=.8?3:rate>=.5?2:1;
   const preferred=pool.filter(t=>t.difficulty<=target);
   return {pool,preferred};
  });
  const eligible=candidates.filter(c=>c.preferred.length);
  const prefer=eligible.length&&Math.random()<.8;
  const selected=shuffle(prefer?eligible:candidates)[0];
  return shuffle(prefer?selected.preferred:selected.pool)[0];
 }
 return null;
}
function next(){if(!checkStorage())return;const t=pick();if(!t){state.active=null;save();go("home");notice.textContent="Нет нерешённых ошибок в этом режиме.";return}state.active={id:t.id,order:shuffle([0,1,2,3]),bad:[],hint:false,shown:false,solved:false,step:0,moves:[],totalErrors:0,usedHelp:false};save();go("game")}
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
function go(p){page=p;render();window.scrollTo(0,0)}
function render(){view.replaceChildren();document.getElementById("xp").textContent=state.attempts.filter(a=>a.clean).length*10+" XP";if(page==="home"){title("Тренировка");const p=panel();p.append(el("small","Без лимита · адаптивный микс"),el("h2","Ежедневная игра"),button(state.active&&!state.active.solved?"Продолжить":"Играть",()=>state.active&&!state.active.solved?go("game"):start("mix"),"wide primary"));const g=el("div",undefined,"grid");g.append(button("Работа над ошибками",()=>start("review")),button("System Design",()=>start("topic","System Design")),button("Все темы",()=>go("topics")),button("Статистика",()=>go("stats")));view.append(g,el("p",TASKS.length+" позиций · "+new Set(TASKS.map(t=>t.templateId)).size+" шаблонов","muted"));return}
if(page==="topics"){title("Темы");for(const t of topics())view.append(button(t+" · "+TASKS.filter(x=>x.topic===t).length,()=>start("topic",t),"wide"));return}
if(page==="game"){
 const a=state.active;if(!a){go("home");return}
 const t=byId.get(a.id),all=steps(t),i=a.step||0,current=all[i];
 view.append(el("p",t.topic+" · "+t.skill+" · уровень "+t.difficulty,"muted"));
 if(t.code)view.append(el("pre",t.code));
 if(all.length>1){
   view.append(el("p",t.question),el("small","Ход "+(i+1)+" из "+all.length));
   const moves=a.moves||[];if(moves.length)view.append(el("pre",moves.join("\n"),"ok"));
 }
 title(current.question);
 for(const k of a.order){
   const b=button(current.answers[k],()=>{if(!checkStorage())return;if(k===0)finish();else{a.bad.push(k);save();render()}},"wide"+(a.solved&&k===0?" correct":a.bad.includes(k)?" wrong":""));
   b.disabled=a.solved||a.bad.includes(k);view.append(b)
 }
 if(a.solved){const p=panel(),clean=!(a.usedHelp||a.hint||a.shown||a.totalErrors||a.bad.length);
   p.append(el("strong",clean?"Верно! +10 XP":"Разбор · 0 XP",clean?"ok":""),el("p",t.explanation),button("Следующая задача",next,"wide primary"));return
 }
 if(a.bad.length)view.append(el("p","Неверный ход. Попробуй ещё.","bad"));
 if(a.hint)view.append(el("p",current.hint,"panel"));
 const g=el("div",undefined,"actions");
 g.append(button("Подсказка",()=>{if(!checkStorage())return;a.hint=true;save();render()}),button(all.length>1?"Показать ход":"Решение",()=>finish(true)));
 view.append(g);return
}
if(page==="stats"){title("Прогресс");const n=state.attempts.length,ok=state.attempts.filter(a=>a.clean).length;const p=panel();p.append(el("h2",ok+" / "+n),el("p","Самостоятельно · "+(n?Math.round(100*ok/n):0)+"%"),el("p","Ошибок: "+state.attempts.reduce((s,a)=>s+(a.errors||0),0)+" · с подсказками: "+state.attempts.filter(a=>a.hint).length));for(const topic of topics()){const a=state.attempts.filter(x=>x.topic===topic),k=a.filter(x=>x.clean).length;const p=panel(),line=el("div",undefined,"line");line.append(el("span",topic),el("span",k+"/"+a.length));const bar=el("div",undefined,"bar"),span=el("span");span.style.width=(a.length?100*k/a.length:0)+"%";bar.append(span);p.append(line,bar)}return}
if(page==="settings"){title("Настройки");const p=panel();p.append(el("p","Прогресс хранится на этом устройстве. Очистка данных браузера может его удалить."),button("Экспорт прогресса",()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));const a=el("a");a.href=url;a.download="goforge-progress-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},"wide"));const f=el("input");f.type="file";f.accept=".json,application/json";f.hidden=true;f.onchange=async()=>{try{const s=JSON.parse(await f.files[0].text());if(!valid(s))throw Error("Неверный формат");if(confirm("Заменить текущий прогресс резервной копией?")){if(!checkStorage())return;const previous=state;state=s;if(save()){go("home");notice.textContent="Прогресс импортирован."}else{state=previous;render()}}}catch(e){notice.textContent="Не удалось импортировать: "+e.message}};p.append(button("Импорт прогресса",()=>f.click(),"wide"),f);view.append(el("p","Установка: меню Chrome → Добавить на главный экран / Установить приложение.","muted"));return}}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>go(b.dataset.page));render();if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{notice.textContent="Офлайн-режим не активирован."});
