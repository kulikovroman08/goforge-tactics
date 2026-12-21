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
