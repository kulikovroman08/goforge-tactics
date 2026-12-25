import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const f of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);const tasks=c.window.TASKS.filter(t=>['HTTP','gRPC','Сети','Observability'].includes(t.topic));assert.equal(tasks.length,112);assert.equal(new Set(tasks.map(t=>t.templateId)).size,45);let n=0,computed=0;
for(const t of tasks){const f=c.transportReasoningV2(t),visible=c.taskExplanationFrames(t,t.steps?.[0]||t),q=t.question,nums=(q.match(/\d+(?:[.,]\d+)?/g)||[]).map(s=>Number(s.replace(',','.'))),gen=t.id.includes('-gen-');assert.equal(visible.kind,'reasoning',t.id);assert.equal(visible.frames.length,f.length,t.id);assert.ok(f.length>=4&&f.every(x=>x.note.length>15),t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);let answer;
 if(t.templateId==='obs2-sli'){const total=nums[0],good=q.includes('нарушили')?total-nums[1]:nums[1];answer=q.includes('до 3 знаков')?(Math.round(good*100000/total)/1000).toFixed(3)+'%':good/total*100+'%';}
 if(gen){switch(t.templateId){
  case 'http2-etag':answer=nums[0]===nums[1]?'Предусловие выполнено':'412 Precondition Failed';break;
  case 'http2-304':answer=nums[0]===nums[1]?'304':'200';break;
  case 'net-dns':answer=`Старый ответ может использоваться ещё примерно ${nums[0]-nums[1]} с`;break;
  case 'grpc2-stream':answer=q.includes('клиент отправляет поток')?(q.includes('сервер возвращает поток')?'Bidirectional streaming':'Client streaming'):(q.includes('сервер возвращает поток')?'Server streaming':'Unary');break;
  case 'obs2-counter':answer=nums[1]-nums[0];break;
  case 'obs2-gauge':answer=nums[0]+nums[1]-nums[2];break;
  case 'obs2-alert':answer=Math.round(nums[2]/nums[1]/(1-nums[0]/100))+'×';break;
  case 'obs2-sampling':answer=nums[0]/100*nums[1];break;
  case 'obs2-saturation':answer=Math.max(0,nums[1]-nums[0]);break;
 }}
 if(answer!==undefined){assert.equal(String(answer),t.answers[0],t.id);computed++;}
 n+=f.length;
}
console.log(`PASS: ${tasks.length} HTTP/gRPC/network/observability positions / 45 families; ${n} reasoning steps and ${computed} independent calculations`);
