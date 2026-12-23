import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
const server=spawn("python3",["-m","http.server","8765","--bind","127.0.0.1"],{stdio:"ignore"});
let browser;
try {
  for(let i=0;i<50;i++){try{if((await fetch("http://127.0.0.1:8765")).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true});
  for(const mobile of [false,true]){
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile});
    const page=await context.newPage(), errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto("http://127.0.0.1:8765");
    await page.getByRole("button",{name:"System Design · конструктор",exact:true}).click();
    await page.getByRole("button",{name:"4 Схема",exact:true}).click();
    if(mobile)await page.locator(".mobile-design-tools").getByRole("button",{name:"Эталоны",exact:true}).click();
    await page.getByRole("button",{name:"Пример минимальной схемы",exact:true}).click();
    if(mobile)await page.getByRole("button",{name:"Закрыть",exact:true}).click();
    const sim=page.locator("[data-flow-live]");
    await page.waitForFunction(()=>{const c=document.querySelector(".design-canvas"),s=c.querySelector("svg");return s.style.height.endsWith("px")&&s.getBoundingClientRect().height<=c.clientHeight+2});
    const bounds=await sim.boundingBox();assert.ok(bounds.y+bounds.height<=(mobile?844:900)+2,"RUN controls inside viewport");
    await sim.getByRole("button",{name:"Метрики",exact:true}).click();
    const time=async()=>Number((await sim.locator("pre").first().innerText()).match(/Время: (\d+)/)[1]);
    assert.equal(await time(),0);
    await sim.getByRole("button",{name:"+1 секунда",exact:true}).click();
    assert.equal(await time(),1);
    await sim.getByRole("button",{name:/RUN/}).click();
    await page.waitForFunction(()=>Number(document.querySelector("[data-flow-live] pre").textContent.match(/Время: (\d+)/)[1])>=2);
    await sim.getByRole("button",{name:/Pause/}).click();
    const stopped=await time();
    await page.waitForTimeout(1200);
    assert.equal(await time(),stopped);
    await sim.getByRole("button",{name:"Сброс",exact:true}).click();
    assert.equal(await time(),0);
    assert.equal(await page.locator('svg[aria-label="Архитектурная схема"] g[role="button"]').count(),3);
    await (mobile?page.locator(".mobile-design-tools"):page.locator(".design-side")).getByRole("button",{name:"Эталоны",exact:true}).click();
    await page.getByRole("button",{name:"Загрузить эталон",exact:true}).waitFor();
    page.once("dialog",d=>d.accept());
    await page.getByRole("button",{name:"Загрузить эталон",exact:true}).click();
    assert.equal(await page.locator(".design-canvas svg g[role=button]").count(),3);
    await page.locator(".design-canvas svg g[role=button]").first().press("Enter");
    await page.getByRole("button",{name:"Соединить →",exact:true}).click();
    await page.locator(".design-canvas svg g[role=button]").last().press("Enter");
    await (mobile?page.locator(".mobile-design-tools"):page.locator(".design-side")).getByRole("button",{name:"Связи",exact:true}).click();
    assert.equal(await page.getByRole("button",{name:"Удалить связь",exact:true}).count(),3);
    await (mobile?page.locator(".mobile-design-tools"):page.locator(".design-side")).getByRole("button",{name:"Эталоны",exact:true}).click();
    page.once("dialog",d=>d.accept());
    await page.getByRole("button",{name:"Учиться пошагово",exact:true}).click();
    assert.equal(await page.locator(".design-canvas svg g[role=button]").count(),1);
    await page.getByRole("button",{name:"Добавить следующий блок",exact:true}).click();
    assert.equal(await page.locator(".design-canvas svg g[role=button]").count(),2);
    await page.getByRole("button",{name:"Добавить следующий блок",exact:true}).click();
    assert.equal(await page.locator(".design-canvas svg g[role=button]").count(),3);
    assert.deepEqual(errors,[]);
    await context.close();
  }
  console.log("OK: desktop and mobile viewport RUN / Pause / Step / Reset");
} finally {if(browser)await browser.close();server.kill()}
