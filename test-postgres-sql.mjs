// SQL exercises are executed in a disposable local CI PostgreSQL 17 database.
// Never run against production or an arbitrary configured database.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
assert.equal(process.env.PGHOST,'127.0.0.1','Test only against ephemeral local service');
assert.equal(process.env.PGDATABASE,'goforge_test','Test only against designated disposable database');
const c={window:{}};for(const f of ['tasks.js','backend-labs.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),c);
const tasks=c.window.TASKS.filter(t=>t.topic==='PostgreSQL');let count=0;
const run=sql=>execFileSync('psql',['-X','-A','-t','-q','-v','ON_ERROR_STOP=1','-c',sql],{encoding:'utf8',timeout:10000}).trim();
for(const t of tasks){const q=t.question,gen=t.id.includes('-gen-'),a=(q.match(/-?\d+/g)||[]).map(Number);let sql='',transform=x=>x;
 if(t.templateId==='pg-count-null')sql=`SELECT count(CASE WHEN i<=${a[1]} THEN NULL ELSE 'x' END) FROM generate_series(1,${a[0]}) s(i)`;
 if(gen)switch(t.templateId){
 case 'pg-null':sql='SELECT '+q.match(/SELECT (COALESCE\([^)]*\))/)[1];break;
 case 'pg-left-join':case 'sql2-count-left':case 'sql2-join-where':{
  const where=t.templateId==='sql2-join-where'&&q.includes('в WHERE'),on=t.templateId==='sql2-join-where'&&!where;
  sql=`WITH users(id) AS (VALUES (1),(2)), orders(id,user_id,status) AS (SELECT i,1,'paid' FROM generate_series(1,${a[0]}) s(i)) SELECT count(${t.templateId==='sql2-count-left'?'o.id':'*'}) FROM users u LEFT JOIN orders o ON o.user_id=u.id ${on?"AND o.status='paid'":""} ${where?"WHERE o.status='paid'":""}`;break;}
 case 'sql2-unique-null':sql=`CREATE TEMP TABLE emails(email text UNIQUE); INSERT INTO emails SELECT NULL FROM generate_series(1,${a[0]}); SELECT count(*) FROM emails`;break;
 case 'pg-offset':sql=`SELECT count(*) FROM (SELECT i FROM generate_series(1,${a[0]}) s(i) ORDER BY i OFFSET ${a[1]} LIMIT ${a[2]}) q`;break;
 case 'pg-having':sql=`WITH data(group_id) AS (SELECT 'A' FROM generate_series(1,${a[0]}) UNION ALL SELECT 'B' FROM generate_series(1,${a[1]})) SELECT group_id FROM data GROUP BY group_id HAVING count(*) > ${a[2]} ORDER BY group_id`;transform=x=>'Только '+x;break;
 case 'sql2-window-row-number':sql=`SELECT count(*) FROM (SELECT row_number() OVER (PARTITION BY g ORDER BY i) rn FROM generate_series(1,${a[0]}) gg(g) CROSS JOIN generate_series(1,${a[1]}) ii(i)) q WHERE rn<=${a[2]}`;break;
 case 'sql2-not-in-null':sql=`SELECT COALESCE((${a[0]} NOT IN (1,${q.includes('NULL')?'NULL':'2'}))::text,'NULL')`;transform=x=>x.toUpperCase();break;
 case 'sql2-savepoint':sql=`CREATE TEMP TABLE items(id int); BEGIN; INSERT INTO items SELECT i FROM generate_series(1,${a[0]}) s(i); SAVEPOINT sp; INSERT INTO items SELECT i FROM generate_series(1,${a[1]}) s(i); ROLLBACK TO sp; COMMIT; SELECT count(*) FROM items`;break;
 case 'pg-lost-update':sql=`CREATE TEMP TABLE account(balance int); INSERT INTO account VALUES (${a[0]}); UPDATE account SET balance=${a[1]}; UPDATE account SET balance=${a[2]}; SELECT balance FROM account`;break;
 case 'pg-on-conflict':sql=`CREATE TEMP TABLE counters(id int PRIMARY KEY,count int); INSERT INTO counters VALUES (1,${a[1]}); INSERT INTO counters VALUES (1,${a[3]}) ON CONFLICT(id) DO UPDATE SET count=counters.count+EXCLUDED.count; SELECT count FROM counters`;break;
 case 'sql2-exists':sql=`WITH users(id) AS (VALUES(1)), orders(user_id) AS (SELECT 1 FROM generate_series(1,${a[0]})) SELECT count(*) FROM users u WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id=u.id)`;break;
 case 'sql2-rows-affected':sql=`CREATE TEMP TABLE accounts(id int,version int); INSERT INTO accounts VALUES (1,${a.at(-1)}); WITH upd AS (UPDATE accounts SET version=version+1 WHERE id=1 AND version=${a.at(-2)} RETURNING 1) SELECT count(*) FROM upd`;break;
 case 'sql2-conditional-update':sql=`CREATE TEMP TABLE accounts(id int,balance int); INSERT INTO accounts VALUES(1,${a[0]}); BEGIN ISOLATION LEVEL READ COMMITTED; UPDATE accounts SET balance=balance-${a[1]} WHERE id=1 AND balance>=${a[1]}; COMMIT; BEGIN ISOLATION LEVEL READ COMMITTED; UPDATE accounts SET balance=balance-${a[1]} WHERE id=1 AND balance>=${a[1]}; COMMIT; SELECT balance FROM accounts`;break;
 }
 if(sql){assert.equal(transform(run(sql)),t.answers[0],t.id+' real PostgreSQL');count++;}
}
console.log('PASS: real PostgreSQL 17 SQL result checks:',count,'(isolated database; concurrency timelines separately reasoned)');
