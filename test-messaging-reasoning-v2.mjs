import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const f of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);const tasks=c.window.TASKS.filter(t=>['Kafka','Redis'].includes(t.topic));assert.equal(tasks.length,141);assert.equal(new Set(tasks.map(t=>t.templateId)).size,38);let n=0,computed=0;
for(const t of tasks){const f=c.messagingReasoningV2(t),visible=c.taskExplanationFrames(t,t.steps?.[0]||t),q=t.question,nums=(q.match(/\d+/g)||[]).map(Number),gen=t.id.includes('-gen-');assert.equal(visible.kind,'reasoning',t.id);assert.equal(visible.frames.length,f.length,t.id);assert.ok(f.length>=4&&f.every(x=>x.note.length>15),t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);let answer;
 switch(t.templateId){
  case 'go-kafka-group':answer=Math.min(nums[0],nums[1]);break;
  case 'kafka-lag':answer=t.answers[0].startsWith("+")?`+${nums[0]-nums[1]}`:`Растёт примерно на ${nums[0]-nums[1]} сообщений/с`;break;
  case 'kafka-compaction':case 'redis-set-nx':if(gen)answer=1;break;
  case 'redis2-pubsub':if(gen)answer=0;break;
  case 'kafka3-rebalance':if(gen)answer=Math.max(0,nums[1]-nums[0]);break;
  case 'kafka3-offset-next':answer=nums[0]+1;break;
  case 'kafka3-parallel-offset':if(gen)answer=nums[0];break;
  case 'kafka3-offset-reset':if(gen)answer=nums[0];break;
  case 'redis2-atomic-incr':if(gen)answer=nums[0]+nums[1];break;
  case 'redis2-streams-pending':if(gen)answer=nums[0]-nums[1];break;
  case 'redis-ttl-jitter':if(gen)answer=nums[1];break;
  case 'redis2-sorted-set':if(gen)answer=nums[1];break;
  case 'kafka-commit-early':if(gen)answer=nums[1];break;
 }
 if(answer!==undefined){assert.equal(String(answer),t.answers[0],t.id);computed++;}
 n+=f.length;
}
console.log(`PASS: ${tasks.length} Kafka/Redis positions / 38 families; ${n} reasoning steps and ${computed} independent calculations`);
