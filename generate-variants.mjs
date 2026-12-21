import fs from "node:fs";
import assert from "node:assert/strict";
const file="tasks.js";
const tasks=JSON.parse(fs.readFileSync(file,"utf8").replace(/^window\.TASKS = /,"").trim().replace(/;$/,""));
const initial=tasks.length;
const plans={
"sd-slo-budget":(i)=>{const d=30+i*7,p=[99,99.9,99.99][i%3],v=d*1440*(100-p)/100;return [`SLO ${p}% за ${d} суток по времени. Какой бюджет недоступности в минутах (округли до сотых)?`,[v,v*10,v/10,d*1440].map(x=>x.toFixed(2)),"Умножь время на долю допустимой недоступности.",`Бюджет: ${v.toFixed(2)} минут.`]},
"pg-count-null":i=>{const n=20+i*7,m=i+3;return [`В выборке ${n} строк, ${m} из них содержат NULL в поле phone. Чему равна разность COUNT(*) - COUNT(phone)?`,[m,n-m,n,0].map(String),"COUNT(*) считает все строки.","Разность равна числу NULL."]},
"complex-nested-full":i=>{const n=4+i;return [`Сколько вызовов work() выполнится при n=${n}?`,[n*n,n,2*n,n*(n-1)].map(String),"На каждую внешнюю итерацию приходится n внутренних.","n × n вызовов.",`for i:=0;i<${n};i++ {\n for j:=0;j<${n};j++ { work() }\n}`]},
"complex-triangle":i=>{const n=5+i;return [`Сколько раз выполнится work() при n=${n}?`,[n*(n-1)/2,n*n,n*(n+1)/2,n].map(String),"Сложи числа от нуля до n−1.","Сумма арифметической прогрессии.",`for i:=0;i<${n};i++ {\n for j:=0;j<i;j++ { work() }\n}`]},
"complex-halving":i=>{const e=i+4,n=2**e;return [`Сколько итераций выполняется для n=${n}?`,[e,e+1,n,n/2].map(String),"Каждая итерация делит n на 2.","До единицы потребуется log₂(n) шагов.",`for n:=${n};n>1;n/=2 { work() }`]},
"complex-sequential":i=>{const n=i+5,m=i+20;return [`Сколько вызовов work() в двух последовательных циклах длины ${n} и ${m}?`,[n+m,n*m,n,m].map(String),"Числа итераций складываются.","Последовательные циклы дают O(n+m)."]},
"complex-two-pointers-linear":i=>{const n=i+15;return [`Два указателя независимо движутся только вправо, каждый не более ${n} шагов. Верхняя граница суммарного числа шагов?`,[2*n,n*n,n,3*n].map(String),"Сложи максимальные перемещения.","Два монотонных указателя дают O(n)."]},
"complex-recursion-stack":i=>{const n=i+12;return [`Рекурсивная функция f(n) вызывает f(n-1) при n>0. Сколько одновременно активных вызовов f при достижении f(0) из f(${n}), без оптимизации?`,[n+1,n,n-1,2*n].map(String),"Не забудь базовый вызов f(0).","Глубина стека линейна."]},
"kafka3-offset-next":i=>{const n=100+i*31;return [`Все записи до offset ${n} включительно надёжно обработаны. Какую следующую позицию нужно закоммитить?`,[n+1,n,n-1,n+2].map(String),"Kafka хранит позицию следующего чтения.","Коммит последнего обработанного offset плюс один."]},
"kafka3-parallel-offset":i=>{const n=50+i*17;return [`Offset ${n} ещё обрабатывается, ${n+1} и ${n+2} завершены, все предыдущие записи обработаны. Какова максимальная безопасная позиция коммита?`,[n,n+1,n+2,n+3].map(String),"Не перескакивай через незавершённую запись.","Коммит указывает на первую ещё не обработанную запись."]},
"kafka3-min-isr":i=>{const rf=i+3,min=rf-1,isr=rf-2;return [`Replication factor=${rf}, min.insync.replicas=${min}, ISR=${isr}, acks=all. Что произойдёт при записи?`,["Успешное подтверждение невозможно при таком ISR","Запись гарантированно подтверждается одним leader","Consumer должен подтвердить запись","Топик автоматически удаляется"],"ISR меньше установленного минимума.","Недостаточное число синхронных реплик ограничивает доступность записи."]},
"conc4-semaphore":i=>{const n=i+2,m=n+7;return [`Буферизованный канал-семафор ёмкости ${n}, одновременно стартуют ${m} задач. Каждая держит один permit до завершения. Сколько задач максимум выполняется одновременно?`,[n,m,1,n+1].map(String),"Ёмкость ограничивает число занятых permits.","Остальные задачи ждут освобождения permit."]},
"obs2-sli":i=>{const total=20000+i*5000,bad=20+i*15,v=bad/total*100;return [`За период ${bad} из ${total} подходящих запросов нарушили SLO. Какова доля плохих запросов в процентах (до тысячных)?`,[v,100-v,v*10,v/10].map(x=>x.toFixed(3)+"%"),"Раздели число плохих запросов на общее и умножь на 100.","Это error ratio, а не success ratio."]},
"last-review-time-duration":i=>{const n=i+2;return [`Как записать задержку ровно ${n} миллисекунд в Go?`,[`time.Sleep(${n} * time.Millisecond)`,`time.Sleep(${n})`,`time.Sleep(${n} * time.Second)`,`time.Sleep(${n} * time.Microsecond)`],"time.Duration измеряется в наносекундах.","Используй явную единицу."]},
"test2-boundary":i=>{const n=5+i*10;return [`Функция допускает длину от 0 до ${n} включительно. Какой набор непосредственно проверяет обе границы?`,[[ -1,0,n,n+1],[0,1,n-1,n],[1,2,n-2,n-1],[0,n]].map(x=>x.join(", ")),"Проверь также ближайшие недопустимые значения.","Набор включает обе границы и значения непосредственно за ними."]},
"arch-quorum-intersection":i=>{const n=7+i*2,w=Math.floor(n/2)+2,r=n-w+2;return [`N=${n}, W=${w}, R=${r}. Минимальное гарантированное пересечение кворумов?`,["2","0","1",String(w)],"max(0,R+W−N).","Пересечение равно двум; это не доказывает линейризуемость."]},
"arch-bounded-retry":i=>{const a=i+2,b=i+4,c=2;return [`Три последовательных уровня повторов допускают соответственно ${a}, ${b}, ${c} попытки на один входящий вызов. Максимум вызовов последней зависимости?`,[a*b*c,a*b,a+b+c,a*b*c+1].map(String),"Перемножь число попыток на уровнях.","Повторы на нескольких уровнях усиливают нагрузку."]}
};
Object.assign(plans,{
"go-method-value":i=>{const a=10+i,b=40+i;return ["Что выведет код?",[String(a),String(b),"0","Ошибка компиляции"],"Value receiver получает копию.","Изменяется только копия структуры.",`type User struct { N int }\nfunc (u User) Set(n int) { u.N=n }\n// main:\nu:=User{N:${a}}\nu.Set(${b})\nfmt.Println(u.N)`]},
"go-method-pointer":i=>{const a=10+i,b=40+i;return ["Что выведет код?",[String(b),String(a),"0","Ошибка компиляции"],"Pointer receiver получает адрес.","Меняется исходная структура.",`type User struct { N int }\nfunc (u *User) Set(n int) { u.N=n }\n// main:\nu:=User{N:${a}}\nu.Set(${b})\nfmt.Println(u.N)`]},
"go-defer-args":i=>{const a=11+i,b=a*3;return ["Что выведет код?",[String(a),String(b),"0",String(a+b)],"Аргумент defer вычисляется сразу.","Позднее присваивание не меняет аргумент.",`x:=${a}\ndefer fmt.Println(x)\nx=${b}`]},
"complex-linear-space":i=>{const n=100+i*50;return [`Алгоритм хранит по одной записи на ключ. Сейчас ${n} ключей. При удвоении числа ключей сколько записей потребуется?`,[2*n,n,4*n,n+1].map(String),"Память линейно зависит от ключей.","Дополнительная память O(n)."]},
"complex-heap-topk":i=>{const k=4+i*3,n=1000+i*500;return [`Для top-${k} из ${n} элементов используется min-heap. Лишний кандидат заменяет минимум, а не увеличивает heap. Максимум элементов в heap?`,[k,n,k+1,n-k].map(String),"Храним только лучших кандидатов.","Размер ограничен k; обновление O(log k)."]},
"redis2-atomic-incr":i=>{const a=20+i*5,n=3+i;return [`Ключ Redis содержит ${a}. ${n} клиентов успешно выполнили INCR по одному разу, других операций нет. Итог?`,[a+n,a+1,a*n,n].map(String),"Каждый INCR атомарно добавляет единицу.","Приращения не теряются."]},
"sql2-conditional-update":i=>{const a=30+i*10,b=20+i*7;return [`Баланс ${a}. Две конкурентные транзакции READ COMMITTED выполняют одинаковый условный UPDATE, списывая ${b} каждая. Обе завершаются commit, других записей нет. Итоговый баланс?`,[a-b,a-2*b,a,0].map(String),"После первой записи условие проверяется повторно.","Второе списание не проходит при недостаточном остатке.",`UPDATE accounts SET balance=balance-${b}\nWHERE id=1 AND balance >= ${b};`]},
"conc4-atomic-cas":i=>{const n=3+i;return [`Изначально atomic state=0. ${n} горутин по разу вызывают CompareAndSwap(0, 1), больше никто состояние не меняет. Сколько успешных CAS?`,["1","0",String(n),String(n-1)],"После первого успеха ожидаемое значение не совпадает.","CAS атомарно проверяет и меняет состояние."]},
"conc4-close-broadcast":i=>{const n=4+i;return [`Канал done небуферизованный. ${n} горутин ожидают <-done. Владелец закрывает канал один раз. Сколько горутин получат возможность продолжить?`,[n,1,0,n-1].map(String),"Все чтения закрытого канала готовы.","Close является широковещательным сигналом."]},
"conc4-once":i=>{const n=5+i;return [`Один sync.Once, ${n} горутин вызывают Do с одной функцией. Она успешно завершается. Сколько раз выполнится функция?`,["1",String(n),"0",String(n-1)],"Все вызовы относятся к одному Once.","Once.Do синхронизирует однократное выполнение."]},
"complex-bfs-shortest":i=>{const n=4+i;return [`В невзвешенном графе BFS обнаружил цель на слое ${n}, старт на слое 0. Сколько рёбер в кратчайшем пути?`,[n,n+1,n-1,2*n].map(String),"Номер слоя — расстояние от старта.","BFS исследует вершины по возрастанию расстояния."]},
"last-design-tenant-quota":i=>{const n=100+i*50,q=10+i*5;return [`Общая очередь имеет ${n} мест. Лимит одного tenant равен ${q}. Других ограничений нет. Сколько задач одного tenant максимально может находиться в очереди?`,[q,n,n-q,q+1].map(String),"Применяется индивидуальный лимит.","Квота ограничивает захват общей очереди."]},
"obs2-counter":i=>{const a=1000+i*100,b=120+i*30;return [`Counter HTTP-запросов вырос с ${a} до ${a+b} за 60 секунд без reset. Сколько запросов зарегистрировано за интервал?`,[b,a+b,a,b*60].map(String),"Вычти начальное значение.","Counter накопительный."]},
"ops-requests":i=>{const n=3+i,c=250+i*50;return [`На узле доступно ${n*c} millicores CPU для размещения, Pod запрашивает ${c}m. Других ограничений нет. Сколько таких Pod помещается?`,[n,n+1,n-1,n*2].map(String),"Раздели доступный CPU на request.","Scheduler учитывает requests."]},
"last-design-versioned-events":i=>{const v=10+i*3;return [`Хранилище содержит полное состояние версии ${v}. Пришли полные состояния версий ${v+2}, ${v+1}, ${v+3}. Применяем только строго новые версии. Какая останется?`,[v+3,v+2,v+1,v].map(String),"Версия не должна уменьшаться.","Устаревшее состояние отбрасывается."]},
"arch-unread":i=>{const v=20+i*5;return [`Позиция чтения равна ${v}. Устройства прислали подтверждения ${v+4}, ${v-2}, ${v+2}. Сервер атомарно сохраняет максимум. Итог?`,[v+4,v-2,v+2,v].map(String),"Позиция чтения монотонна.","Старое подтверждение не уменьшает позицию."]},
"last-design-gap":i=>{const v=10+i*4;return [`Consumer применил дельты до sequence ${v}. Получил sequence ${v+3}. Какие события восстановить до применения новой дельты?`,[`${v+1}, ${v+2}`,String(v+3),`${v}, ${v+1}`,`${v+2}, ${v+3}`],"Дельты требуют непрерывной последовательности.","Восстанови отсутствующий диапазон."]},
"runtime-gomaxprocs":i=>{const n=2+i;return [`GOMAXPROCS=${n}. Запущено ${n+10} goroutine, выполняющих Go-код. Каков максимум одновременно исполняющих Go-код P?`,[n,n+10,1,n*2].map(String),"GOMAXPROCS определяет количество P.","Число goroutine и OS threads может быть больше."]},
"arch-batch-latency":i=>{const ms=10+i*20;return [`Producer начинает пустую пачку с одного события. Других событий нет, таймер отправки ${ms} мс. Какое дополнительное ожидание до начала отправки при идеальном таймере?`,[ms,0,ms*2,ms+1].map(x=>x+" мс"),"Пачка не заполнится раньше таймера.","Linger добавляет ожидание при низкой нагрузке."]}
});
for(const [id,make] of Object.entries(plans)){
 const base=tasks.find(t=>t.templateId===id);assert.ok(base,id);
 const existing=tasks.filter(t=>t.templateId===id);
 // Existing ten-variant families already meet the budget; do not inflate them.
 if(existing.filter(t=>!t.id.includes('-gen-')).length>=5)continue;
 for(let i=0;i<4;i++){
 const [question,answers,hint,explanation,code=""]=make(i);
 const key=id+"-gen-"+String(i+1).padStart(2,"0");
 const previous=tasks.find(t=>t.id===key);
 const task={...base,id:key,question,answers,hint,explanation,code};
 assert.equal(new Set(answers).size,4,key);
 if(previous)assert.deepEqual(previous,task,key);else tasks.push(task);
 }
}
assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);
assert.equal(new Set(tasks.map(t=>t.templateId)).size,500);
if(process.argv.includes("--check"))assert.equal(tasks.length,initial,"Run node generate-variants.mjs and commit tasks.js");
else fs.writeFileSync(file,"window.TASKS = "+JSON.stringify(tasks)+";\n");
console.log("Added "+(tasks.length-initial)+" positions; total "+tasks.length);
