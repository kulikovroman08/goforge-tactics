import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const origin='http://127.0.0.1:8767';
const server=spawn('python3',['-m','http.server','8767','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,...(process.env.GOFORGE_CHROME?{executablePath:process.env.GOFORGE_CHROME}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'}),page=await context.newPage();
 await page.goto(origin);await page.waitForFunction(()=>window.GOFORGE_BUILD&&window.GOFORGE_BUILD===window.GOFORGE_THEORY_BUILD&&window.GOFORGE_BUILD===window.GOFORGE_APP_BUILD);
 const version=await page.evaluate(()=>window.GOFORGE_BUILD);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
 const keys=await page.evaluate(()=>caches.keys());assert.ok(keys.includes('goforge-tactics-'+version));
 const paths=await page.evaluate(async version=>(await (await caches.open('goforge-tactics-'+version)).keys()).map(r=>r.url),version);assert.ok(paths.some(x=>x.endsWith('/theory.js?v='+version)));assert.ok(paths.some(x=>x.endsWith('/app.js?v='+version)));
 const ids=await page.evaluate(()=>[...document.querySelectorAll('script[src]')].map(e=>new URL(e.src).searchParams.get('v')));
 assert.equal(ids.length,12);assert.ok(ids.every(s=>s===version));
 // Offline must load the same complete, versioned bundle and not clear local state.
 const answer=await page.evaluate(()=>{const t=byId.get("ptr-copy-01");state.active={id:t.id,order:[0,1,2,3],bad:[],hint:false,shown:false,solved:false,step:0,moves:[],totalErrors:0,usedHelp:false};save();go("game");return t.answers[0]});
 await page.getByRole("button",{name:answer,exact:true}).first().click();
 assert.equal(await page.evaluate(()=>state.attempts.length),1);
 await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.GOFORGE_BUILD&&window.GOFORGE_BUILD===window.GOFORGE_THEORY_BUILD&&window.GOFORGE_BUILD===window.GOFORGE_APP_BUILD);
 assert.ok(await page.getByText('Тренировка',{exact:true}).isVisible());assert.equal(await page.evaluate(()=>state.attempts.length),1);assert.equal(await page.evaluate(()=>state.attempts[0].id),'ptr-copy-01');await context.close();
 // Emulate a CDN/cache mixing old theory with a new header; never display old trace as new.
 const mismatch=await browser.newContext({serviceWorkers:'block'}),bad=await mismatch.newPage();
 await bad.route('**/theory.js?v=*',async route=>{
  const response=await route.fetch(),body=await response.text();
  await route.fulfill({response,body:body.replace(/window\.GOFORGE_THEORY_BUILD="v[\d.]+"/,'window.GOFORGE_THEORY_BUILD="v0.0"')});
 });
 await bad.goto(origin);await bad.getByRole('button',{name:'Обновить страницу'}).waitFor();
 assert.ok(await bad.getByText(/Не все файлы обновились/).isVisible());
 assert.equal(await bad.getByText('Тренировка',{exact:true}).count(),0);
 await mismatch.close();console.log('PASS: versioned asset bundle, service-worker offline reload, mixed-version guard');
}finally{await browser?.close();server.kill()}
