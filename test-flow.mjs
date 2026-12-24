import assert from "node:assert/strict";
import "./design-model.js";
import "./flow-model.js";
const F=globalThis.GoForgeFlow,M=globalThis.GoForgeModel;
const p={...M.cases[0],dau:86400,reads:10,writes:2,peak:1,hit:80};
const g={nodes:[{id:"client",type:"client"},{id:"a",type:"api",resources:{cap:100}},{id:"d",type:"db",resources:{cap:5}},{id:"o",type:"outbox"},{id:"k",type:"queue"},{id:"w",type:"worker"}],edges:[["client","a"],["a","d"],["d","o"],["o","k"],["k","w"]]};
const s=F.create();for(let i=0;i<10;i++)F.tick(g,p,s);
assert.ok(s.stats.d.backlog>0);assert.ok(s.stored.d>0);assert.ok(s.delivered>0);
assert.equal(F.cost({type:"api",resources:{cpu:2,ram:2}}),2260.8);
g.nodes[2].down=true;const stored=s.stored.d;F.tick(g,p,s);assert.equal(s.stored.d,stored);assert.ok(s.lost>0);
const bad={nodes:[{id:"client",type:"client"},{id:"a",type:"api"},{id:"l",type:"lb"},{id:"d",type:"db"}],edges:[["client","a"],["a","l"],["l","d"]]};const b=F.create();F.tick(bad,p,b);F.tick(bad,p,b);
assert.ok(b.lost>0);assert.equal(b.stored.d||0,0);console.log("OK flow queues, persistence, failures, cost, invalid path");

const lag=F.create();g.nodes[2].down=false;g.nodes[5].down=true;for(let i=0;i<12;i++)F.tick(g,p,lag);assert.ok(lag.kafkaPending.k>0);assert.equal(lag.delivered||0,0);g.nodes[5].down=false;for(let i=0;i<12;i++)F.tick(g,p,lag);assert.ok(lag.delivered>0);console.log("OK: Kafka backlog survives unavailable consumer");

const cascade={nodes:[{id:"client",type:"client"},{id:"a",type:"api",resources:{cap:100,limit:40}},{id:"d",type:"db",resources:{cap:1,limit:20}}],edges:[["client","a"],["a","d"]]};
const cs=F.create();for(let i=0;i<20;i++)F.tick(cascade,{...p,cascade:true},cs);assert.equal(cs.failed.d,true);assert.equal(cs.failed.a,true);assert.ok(cs.incidents.findIndex(x=>x.id==="d"&&x.kind==="failure")<cs.incidents.findIndex(x=>x.id==="a"&&x.kind==="failure"));F.recover(cs,"a");assert.ok(!cs.failed.a);assert.equal(cs.incidents.at(-1).kind,"recovery");
cascade.nodes[1].resources.protect=true;cascade.nodes[2].resources.protect=true;const safe=F.create();for(let i=0;i<20;i++)F.tick(cascade,{...p,cascade:true},safe);assert.ok(!safe.failed.a&&!safe.failed.d);assert.ok(safe.rejected>0);console.log("OK: cascade and load shedding");

for (const enabled of [false,true]) {
  const graph={nodes:[{id:"client",type:"client"},{id:"a",type:"api",resources:{cap:100,limit:50,protect:true}},{id:"d",type:"db",resources:{cap:1,limit:10,protect:true}},{id:"k",type:"queue",resources:{cap:100,limit:5,protect:true}}],edges:[["client","a"],["a","d"],["a","k"]]};
  const state=F.create();
  for(let i=0;i<100;i++){
    F.tick(graph,{...p,cascade:enabled},state);
    for(const n of graph.nodes.filter(n=>n.type!=="client")){
      assert.ok(state.stats[n.id].backlog<=F.config(n).limit+1e-8,"bounded backlog "+n.id);
      assert.ok(state.stats[n.id].blocked<=F.config(n).limit+1e-8,"bounded waiting "+n.id);
    }
  }
  assert.ok(state.rejected>0);
  assert.ok(!state.failed.d&&!state.failed.k);
}
console.log("OK: finite queues and Kafka backlog with cascade on/off");

