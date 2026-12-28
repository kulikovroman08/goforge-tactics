import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const fresh=()=>({version:1,attempts:[],reports:[],recent:[],active:null,mode:'mix',topic:null});
const active=(id,solved=false)=>({id,solved,order:[0,1,2,3],bad:[],hint:false});
async function scenario(local,remote,{conflict=false,fail=false,timeout=false}={}){
 let row={progress:clone(remote),revision:1},writes=0,renders=0,saves=0,gets=0;
 const xp={textContent:''};
 const ctx=vm.createContext({AbortController,setTimeout:timeout?(fn)=>setTimeout(fn,5):setTimeout,clearTimeout,state:clone(local),page:'game',checkStorage:()=>true,valid:()=>true,save:()=>{saves++;return true},render:()=>renders++,document:{getElementById:id=>id==='xp'?xp:null},fetch:async(url,opts)=>{
 if(fail)throw Error('offline');
 if(timeout)return new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}));
 if(opts.method==='GET'){gets++;return {ok:true,json:async()=>[clone(row)]};}
 writes++;if(conflict&&writes===1){row.revision++;return {ok:true,json:async()=>[]};}
 row=JSON.parse(opts.body);return {ok:true,json:async()=>[clone(row)]};
 }});
 vm.runInContext(fs.readFileSync('sync.js','utf8'),ctx);
 vm.runInContext('cloudSession={user:{id:"test"},access_token:"fake",expires_at:Date.now()/1000+3600}',ctx);
 await vm.runInContext('cloudSync()',ctx);
 return {state:ctx.state,row,writes,renders,saves,gets,status:vm.runInContext('cloudStatus',ctx),busy:vm.runInContext('cloudBusy',ctx)};
}
const attempt={id:'ptr-copy-01',templateId:'ptr-copy',at:20,clean:true};
let x=await scenario({...fresh(),active:active('ptr-copy-01'),sessionAt:10},{...fresh(),active:active('slice-index-02'),sessionAt:20,attempts:[attempt]});
assert.equal(x.state.active.id,'ptr-copy-01');assert.equal(x.state.attempts.length,1);assert.equal(x.renders,0);assert.equal(x.writes,0);
console.log('PASS: unfinished local task preserved, remote XP merged');
x=await scenario({...fresh(),active:active('ptr-copy-01',true),sessionAt:10},{...fresh(),active:active('slice-index-02'),sessionAt:20});
assert.equal(x.state.active.id,'slice-index-02');assert.equal(x.renders,1);
console.log('PASS: changed active task triggers render');
x=await scenario({...fresh(),reportDeletes:[{id:'x',step:0,at:20}]},{...fresh(),reports:[{id:'x',step:0,at:10}]},{conflict:true});
assert.equal(x.state.reports.length,0);assert.equal(x.row.progress.reports.length,0);assert.equal(x.writes,2);assert.equal(x.gets,2);
console.log('PASS: deletion survives revision conflict and retry');
x=await scenario(fresh(),fresh());assert.equal(x.writes,0);assert.equal(x.saves,0);
console.log('PASS: unchanged sync skips writes and saves');
x=await scenario({...fresh(),attempts:[attempt]},fresh(),{fail:true});assert.equal(x.state.attempts.length,1);assert.equal(x.busy,false);assert.match(x.status,/offline/);
console.log('PASS: offline failure preserves progress and releases busy flag');

x=await scenario({...fresh(),attempts:[attempt]},fresh(),{timeout:true});assert.equal(x.state.attempts.length,1);assert.equal(x.busy,false);assert.match(x.status,/timeout/);
console.log("PASS: stalled request aborts and releases busy flag");

// Presentation histories merge by position and latest timestamp regardless of
// which session supplies the active task; attempts/XP are still independent.
x=await scenario({...fresh(),active:active('ptr-copy-01'),sessionAt:30,shownTasks:[{id:'ptr-copy-01',at:10},{id:'ptr-copy-02',at:25}]},{...fresh(),active:active('slice-index-02'),sessionAt:40,attempts:[attempt],shownTasks:[{id:'ptr-copy-01',at:35},{id:'slice-index-02',at:40}]});
assert.equal(x.state.active.id,'ptr-copy-01');
assert.equal(x.state.attempts.length,1);
assert.deepEqual(clone(x.state.shownTasks),[{id:'ptr-copy-02',at:25},{id:'ptr-copy-01',at:35},{id:'slice-index-02',at:40}]);
assert.deepEqual(x.row.progress.shownTasks,clone(x.state.shownTasks));
assert.equal(x.writes,1);
x=await scenario({...fresh(),sessionAt:2,shownTasks:[{id:'ptr-copy-02',at:2}]},{...fresh(),sessionAt:3,attempts:[attempt]});
assert.equal(x.state.attempts.length,1);
assert.deepEqual(clone(x.state.shownTasks),[{id:'ptr-copy-02',at:2}]);
console.log('PASS: cross-device presentation history merge; legacy remote progress preserved');
