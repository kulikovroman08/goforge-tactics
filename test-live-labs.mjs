import assert from "node:assert/strict";
import "./live-labs.js";
const L=globalThis.GoForgeLiveLabs;
for(const dedup of [false,true]){const s=L.fresh();s.dedup=dedup;for(const a of ["write","publish","consume","crash"])L.action(s,"kafka",a);assert.equal(s.offset,0);assert.equal(L.view(s,"kafka").fault,"consumer");L.action(s,"kafka","commit");assert.equal(s.offset,0);L.action(s,"kafka","consume");assert.equal(s.effects,dedup?1:2);L.action(s,"kafka","commit");assert.equal(s.offset,1)}
const p=L.fresh();for(let i=1;i<=8;i++){L.action(p,"path","next");assert.equal(p.direction,i<=4?"request":"response")}assert.deepEqual(p.active,["n0"]);
const o=L.fresh();L.action(o,"ops","toggle");L.action(o,"ops","publish");assert.equal(o.events,0);assert.equal(L.view(o,"ops").fault,"publisher");L.action(o,"ops","recover");L.action(o,"ops","publish");L.action(o,"ops","consume");assert.equal(o.delivered,1);
const c=L.fresh();for(const a of ["toggle","read","read","price"])L.action(c,"cache",a);assert.equal(c.hits,1);assert.equal(L.view(c,"cache").waiting,"redis");L.action(c,"cache","ttl");L.action(c,"cache","read");assert.equal(c.lastPrice,1600);
for(const unsafe of [false,true]){const s=L.fresh();s.unsafe=unsafe;for(const a of ["read","A","B"])L.action(s,"sql",a);assert.equal(s.stock,unsafe?-1:0);assert.equal(L.view(s,"sql").fault,unsafe?"db":"")}
console.log("OK: five live lab models, fault localization, return path, dedup and recovery");
