import assert from "node:assert/strict";
import "./design-model.js";
import "./flow-model.js";
import "./design-references.js";
const M=globalThis.GoForgeModel,R=globalThis.GoForgeReferences;
for(const c of M.cases)for(const level of ["base","scale","reliable"]){
const {graph:g,description,experiment,parameters:p}=R.build(c.id,level);
assert.ok(description&&experiment);
assert.equal(new Set(g.nodes.map(n=>n.id)).size,g.nodes.length);
assert.ok(g.nodes.length<=18);
for(const n of g.nodes){assert.ok(M.types[n.type]);assert.ok(n.x>=0&&n.x<=268&&n.y>=0&&n.y<=402);assert.ok(M.reachable(g,"client",n.id),c.id+" "+level+" "+n.id);}
for(const [a,b] of g.edges){assert.notEqual(a,b);assert.ok(g.nodes.some(n=>n.id===a)&&g.nodes.some(n=>n.id===b));}
assert.ok(M.inspect(g,{...p,apiCapacity:500,dbCapacity:1000},c).validApi.length);
const F=globalThis.GoForgeFlow;for(const mode of ["avg","peak"]){const s=F.create();for(let i=0;i<120;i++){F.tick(g,{...p,cascade:true},s,mode);assert.ok(Object.values(s.stats).every(x=>x.util<=.7+1e-8),c.id+" "+level+" "+mode+" utilization");}assert.ok(s.lost<1e-6);assert.equal(Object.keys(s.failed).length,0);assert.ok(s.dependencyErrors<1e-6);assert.ok(s.dependencyTimeouts<1e-6);const offered=s.offered;for(let i=0;i<20;i++)F.tick(g,p,s,"drain");assert.ok(Math.abs(s.done-offered)<1e-5,c.id+" "+level+" conservation");}const stress=F.create(),rate=M.calc(p),entry=g.edges.filter(e=>e[0]==="client").map(e=>g.nodes.find(n=>n.id===e[1])),entryCap=entry.reduce((sum,n)=>sum+F.config(n).cap,0),multiplier=Math.max(10,Math.ceil(2*entryCap/(rate.pr+rate.pw)));let overloaded=false;for(let i=0;i<120;i++){F.tick(g,{...p,dau:p.dau*multiplier,cascade:true},stress);overloaded ||= Object.values(stress.stats).some(x=>x.util>1);}assert.ok(overloaded&&stress.lost>0,c.id+" "+level+" stress "+multiplier);
}
console.log("OK: all 18 reference graphs");