const delaysGraph={nodes:[{id:"client",type:"client"},{id:"a",type:"api",resources:{cap:100,timeout:2}},{id:"d",type:"db",resources:{cap:1,limit:100}}],edges:[["client","a"],["a","d"]]};
const ds=F.create();
for(let i=0;i<12;i++)F.tick(delaysGraph,{...p,cascade:false},ds);
assert.ok(ds.stats.d.queueDelay>=2);
assert.ok(ds.dependencyTimeouts>0);
delaysGraph.nodes[2].down=true;
F.tick(delaysGraph,p,ds);
assert.ok(ds.dependencyErrors>0);
assert.equal(ds.stats.d.failed,true);
assert.equal(ds.stats.d.queueDelay,null);
console.log("OK: estimated delays, timeout exposure and unavailable dependencies");

const recoveryGraph={nodes:[{id:"client",type:"client"},{id:"a",type:"api",resources:{cap:100}},{id:"d",type:"db",resources:{cap:1,limit:20}},{id:"k",type:"queue",resources:{cap:10,limit:3}}],edges:[["client","a"],["a","d"],["a","k"]]};
const rs=F.create();
for(let i=0;i<20;i++)F.tick(recoveryGraph,{...p,cascade:true},rs);
assert.ok(rs.failed.d);assert.ok(rs.requestLost>0);assert.ok(rs.eventLost>0);
assert.ok(Math.abs(rs.lost-rs.requestLost-rs.eventLost)<1e-7);
const offered=rs.offered;
recoveryGraph.nodes[2].resources.cap=100;
F.recover(rs,"d");F.recover(rs,"a");F.recover(rs,"k");
for(let i=0;i<10;i++)F.tick(recoveryGraph,{...p,cascade:true},rs,"drain");
assert.equal(rs.offered,offered);assert.ok(rs.stats.d.backlog<1e-8);assert.ok(!rs.failed.d);
F.disconnect(rs,"d");assert.equal(rs.incidents.at(-1).kind,"failure");
console.log("OK: separate loss counters, recovery and drain mode");

const stableGraph={nodes:[{id:"client",type:"client"},{id:"a",type:"api",resources:{cap:100}},{id:"d",type:"db",resources:{cap:100}}],edges:[["client","a"],["a","d"]]};const st=F.create();for(let i=0;i<220;i++)F.tick(stableGraph,p,st);assert.ok(Math.abs(st.metrics.inFlight-24)<1e-6);assert.equal(st.metrics.excess,0);assert.equal(st.metrics.excessDelta,0);assert.ok(Math.abs(st.metrics.completedPerTick-12)<1e-6);assert.ok(Math.abs(st.offered-st.done-st.requestLost-st.metrics.inFlight)<1e-6);for(let i=0;i<5;i++)F.tick(stableGraph,p,st,"drain");assert.equal(st.metrics.inFlight,0);assert.equal(st.metrics.excess,0);stableGraph.nodes[2].resources.cap=5;const over=F.create();for(let i=0;i<8;i++)F.tick(stableGraph,p,over);assert.ok(over.metrics.excess>0&&over.metrics.excessDelta>0);assert.equal(over.metrics.kafkaLag,0);assert.ok(lag.metrics.kafkaLag>=0);console.log("OK: distinguish pipeline, excess capacity, growth, completed rate and drain");

assert.ok(st.history.length<=120);assert.equal(st.metrics.offeredPerTick,0);assert.equal(over.metrics.offeredPerTick,12);assert.ok(F.diagnose(stableGraph,over).some(x=>x.id==="d"));assert.equal(F.diagnose(stableGraph,st).length,0);assert.equal(over.history.at(-1).time,over.time);console.log("OK: bounded metric history and overload diagnostics");
