import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const origin=process.env.GOFORGE_TEST_URL||'http://127.0.0.1:8768';
const server=process.env.GOFORGE_TEST_URL?null:spawn('python3',['-m','http.server','8768','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,...(process.env.GOFORGE_CHROME?{executablePath:process.env.GOFORGE_CHROME}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('dialog',d=>d.accept());
 await page.goto(origin);
 await page.waitForFunction(()=>typeof TASKS!=='undefined'&&TASKS.length===2526);
 const topics=await page.evaluate(()=>[...new Set(TASKS.map(t=>t.topic))].map(topic=>({topic,total:TASKS.filter(t=>t.topic===topic).length})));
 const topicButton=(topic,total,completed=0)=>page.getByRole('button',{name:topic+' · задачи '+total+' · пройдено '+completed+' · новых '+(total-completed),exact:true});
 const openTopics=()=>page.locator('nav button[data-page="topics"]').click();
 const active=()=>page.evaluate(()=>state.active.id);
 for(const {topic,total} of topics){
  await openTopics();await topicButton(topic,total).click();
  const first=await active();
  await openTopics();await topicButton(topic,total).click();
  const second=await active();assert.notEqual(first,second,topic);
  const family=await page.evaluate(id=>byId.get(id).templateId,first);
  assert.notEqual(await page.evaluate(()=>byId.get(state.active.id).templateId),family,topic);
  const answers=await page.evaluate(()=>steps(byId.get(state.active.id)).map(s=>s.answers[0]));
  for(const answer of answers)await page.getByRole('button',{name:answer,exact:true}).first().click();
  assert.equal(await page.evaluate(()=>state.active.solved),true,topic);
  await openTopics();
  assert.ok(await topicButton(topic,total,1).isVisible(),topic);
  const width=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(width.scroll<=width.w+2,topic+' overflow');
 }
 assert.equal(await page.evaluate(()=>state.attempts.filter(a=>a.clean).length),28);
 assert.equal(await page.locator('#xp').innerText(),'280 XP');
 await page.reload();await openTopics();
 assert.ok(await topicButton('HTTP',39,1).isVisible());
 await topicButton('HTTP',39,1).click();
 const previous=await active();
 await openTopics();await topicButton('HTTP',39,1).click();
 assert.notEqual(await active(),previous);
 assert.equal(await page.locator('#xp').innerText(),'280 XP');
 assert.deepEqual(errors,[]);
 console.log('PASS: 28 mobile topic entries, different first/second families, real answers, total/new/completed counters, XP, reload and reentry');
 await context.close();
}finally{await browser?.close();server?.kill()}
