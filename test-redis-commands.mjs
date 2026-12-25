// Run only on an isolated CI service; all keys use unique test prefixes and are deleted.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
assert.equal(process.env.GOFORGE_REDIS_TEST,'disposable-ci');
const cli=(...a)=>execFileSync('redis-cli',['-h','127.0.0.1','-p','6379','--raw',...a.map(String)],{encoding:'utf8',timeout:10000}).trim();
const c={window:{}};for(const f of ['tasks.js','backend-labs.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);let count=0;
for(const t of c.window.TASKS.filter(t=>t.topic==='Redis'&&t.id.includes('-gen-'))){const a=(t.question.match(/\d+/g)||[]).map(Number),k=`goforge-ci:${process.pid}:${t.id}`;let result;
try{switch(t.templateId){
case 'redis-set-nx':{let successes=0;for(let i=0;i<a[0];i++)if(cli('SET',k,`token${i}`,'NX')==='OK')successes++;result=successes;break;}
case 'redis2-atomic-incr':cli('SET',k,a[0]);for(let i=0;i<a[1];i++)cli('INCR',k);result=cli('GET',k);break;
case 'redis2-sorted-set':for(let i=0;i<a[0];i++)cli('ZADD',k,i,`user${i}`);result=cli('ZREVRANGE',k,0,a[1]-1).split('\n').filter(Boolean).length;break;
case 'redis2-streams-pending':{cli('XGROUP','CREATE',k,'g','0','MKSTREAM');let ids=[];for(let i=0;i<a[0];i++)ids.push(cli('XADD',k,'*','v',i));cli('XREADGROUP','GROUP','g','c','COUNT',a[0],'STREAMS',k,'>');if(a[1]>0)cli('XACK',k,'g',...ids.slice(0,a[1]));result=cli('XPENDING',k,'g').split('\n')[0];break;}
case 'redis-lock-release':cli('SET',k,'B');assert.equal(cli('EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end",1,k,'A'),'0');assert.equal(cli('GET',k),'B');count++;break;
}if(result!==undefined){assert.equal(String(result),t.answers[0],t.id);count++;}}finally{cli('DEL',k);}}
console.log(`PASS: ${count} real Redis command checks (isolated service; Kafka reasoning checked separately)`);
