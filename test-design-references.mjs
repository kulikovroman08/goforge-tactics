import assert from "node:assert/strict";
import "./design-model.js";
import "./design-references.js";
const M=globalThis.GoForgeModel,R=globalThis.GoForgeReferences;
for(const c of M.cases)for(const level of ["base","scale","reliable"]){
const {graph:g,description,experiment}=R.build(c.id,level);
assert.ok(description&&experiment);
assert.equal(new Set(g.nodes.map(n=>n.id)).size,g.nodes.length);
assert.ok(g.nodes.length<=18);
for(const n of g.nodes){assert.ok(M.types[n.type]);assert.ok(n.x>=0&&n.x<=268&&n.y>=0&&n.y<=402);assert.ok(M.reachable(g,"client",n.id),c.id+" "+level+" "+n.id);}
for(const [a,b] of g.edges){assert.notEqual(a,b);assert.ok(g.nodes.some(n=>n.id===a)&&g.nodes.some(n=>n.id===b));}
assert.ok(M.inspect(g,{...c,apiCapacity:500,dbCapacity:1000},c).validApi.length);
}
console.log("OK: all 18 reference graphs");
