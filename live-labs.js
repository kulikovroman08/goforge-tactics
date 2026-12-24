(function(root){
const fresh=()=>({cache:false,cached:null,price:1500,requests:0,reads:0,hits:0,stock:1,orders:0,unsafe:false,readers:[],saved:false,pending:false,events:0,offset:0,effects:0,processed:false,handled:false,dedup:false,step:0,down:false,note:"",active:[],direction:"",fault:"",waiting:"",delivered:0,lastPrice:null});
const pathNames=["Клиент готовит JSON","Gateway принял HTTP","Go API проверил права","gRPC-сервис принял вызов","PostgreSQL: COMMIT","gRPC-сервис получил результат БД","Go API получил ответ gRPC","Gateway получил HTTP 201","Клиент получил HTTP 201"];
const stepNodes=[0,1,2,3,4,3,2,1,0];
function action(s,mode,a){s.active=[];s.direction="";s.note="";s.fault="";s.waiting="";
if(mode==="cache"){
if(a==="toggle"){s.cache=!s.cache;if(!s.cache)s.cached=null;s.note="Redis "+(s.cache?"включён":"отключён")}
if(a==="read"){s.requests++;s.direction="response";if(s.cache&&s.cached!==null){s.hits++;s.lastPrice=s.cached;s.active=["client","api","redis"];s.note="HIT: ответ из Redis."}else{s.reads++;s.lastPrice=s.price;if(s.cache)s.cached=s.price;s.active=["client","api","db"];s.note="MISS: прочитали PostgreSQL"+(s.cache?", записали копию в Redis.":".")}}
if(a==="price"){s.price+=100;s.active=["db"];s.note="Цена в БД изменена; кеш не инвалидирован."}
if(a==="ttl"){s.cached=null;s.active=["redis"];s.note="Ключ удалён. Следующее чтение — miss."}
if(s.cache&&s.cached!==null&&s.cached!==s.price)s.waiting="redis";
}
if(mode==="sql"){
if(a==="toggle"){s.unsafe=!s.unsafe;s.note="Режим записи изменён."}
if(a==="read"){s.readers=s.stock>0?["A","B"]:[];s.note="Оба прочитали остаток "+s.stock;s.active=["client","api","db"];s.direction="response"}
if(a==="A"||a==="B"){if(s.unsafe?s.readers.includes(a):s.stock>0){s.stock--;s.orders++;s.readers=s.readers.filter(x=>x!==a);s.note=a+": бронь подтверждена."}else s.note=a+": отказ, мест нет или нет прочитанного остатка.";s.active=["client","api","db"];s.direction="response"}
if(a==="rollback"&&s.orders){s.stock++;s.orders--;s.note="Учебная отмена последней брони (не rollback уже committed транзакции).";s.active=["db"]}
if(s.stock<0){s.fault="db";s.note+=" Нарушен инвариант: остаток отрицательный."}
}
if(mode==="kafka"){
if(a==="toggle"){s.dedup=!s.dedup;s.note="Дедупликация "+(s.dedup?"включена":"выключена")}
if(a==="write"&&!s.saved){s.saved=true;s.pending=true;s.active=["api","db"];s.note="Сообщение и Outbox записаны одной транзакцией."}
if(a==="publish"&&s.pending){s.pending=false;s.events++;s.active=["publisher","kafka"];s.direction="event";s.note="Событие опубликовано."}
if(a==="consume"&&s.offset<s.events){if(!s.dedup||!s.processed)s.effects++;s.processed=true;s.handled=true;s.active=["kafka","consumer"];s.direction="event";s.note="Обработка завершена; offset ещё не сохранён."}
if(a==="crash"){s.handled=false;s.fault="consumer";s.note="Consumer перезапущен. Committed offset не изменился."}
if(a==="commit"&&s.handled&&s.offset<s.events){s.offset++;s.active=["consumer","kafka"];s.direction="commit";s.note="Offset сохранён."}
if(s.pending)s.waiting="publisher";else if(s.offset<s.events)s.waiting="kafka";
if(s.effects>1){s.fault="consumer";s.note+=" Дублирован бизнес-эффект."}
}
if(mode==="path"&&a==="next"){s.step=(s.step+1)%pathNames.length;s.active=["n"+stepNodes[s.step]];s.direction=s.step>4?"response":"request";s.note=pathNames[s.step]}
if(mode==="ops"){
if(a==="toggle"){s.down=!s.down;s.saved=true;s.pending=true;s.events=0;s.delivered=0;s.note=s.down?"Сообщение сохранено; publisher недоступен.":"Publisher доступен. Нажми опубликовать."}
if(a==="write"){s.saved=true;s.pending=true;s.events=0;s.delivered=0;s.active=["api","db"];s.note="Сообщение и Outbox сохранены."}
if(a==="publish"){if(s.pending&&!s.down){s.pending=false;s.events=1;s.active=["publisher","kafka"];s.direction="event";s.note="Событие доставлено в Kafka."}else s.note=s.down?"Publisher недоступен.":"Нет pending события."}
if(a==="consume"&&s.events){s.delivered=1;s.active=["kafka","consumer"];s.direction="event";s.note="Уведомление создано."}
if(a==="recover"){s.down=false;s.note="Publisher восстановлен. Опубликуй pending событие."}
if(s.down)s.fault="publisher";if(s.pending)s.waiting="publisher";else if(s.events&&!s.delivered)s.waiting="kafka";
}
return s}
function view(s,mode){const node=(id,title,sub,actions=[])=>({id,title,sub,actions,status:s.fault===id?"fault":s.waiting===id?"wait":s.active.includes(id)?"active":"idle"});let nodes,edges;
if(mode==="cache"){nodes=[node("client","Клиент",s.lastPrice===null?"Нет ответа":"Цена "+s.lastPrice+" ₽",[["read","Открыть товар"]]),node("api","Go API","Запросов: "+s.requests+" · hit: "+s.hits),node("db","PostgreSQL","Цена "+s.price+" ₽ · чтений "+s.reads,[["price","Цена +100 ₽"]]),node("redis","Redis",!s.cache?"Отключён":s.cached===null?"Ключ отсутствует":"Копия "+s.cached+" ₽"+(s.cached!==s.price?" · устарела":""),[["toggle",s.cache?"Выключить Redis":"Включить Redis"],["ttl","Удалить ключ / TTL"]])];edges=[["client","api"],["api","db"],["api","redis"]]}
if(mode==="sql"){nodes=[node("client","Покупатели A и B","Прочитали: "+(s.readers.join(", ")||"—"),[["read","Оба читают"],["A","Бронь A"],["B","Бронь B"]]),node("api","Go API",s.unsafe?"SELECT → UPDATE":"Условный UPDATE",[["toggle","Сменить режим"]]),node("db","PostgreSQL","Остаток "+s.stock+" · броней "+s.orders,[["rollback","Отменить бронь"]])];edges=[["client","api"],["api","db"]]}
if(mode==="kafka"||mode==="ops"){const k=mode==="kafka";nodes=[node("api","Go API",s.saved?"Сообщение принято":"Ожидание",[["write","Записать + Outbox"]]),node("db","PostgreSQL / Outbox","Сообщений "+Number(s.saved)+" · pending "+Number(s.pending)),node("publisher","Publisher",s.down?"Недоступен":s.pending?"Ждёт публикации":"Pending: 0",k?[["publish","Отправить в Kafka"]]:[["toggle",s.down?"Включить publisher":"Сбой publisher"],["recover","Восстановить"],["publish","Опубликовать"]]),node("kafka","Kafka","Событий "+s.events+" · lag "+(k?s.events-s.offset:s.events-s.delivered)),node("consumer","Consumer",k?"Offset "+s.offset+" · эффектов "+s.effects+" · dedup "+(s.dedup?"ON":"OFF"):"Уведомлений "+s.delivered,k?[["toggle","Dedup "+(s.dedup?"ON":"OFF")],["consume","Обработать"],["crash","Сбой / restart"],["commit","Commit offset"]]:[["consume","Создать уведомление"]])];edges=[["api","db"],["db","publisher","event"],["publisher","kafka","event"],["kafka","consumer","event"]]}
if(mode==="path"){nodes=["Клиент","Gateway","Go API","gRPC-сервис","PostgreSQL"].map((n,i)=>node("n"+i,n,stepNodes[s.step]===i?pathNames[s.step]:"",stepNodes[s.step]===i?[["next",s.step===8?"Новый запрос":"Передать дальше"]]:[]));edges=nodes.slice(1).map((n,i)=>["n"+i,n.id]);}
return {nodes,edges,note:s.note,direction:s.direction,active:s.active,fault:s.fault,waiting:s.waiting,step:s.step}}
root.GoForgeLiveLabs={fresh,action,view};
})(typeof window!=="undefined"?window:globalThis);
