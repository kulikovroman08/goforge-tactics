import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
const origin=process.env.GOFORGE_TEST_URL||"http://127.0.0.1:8766";
const server=process.env.GOFORGE_TEST_URL?null:spawn("python3",["-m","http.server","8766","--bind","127.0.0.1"],{stdio:"ignore"});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,...(process.env.GOFORGE_CHROME?{executablePath:process.env.GOFORGE_CHROME}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});
 const page=await context.newPage(),errors=[];
 page.on("pageerror",error=>errors.push(String(error)));
 await page.goto(origin);
 await page.waitForFunction(()=>typeof TASKS!=="undefined"&&TASKS.length===2526);
 // Use a fresh anonymous browser context and seed an active position. Answer
 // through the normal UI, never the finish() method or a real user's state.
 const ids=await page.evaluate(()=>{
  const topics=[...new Set(TASKS.map(t=>t.topic))];
  const sample=topics.map(topic=>TASKS.find(t=>t.topic===topic&&!t.lab).id);
  const allTemplates=[...new Set(TASKS.map(t=>t.templateId))].map(id=>TASKS.find(t=>t.templateId===id).id);
  return [...new Set([...sample,...allTemplates,"go-channel-buffer-gen-01","go-channel-close-gen-01","go-channel-nil-gen-02","conc4-select-priority-gen-01","conc4-channel-happens-before-gen-01","conc-select-default-gen-02","go-runtime-escape-gen-01","algo-merge-07","algo-insertion-step-01","algo-window-max-01","combo-reverse-01","go-assign-if-01","slice-copy-short-01","go-copy-overlap-01","backend-lab-kafka-outbox","backend-lab-sd-messenger","design-load-01","sd-slo-budget-01","combo-capacity-10","sd-optimistic-gen-04","last-design-gap-gen-03","arch-unread-gen-04","last-design-canary-gen-04","design-shard-gen-04","sd-capacity-storage-10","cr4-append-return-gen-02","last-review-map-order-gen-04","cr4-defer-loop-gen-03","last-review-append-shared-gen-02","cr4-recover-scope-gen-01","last-review-loop-copy-struct-gen-02","last-review-defer-eval-gen-01","cr4-slice-empty-gen-01","cr4-range-address-gen-02","cr4-nil-map-write-gen-02","sql2-join-where-gen-02","final-interface-nil-pointer-03"].map(id=>byId.has(id)?id: TASKS.find(t=>t.templateId===id)?.id).filter(Boolean))];
 });
 const coverage=await page.evaluate(ids=>({covered:new Set(ids.map(id=>byId.get(id).templateId)).size,total:new Set(TASKS.map(t=>t.templateId)).size}),ids);
 assert.equal(coverage.covered,coverage.total,"Every task family represented in browser test");
 console.log("Mobile template coverage:",coverage.covered,"/",coverage.total);
 async function prepare(id){
  return page.evaluate(id=>{
   const t=byId.get(id);
   state.active={id,order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false,step:0,moves:[],totalErrors:0,usedHelp:false};
   save();go("game");
   return steps(t).map(s=>s.answers[0]);
  },id);
 }
 for(const id of ids){
  const answers=await prepare(id);
  for(const answer of answers){
   // Correct option is deliberately placed first without changing the bank.
   const b=page.getByRole("button",{name:answer,exact:true});
   assert.ok(await b.count()>0,id+" missing answer");
   await b.first().click();
  }
  assert.equal(await page.evaluate(()=>state.active.solved),true,id);
  const trace=page.locator(".task-trace");
  assert.ok(await trace.isVisible(),id);
  assert.ok((await trace.locator(".trace-note").first().innerText()).trim().length>0,id);
  if(await trace.getByRole("heading",{name:"Как рассуждать в этой задаче"}).isVisible()){
   assert.equal(await trace.getByText("Переменные и данные исходного кода",{exact:true}).count(),0,id);
  }
  if(id==="slice-copy-short-01"){
   await trace.getByRole("button",{name:"Дальше →",exact:true}).click();
   await trace.getByRole("button",{name:"Дальше →",exact:true}).click();
   assert.ok(await trace.getByText("n",{exact:true}).isVisible());
   await trace.getByRole("button",{name:"← Назад",exact:true}).click();
   await trace.getByRole("button",{name:"← Назад",exact:true}).click();
  }
  const frames=await page.evaluate(()=>{const t=byId.get(state.active.id);return taskExplanationFrames(t,steps(t).at(-1)).frames.length});
  if(id==="slice-reuse-01"||id==="slice-cap-limit-01"){assert.ok(await trace.getByRole("heading",{name:"Схема памяти"}).isVisible(),id);assert.ok(await trace.getByText("s → массив A",{exact:false}).count()===0,id);assert.ok(await trace.getByText("a → массив A",{exact:false}).isVisible(),id);}
  assert.ok(frames>=2,id);
  const algorithmCode=await page.evaluate(()=>{const t=byId.get(state.active.id);return taskExplanationFrames(t,steps(t).at(-1)).frames.every(f=>Number.isInteger(f.sourceLine))});
  async function checkActive(){if(!algorithmCode)return;assert.equal(await trace.locator(".trace-current").count(),1,id);assert.equal(await trace.locator(".trace-fragment").count(),1,id);assert.ok(await trace.locator(".trace-statement").isVisible(),id);const width=await trace.locator(".trace-code").evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));assert.ok(width.scroll<=width.client+2,id+" code horizontally clipped");}
  await checkActive();
  for(let i=1;i<frames;i++){await trace.getByRole("button",{name:"Дальше →",exact:true}).click();await checkActive();}
  assert.ok(await trace.getByRole("button",{name:"С начала",exact:true}).isVisible(),id);
  await trace.getByRole("button",{name:"← Назад",exact:true}).click();
  assert.ok(await trace.getByRole("button",{name:"Дальше →",exact:true}).isVisible(),id);
  const dimensions=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(dimensions.scroll<=dimensions.w+2,id+" horizontal overflow");
  console.log("Solved and reviewed",id,frames,"frames");
 }
 const assisted=await prepare("ptr-copy-01");
 await page.getByRole("button",{name:"Разобрать пошагово · подсказка",exact:true}).click();
 assert.ok(await page.locator(".task-trace").isVisible());
 await page.getByRole("button",{name:assisted[0],exact:true}).first().click();
 assert.equal(await page.evaluate(()=>state.attempts.at(-1).clean),false);
 assert.equal(await page.evaluate(()=>state.attempts.at(-1).hint),true);
 assert.equal(await page.evaluate(()=>state.attempts.filter(a=>a.clean).length),ids.length);
 await page.reload();assert.equal(await page.evaluate(()=>state.attempts.length),ids.length+1);
 assert.deepEqual(errors,[]);
 console.log("PASS: mobile answer/trace/back/next/assisted scoring/reload;",ids.length,"unassisted positions plus one assisted");
 await context.close();
}finally{await browser?.close();server?.kill();}
