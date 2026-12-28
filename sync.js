"use strict";
const CLOUD_URL="https://duhirdtahxmpkjzrpahn.supabase.co";
const CLOUD_KEY="sb_publishable_x8AzGyB9SxagFeAZuWkz4A_Z3yxn2p8";
const CLOUD_SESSION="goforge-cloud-session-v1", CLOUD_OWNER="goforge-cloud-owner-v1";
let cloudSession=null,cloudBusy=false,cloudTimer=null,cloudStatus="Не подключено",cloudApplying=false;
function mergeProgress(local,remote){
 const attempts=new Map();
 for(const a of [...remote.attempts,...local.attempts])attempts.set(JSON.stringify([a.id,a.at,a.clean,a.errors||0,!!a.hint]),a);
 const shown=new Map();
 for(const a of [...(remote.shownTasks||[]),...(local.shownTasks||[])])if(!shown.has(a.id)||shown.get(a.id).at<a.at)shown.set(a.id,a);
 const reports=new Map();
 for(const r of [...(remote.reports||[]),...(local.reports||[])]){const k=JSON.stringify([r.id,r.step]);if(!reports.has(k)||reports.get(k).at<=r.at)reports.set(k,r)}
 const deleted=new Map();
 for(const r of [...(remote.reportDeletes||[]),...(local.reportDeletes||[])]){const k=JSON.stringify([r.id,r.step]);if(!deleted.has(k)||deleted.get(k).at<r.at)deleted.set(k,r)}
 for(const [k,r] of reports)if(deleted.has(k)&&deleted.get(k).at>=r.at)reports.delete(k);
 const latest=s=>Math.max(s.sessionAt||0,s.attempts.reduce((n,a)=>Math.max(n,a.at),0),(s.reports||[]).reduce((n,r)=>Math.max(n,r.at),0));
 const preferred=latest(local)>=latest(remote)?local:remote;
 return {...preferred,...(local.shownTasks||remote.shownTasks?{shownTasks:[...shown.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))}:{}),...(deleted.size?{reportDeletes:[...deleted.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)||a.step-b.step)}:{}),attempts:[...attempts.values()].sort((a,b)=>a.at-b.at),reports:[...reports.values()].sort((a,b)=>a.at-b.at)};
}
// JSONB may reorder object keys; compare values, not serialization order.
function sameProgress(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
 if(Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&sameProgress(a[k],b[k]));
}
async function cloudRequest(path,method="GET",body,token,prefer){
 const headers={apikey:CLOUD_KEY,"Content-Type":"application/json"};
 if(token)headers.Authorization="Bearer "+token;
 if(prefer)headers.Prefer=prefer;
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
 try{
 const res=await fetch(CLOUD_URL+path,{method,headers,signal:controller.signal,...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json().catch(e=>{if(controller.signal.aborted)throw e;return null});
 if(!res.ok){const e=new Error(data?.msg||data?.message||data?.error_description||"HTTP "+res.status);e.status=res.status;throw e}
 return data;
 }finally{clearTimeout(timer)}
}
function cloudSetStatus(s){cloudStatus=s;const n=document.getElementById("cloud-status");if(n)n.textContent=s}
function cloudStoreSession(s){localStorage.setItem(CLOUD_SESSION,JSON.stringify(s));cloudSession=s}
function cloudAccept(s){
 if(!s?.access_token||!s?.refresh_token||!s?.user?.id)throw Error("Не получена сессия");
 const owner=localStorage.getItem(CLOUD_OWNER);
 if(owner&&owner!==s.user.id)throw Error("На устройстве уже есть прогресс другого аккаунта. Используй прежний аккаунт или отдельный профиль браузера.");
 localStorage.setItem(CLOUD_OWNER,s.user.id);
 cloudStoreSession({...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600)});
}
async function cloudToken(){
 if(!cloudSession)throw Error("Войди в аккаунт");
 if(cloudSession.expires_at>Date.now()/1000+60)return cloudSession.access_token;
 const s=await cloudRequest("/auth/v1/token?grant_type=refresh_token","POST",{refresh_token:cloudSession.refresh_token});
 cloudAccept(s);return cloudSession.access_token;
}
function cloudSchedule(){
 if(!cloudSession||cloudApplying)return;
 clearTimeout(cloudTimer);cloudTimer=setTimeout(cloudSync,800);
}
async function cloudSync(){
 if(!cloudSession||cloudBusy||!checkStorage())return;
 cloudBusy=true;cloudSetStatus("Синхронизация…");
 try{
  const token=await cloudToken(),uid=cloudSession.user.id;
  const path="/rest/v1/user_progress?user_id=eq."+encodeURIComponent(uid);
  for(let retry=0;retry<5;retry++){
   const rows=await cloudRequest(path+"&select=progress,revision","GET",undefined,token);
   const row=rows[0];
   if(row&&!valid(row.progress))throw Error("Облачный прогресс не распознан; запись отменена");
   if(!checkStorage())throw Error("Обнови вкладку");
   const snapshot=JSON.stringify(state),merged=row?mergeProgress(state,row.progress):JSON.parse(snapshot);

   if(!row||!sameProgress(merged,row.progress)){
   let written;
   try{
    written=await cloudRequest(row?path+"&revision=eq."+row.revision:"/rest/v1/user_progress",row?"PATCH":"POST",{user_id:uid,progress:merged,revision:row?row.revision+1:1,updated_at:new Date().toISOString()},token,"return=representation");
   }catch(e){if(!row&&e.status===409)continue;throw e}
   if(!written?.length)continue;
   }
   if(!checkStorage())throw Error("Обнови вкладку");
   if(JSON.stringify(state)!==snapshot)continue;
   // Preserve the local unfinished exercise without rewriting the remote session.
   if(state.active&&!state.active.solved){for(const k of ["active","mode","topic","recent","mixTopics","sessionAt"]){if(Object.hasOwn(state,k))merged[k]=state[k];else delete merged[k]}}
   const changed=!sameProgress(state,merged);
   if(changed){
   const previous=state;state=merged;cloudApplying=true;
   try{if(!save()){state=previous;throw Error("Не удалось сохранить локально")}}finally{cloudApplying=false}
   }
   cloudSetStatus("Синхронизировано · "+new Date().toLocaleTimeString());
   if(changed){if(page!=="game"||!sameProgress(JSON.parse(snapshot).active,state.active))render();
   else document.getElementById("xp").textContent=state.attempts.filter(a=>a.clean).length*10+" XP";}
   return;
  }
  throw Error("Конфликт изменений. Повторим при следующей синхронизации.");
 }catch(e){cloudSetStatus("Не синхронизировано: "+e.message+". Локальный прогресс сохранён.")}
 finally{cloudBusy=false}
}
async function cloudLogin(email,password,signup){
 if(cloudBusy)return;
 cloudBusy=true;
 try{
  const data=await cloudRequest(signup?"/auth/v1/signup":"/auth/v1/token?grant_type=password","POST",{email,password});
  if(signup&&!data.access_token){cloudSetStatus("Подтверди почту, затем войди. Если письмо не пришло, проверь спам.");return}
  cloudAccept(data);cloudSetStatus("Вход выполнен");render();
 }catch(e){cloudSetStatus("Ошибка входа: "+e.message)}
 finally{cloudBusy=false}
 if(cloudSession)await cloudSync();
}
function cloudPanel(){
 const p=panel();p.append(el("h2","Облачная синхронизация"));
 if(cloudSession){
  p.append(el("p",cloudSession.user.email||"Аккаунт подключён"),button("Синхронизировать сейчас",cloudSync,"wide primary"),button("Выйти",()=>{if(cloudBusy)return;cloudSession=null;localStorage.setItem(CLOUD_SESSION,"null");clearTimeout(cloudTimer);cloudSetStatus("Не подключено");render()},"wide"));
 }else{
  const email=el("input"),password=el("input");email.type="email";email.placeholder="Электронная почта";email.autocomplete="email";password.type="password";password.placeholder="Пароль (от 8 символов)";password.autocomplete="current-password";
  for(const n of [email,password]){n.style.width="100%";n.style.padding="12px";n.style.margin="5px 0";p.append(n)}
  const submit=signup=>{if(!email.value.trim()||password.value.length<8){cloudSetStatus("Укажи почту и пароль от 8 символов");return}if(!confirm("Объединить локальный прогресс с этим аккаунтом?"))return;cloudLogin(email.value.trim(),password.value,signup)};
  p.append(button("Войти",()=>submit(false),"wide primary"),button("Создать аккаунт",()=>submit(true),"wide"));
 }
 const status=el("p",cloudStatus);status.id="cloud-status";p.append(status,el("small","Без интернета тренировка продолжается локально. История попыток объединяется. Незавершённая локальная задача сохраняется."));
}
function cloudInit(){
 try{cloudSession=JSON.parse(localStorage.getItem(CLOUD_SESSION)||"null");if(cloudSession&&localStorage.getItem(CLOUD_OWNER)!==cloudSession.user?.id)cloudSession=null}catch{cloudSession=null}
 if(cloudSession)cloudSync();
 window.addEventListener("online",cloudSync);
 window.addEventListener("focus",cloudSync);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)cloudSync()});
 setInterval(()=>{if(cloudSession)cloudSync()},30000);
}
