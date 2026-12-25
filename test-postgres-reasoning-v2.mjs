import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{}};for(const f of ['tasks.js','backend-labs.js','theory.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);const tasks=c.window.TASKS.filter(t=>t.topic==='PostgreSQL');assert.equal(tasks.length,170);assert.equal(new Set(tasks.map(t=>t.templateId)).size,46);let n=0,computed=0;
for(const t of tasks){const f=c.postgresReasoningV2(t),visible=c.taskExplanationFrames(t,t.steps?.[0]||t),q=t.question,nums=(q.match(/-?\d+/g)||[]).map(Number),gen=t.id.includes('-gen-');assert.equal(visible.kind,'reasoning',t.id);assert.equal(visible.frames.length,f.length,t.id);assert.ok(f.length>=4&&f.every(x=>x.note.length>15),t.id);assert.ok(!/NaN|undefined/.test(JSON.stringify(f)),t.id);let answer;
 if(t.templateId==='pg-pool')answer=nums[0]*nums[1];
 if(t.templateId==='pg-count-null')answer=nums[0]-nums[1];
 if(gen){switch(t.templateId){
  case 'sql2-conditional-update':answer=nums[0]-nums[1]-(nums[0]-nums[1]>=nums[1]?nums[1]:0);break;
  case 'pg-null':answer=Number(q.match(/COALESCE\(([^,]+),\s*(\d+)\)/).slice(1).find(x=>x.trim()!=='NULL'));break;
  case 'sql2-count-left':case 'sql2-unique-null':case 'sql2-savepoint':answer=nums[0];break;
  case 'pg-offset':answer=Math.min(Math.max(0,nums[0]-nums[1]),nums[2]);break;
  case 'pg-explain-rows':answer=nums[0]*nums[1];break;
  case 'sql2-rows-affected':answer=Number(nums.at(-1)===nums.at(-2));break;
  case 'pg-having':answer='Только '+[['A',nums[0]],['B',nums[1]]].filter(([,n])=>n>nums[2]).map(([name])=>name).join(', ');break;
  case 'pg-left-join':answer=nums[0]+1;break;
  case 'sql2-join-where':answer=nums[0]+Number(q.includes('в ON'));break;
  case 'sql2-window-row-number':answer=nums[0]*nums[2];break;
  case 'sql2-not-in-null':answer=q.includes('NULL')?'NULL':'TRUE';break;
  case 'sql2-lock-timeout':answer=nums[0]<nums[1]?'lock_timeout':'statement_timeout';break;
  case 'pg-lost-update':answer=nums[2];break;
  case 'pg-unique':case 'sql2-exists':answer=1;break;
  case 'pg-on-conflict':answer=nums[1]+nums[3];break;
  case 'sql2-work-mem':answer=nums[0]*nums[1]+' MiB';break;
  case 'sql2-skip-locked':answer=nums[0]-nums[1];break;
 }}
 if(answer!==undefined){assert.equal(String(answer),t.answers[0],t.id);if(/^\d+(?: MiB)?$/.test(String(answer)))assert.ok(f.some(x=>(x.note+' '+(x.calc||'')).includes(String(answer))),t.id);computed++;}
 n+=f.length;
}console.log('PASS:',tasks.length,'PostgreSQL positions / 46 families,',n,'reasoning steps; independent calculations:',computed);
