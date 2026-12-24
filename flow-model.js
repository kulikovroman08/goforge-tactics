(function(root){
const profiles={api:[2,4,500],db:[4,16,1000],cache:[2,8,5000],lb:[2,2,5000],replica:[4,16,1000],shard:[4,16,1000],router:[2,4,3000],queue:[4,8,2000],worker:[2,4,300],ws:[2,4,1000],object:[4,8,1000],cdn:[2,4,5000],outbox:[2,4,500],payment:[0,0,100]};
const config=n=>({cpu:profiles[n.type]?.[0]||0,ram:profiles[n.type]?.[1]||0,cap:profiles[n.type]?.[2]||1000000,limit:(profiles[n.type]?.[2]||1000000)*10,...n.resources});
const cost=n=>{const r=config(n);return 720*(r.cpu*1.24+r.ram*.33)};
function create(){return {time:0,queues:{},stats:{},stored:{},done:0,lost:0,events:0,edges:{},failed:{},incidents:[],blocked:{},rejected:0,dependencyErrors:0,dependencyTimeouts:0,requestLost:0,eventLost:0,offered:0}}
function tick(g,p,s,mode="peak"){
 const down=n=>n.down||s.failed[n.id], log=(id,msg,kind="warning")=>{s.incidents.push({time:s.time+1,id,msg,kind});if(s.incidents.length>100)s.incidents.shift()},by=Object.fromEntries(g.nodes.map(n=>[n.id,n])),q=s.queues,stats={},edges={},next={};const rate=root.GoForgeModel.calc(p);
 const drop=(k,v,rejected=false)=>{s.lost+=v;if(k==="e")s.eventLost+=v;else s.requestLost+=v;if(rejected)s.rejected+=v};
 const add=(id,k,v,from)=>{if(v<=0)return;if(!by[id]||down(by[id])){drop(k,v,true);return}next[id]??={r:0,w:0,e:0};next[id][k]+=v;if(from)edges[from+"→"+id]=(edges[from+"→"+id]||0)+v};
 const targets=(n,types)=>g.edges.filter(e=>e[0]===n.id&&by[e[1]]&&!down(by[e[1]])&&types.includes(by[e[1]].type)).map(e=>by[e[1]]);
 const route=(n,types,k,v,fan=false)=>{if(v<=0)return;const t=targets(n,types);if(!t.length){drop(k,v,true);return}for(const x of t)add(x.id,k,fan?v:v/t.length,n.id)};
 const r=mode==="drain"?0:mode==="peak"?rate.pr:rate.r,w=mode==="drain"?0:mode==="peak"?rate.pw:rate.w;s.offered+=r+w;
 const previousDone=s.done,previousExcess=s.metrics?.excess||0;
 const client=by.client;if(client&&!down(client)){route(client,["lb","api"],"r",r);route(client,["lb","api"],"w",w)}else{drop("r",r,true);drop("w",w,true)}
 for(const n of g.nodes){if(n.type==="client")continue;const old=q[n.id]||{r:0,w:0,e:0},total=old.r+old.w+old.e,cap=down(n)?0:config(n).cap,ratio=total?Math.min(1,cap/total):0,a={r:old.r*ratio,w:old.w*ratio,e:old.e*ratio};q[n.id]={r:Math.max(0,old.r-a.r),w:Math.max(0,old.w-a.w),e:Math.max(0,old.e-a.e)};
 const processed=a.r+a.w+a.e;
 stats[n.id]={incoming:total,processed,cap,util:cap?total/cap:0,backlog:total-processed};
 if(down(n))continue;
 if(n.type==="lb"){route(n,["api"],"r",a.r);route(n,["api"],"w",a.w)}
 else if(n.type==="api"){const caches=targets(n,["cache"]),reads=targets(n,["replica","db","router"]),writes=targets(n,["db","router"]);const cacheReads=caches.length?a.r*Math.max(0,Math.min(100,p.hit))/100:0;const miss=a.r-cacheReads;
 if(caches.length)route(n,["cache"],"r",cacheReads);if(reads.length)route(n,["replica","db","router"],"r",miss);else drop("r",miss,true);
 if(writes.length)route(n,["db","router"],"w",a.w);else drop("w",a.w,true);
 // Approximate waiting request slots, not actual Go goroutine or connection counts.
 const unavailable=(!reads.length?miss:0)+(!writes.length?a.w:0);
 const delay=ds=>ds.length?Math.max(...ds.map(d=>(s.stats[d.id]?.backlog||0)/Math.max(1,config(d).cap))):0;
 const timeout=Math.max(1,Number(n.resources?.timeout)||2);
 const readDelay=delay(reads),writeDelay=delay(writes);
 const slow=(reads.length&&readDelay>=timeout?miss:0)+(writes.length&&writeDelay>=timeout?a.w:0);
 s.dependencyErrors+=unavailable;
 // Estimated timeout exposure, not a second count of lost requests.
 s.dependencyTimeouts+=slow;
 const waiting=unavailable+slow;
 s.blocked[n.id]=Math.max(0,(s.blocked[n.id]||0)*Math.max(0,1-1/Math.max(5,timeout))+waiting);
 stats[n.id].dependencyDelay=Math.max(readDelay,writeDelay);
 stats[n.id].dependencyErrors=unavailable;
 stats[n.id].dependencyTimeouts=slow;
 if(waiting>0&&!(s.stats[n.id]?.dependencyErrors||s.stats[n.id]?.dependencyTimeouts))log(n.id,"Зависимость недоступна или очередь превышает бюджет ожидания; оценка таймаутов "+Math.round(slow)+", ошибок "+Math.round(unavailable));
 if(targets(n,["queue"]).length)route(n,["queue"],"e",a.w);
 }
 else if(n.type==="router"){route(n,["shard"],"r",a.r);route(n,["shard"],"w",a.w)}
 else if(["db","shard"].includes(n.type)){s.done+=a.r+a.w;s.stored[n.id]=(s.stored[n.id]||0)+a.w;if(targets(n,["outbox"]).length)route(n,["outbox"],"e",a.w)}
 else if(["cache","replica"].includes(n.type)){s.done+=a.r}
 else if(n.type==="outbox")route(n,["queue"],"e",a.e);
 else if(n.type==="queue"){s.events+=a.e;s.kafkaPending??={};s.kafkaPending[n.id]=(s.kafkaPending[n.id]||0)+a.e;const workers=targets(n,["worker"]);if(workers.length){const available=workers.reduce((sum,w)=>sum+Math.max(0,config(w).cap-(q[w.id]?.e||0)),0);const send=Math.min(s.kafkaPending[n.id],available);route(n,["worker"],"e",send);s.kafkaPending[n.id]-=send}}
 else if(n.type==="worker"){s.delivered=(s.delivered||0)+a.e;if(targets(n,["ws"]).length)route(n,["ws"],"e",a.e)}
 else if(n.type==="ws"){s.realtime=(s.realtime||0)+a.e}
 else s.done+=processed;
 }
 for(const [id,v] of Object.entries(next)){q[id]??={r:0,w:0,e:0};for(const k of ["r","w","e"])q[id][k]+=v[k]}
 for(const n of g.nodes){if(n.type==="client")continue;const z=q[n.id]||{r:0,w:0,e:0};const cfg=config(n);let backlog=z.r+z.w+z.e+(s.kafkaPending?.[n.id]||0);const limit=Math.max(1,cfg.limit);const pressure=backlog+(s.blocked[n.id]||0);if(backlog>limit){const excess=backlog-limit;const sum=z.r+z.w+z.e;const drop=Math.min(sum,excess);if(sum>0)for(const k of ["r","w","e"]){const removed=z[k]*drop/sum;z[k]-=removed;if(k==="e")s.eventLost+=removed;else s.requestLost+=removed;}const eventDrop=excess-drop;if(eventDrop>0)s.kafkaPending[n.id]=Math.max(0,s.kafkaPending[n.id]-eventDrop);s.eventLost+=eventDrop;s.lost+=excess;s.rejected+=excess;}s.blocked[n.id]=Math.min(limit,s.blocked[n.id]||0);if(!down(n)&&pressure>=limit){if(n.resources?.protect){if(backlog>limit)log(n.id,"Лимит очереди: лишние операции отклонены, блок остаётся доступен");s.blocked[n.id]=0;}else if(p.cascade){s.failed[n.id]=true;log(n.id,"Критический лимит "+Math.round(limit)+" превышен: учебный отказ. "+(s.blocked[n.id]?"Причина: ожидание зависимостей / заполнение пула.":"Причина: накопление очереди."),"failure");}}stats[n.id].backlog=z.r+z.w+z.e+(s.kafkaPending?.[n.id]||0);stats[n.id].blocked=s.blocked[n.id]||0;stats[n.id].queueDelay=!down(n)&&stats[n.id].cap?stats[n.id].backlog/stats[n.id].cap:null;stats[n.id].failed=!!(n.down||s.failed[n.id]);stats[n.id].arrival=Object.values(next[n.id]||{}).reduce((a,b)=>a+b,0);stats[n.id].util=Math.max(stats[n.id].util,stats[n.id].cap?stats[n.id].arrival/stats[n.id].cap:0)}
 let inFlight=0,excess=0,kafkaLag=0,eventInFlight=0;
 for(const n of g.nodes){if(n.type==="client")continue;const st=stats[n.id],z=q[n.id]||{r:0,w:0,e:0},total=z.r+z.w+z.e,capacity=st.failed?0:st.cap;st.excess=Math.max(0,total-capacity);st.pipeline=Math.min(total,capacity);st.kafkaLag=s.kafkaPending?.[n.id]||0;st.excessDelta=st.excess-(s.stats[n.id]?.excess||0);inFlight+=z.r+z.w;eventInFlight+=z.e;kafkaLag+=st.kafkaLag;excess+=st.excess;}
 s.metrics={inFlight,eventInFlight,excess,kafkaLag,excessDelta:excess-previousExcess,completedPerTick:s.done-previousDone,offeredPerTick:r+w};s.history??=[];s.history.push({time:s.time+1,...s.metrics,requestLost:s.requestLost,eventLost:s.eventLost,failed:Object.values(stats).filter(x=>x.failed).length,timeouts:s.dependencyTimeouts,offered:s.offered,done:s.done});if(s.history.length>120)s.history.shift();s.stats=stats;s.edges=edges;s.time++;return s
}
function record(s,id,kind,msg){s.incidents.push({time:s.time,id,kind,msg});if(s.incidents.length>100)s.incidents.shift()}
function recover(s,id){delete s.failed[id];s.blocked[id]=0;record(s,id,"recovery","Ручное восстановление; накопленные операции сохранены в учебной модели");}
function disconnect(s,id){record(s,id,"failure","Ручное отключение компонента");}
function diagnose(g,s){const issues=[];for(const n of g.nodes){const x=s.stats[n.id];if(!x)continue;const name=n.id;if(x.failed)issues.push({id:name,level:"bad",text:name+": компонент недоступен. Проверь отказ и журнал событий."});else if(x.excess>1e-6||x.util>1+1e-8)issues.push({id:name,level:"bad",text:name+": нагрузка превышает ёмкость ("+Math.round(x.util*100)+"%, B="+Math.round(x.excess)+"). Проверь мощность и зависимости."});else if(x.kafkaLag>1e-6)issues.push({id:name,level:"warn",text:name+": события ждут worker. Проверь доступность и мощность потребителей."});else if(x.dependencyTimeouts>0||x.dependencyErrors>0)issues.push({id:name,level:"warn",text:name+": зависимость медленная или недоступна. Проверь downstream."});}return issues}
root.GoForgeFlow={profiles,config,cost,create,tick,recover,disconnect,diagnose};
})(typeof window!=="undefined"?window:globalThis);
