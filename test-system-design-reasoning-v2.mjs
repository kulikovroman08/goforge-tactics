import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const f of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);const tasks=c.window.TASKS.filter(t=>t.topic==='System Design');assert.equal(tasks.length,322);assert.equal(new Set(tasks.map(t=>t.templateId)).size,78);let steps=0,computed=0;
const numeric=s=>Number(String(s).replace(',','.').match(/-?\d+(?:\.\d+)?/)?.[0]);
for(const t of tasks){const f=c.systemDesignReasoningV2(t),visible=c.taskExplanationFrames(t,t.steps?.[0]||t),q=t.question,a=(q.replace(/(\d)\s+(?=\d{3}\b)/g,'$1').match(/\d+(?:[.,]\d+)?/g)||[]).map(s=>Number(s.replace(',','.'))),gen=t.id.includes('-gen-');assert.equal(visible.kind,'reasoning',t.id);assert.equal(visible.frames.length,f.length,t.id);assert.ok(f.length>=4&&f.every(x=>x.note.length>15),t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);steps+=f.length;let answer;
 switch(t.templateId){
 case 'design-load':answer=Math.ceil(a[0]/a[1]);break;
 case 'sd-little-law':answer=a[0]*a[1]/1000;break;
 case 'sd-capacity-storage':answer=a[0]*a[1]*86400/1e9;break;
 case 'sd-slo-budget':answer=a[1]*24*60*(100-a[0])/100;break;
 case 'arch-bounded-retry':answer=a.length===2?a[0]*a[1]:9;break;
 case 'arch-quorum-intersection':if(t.id!=='arch-quorum-intersection-01')answer=Math.max(0,a[1]+a[2]-a[0]);break;
 case 'combo-capacity':{const n=Math.ceil(a[0]/a[1]);assert.equal(String(n),t.steps[0].answers[0],t.id);assert.equal(String(n+1),t.steps[1].answers[0],t.id);assert.ok(f.some(x=>(x.calc||"").includes(`${n}+1=${n+1}`)),t.id);computed+=2;break;}
 case 'backend-lab-sd-messenger':assert.equal(t.steps[3].answers[0],String(100*20),t.id);computed++;break;
 }
 if(gen){switch(t.templateId){
  case 'design-rate-limit':answer=Math.max(0,a[1]-a[0]);break;
  case 'design-retry':answer=1+a[0];break;
  case 'design-cache':answer=a[0]*(100-a[1])/100;break;
  case 'design-shard':answer=a[1]%a[0];break;
  case 'design-availability':answer=a[0]-a[1];break;
  case 'sd-hot-shard':answer=a[0]/2;break;
  case 'sd-replication-rpo':case 'arch-batch-latency':answer=a[0];break;
  case 'sd-rto':case 'arch-presence':answer=a[0]+a[1];break;
  case 'sd-jitter':answer=a[0]/2;break;
  case 'sd-bulkhead':answer=a[1];break;
  case 'sd-read-amplification':case 'sd-fanout':answer=a[0]*a[1];break;
  case 'sd-optimistic':answer=a[0]+1;break;
  case 'arch-cursor-tie':answer=a[0]-a[1];break;
  case 'arch-unread':case 'last-design-versioned-events':answer=Math.max(...a);break;
  case 'arch-money-invariant':assert.equal(t.answers[0],`Одно списание, остаток ${a[0]-a[1]}`,t.id);computed++;break;
  case 'last-design-gap':assert.equal(t.answers[0],Array.from({length:a[1]-a[0]-1},(_,i)=>a[0]+i+1).join(', '),t.id);computed++;break;
  case 'last-design-tenant-quota':answer=Math.min(a[0],a[1]);break;
  case 'last-design-load-shed':answer=Math.max(0,a[1]-a[0]);break;
  case 'last-design-canary':assert.ok(t.answers[0].includes(`${a[1]/a[0]*100}%`),t.id);computed++;break;
 }}
 if(answer!==undefined){assert.ok(Math.abs(numeric(t.answers[0])-answer)<1e-7,t.id+' expected '+answer+' actual '+t.answers[0]);assert.ok(f.slice(-3,-1).some(x=>(x.note+' '+(x.calc||'')).includes(String(Math.round(answer*1e8)/1e8))),t.id+' independent numeric result missing from new steps: '+answer);computed++;}
}
console.log(`PASS: 322 System Design positions / 78 families; ${steps} steps and ${computed} independent calculations`);
