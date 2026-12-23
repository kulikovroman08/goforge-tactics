import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
const context={window:{}};
vm.runInNewContext(fs.readFileSync("tasks.js","utf8"),context);
vm.runInNewContext(fs.readFileSync("backend-labs.js","utf8"),context);
const tasks=context.window.TASKS;
assert.ok(Array.isArray(tasks)&&tasks.length>=300);
assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);
for(const t of tasks){
  assert.ok(t.id&&t.templateId&&t.topic&&t.skill&&t.question&&t.hint&&t.explanation,t.id);
  assert.ok(Array.isArray(t.answers)&&t.answers.length===4&&new Set(t.answers).size===4,t.id);
  assert.ok(t.answers.every(a=>typeof a==="string"&&a.trim()),t.id);
  assert.equal(new Set(t.answers.map(a=>a.trim().replace(/\s+/g," "))).size,4,t.id+": normalized duplicate answers");
}
for(const t of tasks.filter(t=>t.steps)){
  assert.ok(t.steps.length>=2&&t.steps.length<=5,t.id);
  for(const step of t.steps){
    assert.ok(step.question&&step.hint,t.id);
    assert.ok(step.answers.length===4&&new Set(step.answers).size===4&&step.answers.every(x=>typeof x==="string"&&x.trim()),t.id);
  }
  assert.deepEqual(Array.from(t.answers),Array.from(t.steps[0].answers));
}
const declarations=[],checks=[],expected=[],ids=[];
const addCheck=(t,code,want)=>{ids.push(t.id);checks.push(code);expected.push(want)};
for(const t of tasks){
  if(t.question!=="Что выведет код?"&&!["go-defer","go-defer-args"].includes(t.templateId))continue;
  let code=t.code;
  const idx=checks.length;
  const parts=code.split(/\/\/ (?:внутри main|main):/);
  if(parts.length===2){
    let before=parts[0];code=parts[1];
    for(const name of ["add","User","MyError"]){
      const re=new RegExp("\\b"+name+"\\b","g");
      before=before.replace(re,name+idx);code=code.replace(re,name+idx);
    }
    declarations.push(before);
  }
  addCheck(t,"func check"+idx+"(){\n"+code+"\n}",t.templateId==="go-defer"?"3\n2\n1":t.answers[0]);
}
for(const t of tasks.filter(t=>t.steps&&t.templateId!=="combo-outbox")){
  const input=t.code, body=t.steps.map(s=>s.answers[0]).join("\n"), index=checks.length;
  let finish="",want="";
  if(t.templateId==="combo-reverse"){
    const a=input.match(/\{([^}]+)\}/)[1].split(",").map(Number);
    finish="fmt.Println(nums)";want="["+a.reverse().join(" ")+"]";
  }else if(t.templateId==="combo-copy-mutate"){
    const a=Number(input.match(/value := (\d+)/)[1]),n=Number(t.question.match(/на (\d+)/)[1]);
    finish="fmt.Println(value, old)";want=(a+n)+" "+a;
  }else if(t.templateId==="combo-filter"){
    const a=input.match(/\{([^}]+)\}/)[1].split(",").map(Number);
    finish="fmt.Println(result, ids)";want="["+a.filter(x=>x>0).join(" ")+"] ["+a.join(" ")+"]";
  }else if(t.templateId==="combo-frequency"){
    const key=input.match(/"k(\d+)"/)[1];
    finish='fmt.Println(counts["go"], counts["sql"], counts["k'+key+'"])';want="2 1 1";
  }else if(t.templateId==="combo-sum"){
    const a=input.match(/\{([^}]+)\}/)[1].split(",").map(Number);
    finish="fmt.Println(sum)";want=String(a.reduce((x,y)=>x+y,0));
  }else if(t.templateId==="combo-binary-search"){
    finish="fmt.Println(ans)";want="2";
  }else if(t.templateId==="combo-slice-clone"){
    const a=input.match(/\{([^}]+)\}/)[1].split(",").map(Number);
    finish="fmt.Println(src, dst)";want="["+a.join(" ")+"] ["+[a[2],a[1],a[2]].join(" ")+"]";
  }else if(t.templateId==="combo-mutex"){
    const n=Number(t.question.match(/прибавь (\d+)/)[1]);
    finish="fmt.Println(count)";want=String(n);
  }else{continue}
  addCheck(t,"func check"+index+"(){\n"+input+"\n"+body+"\n"+finish+"\n}",want);
}
// Explicit adapters for executable answer fragments; expected values are independent of answers.
for(const t of tasks){
 const i=checks.length, a=t.answers[0];let body,want;
 switch(t.templateId){
 case "ptr-add": body=t.code+"\n"+a+"\nfmt.Println(x)";want=String(Number(t.code.match(/x := (\d+)/)[1])+Number(t.question.match(/Прибавить (\d+)/)[1]));break;
 case "slice-index": body=t.code+"\nfmt.Println("+a+")";want=String(t.code.match(/\{([^}]+)\}/)[1].split(",").length-1);break;
 case "loop-bound": body=t.code+"\ncount:=0; for ; "+a+"; i++ {count++; if count>len(nums)+1 {panic(\"loop bound\")}}; fmt.Println(count)";want=String(t.code.match(/\{([^}]+)\}/)[1].split(",").length);break;
 case "swap": {const n=t.code.match(/\{([^}]+)\}/)[1].split(",").map(Number);[n[0],n[n.length-1]]=[n[n.length-1],n[0]];body=t.code+"\n"+a+"\nfmt.Println(nums)";want="["+n.join(" ")+"]";break;}
 case "two-pointers": {const n=[...t.code.matchAll(/:= (\d+)/g)].map(m=>Number(m[1]));body=t.code+"\n"+a+"\nfmt.Println(left,right)";want=(n[0]+1)+" "+(n[1]-1);break;}
 case "mutex": body=t.code+"\n"+a+"\nfmt.Println(counter)";want=t.question.match(/на (\d+)/)[1];break;
 default:continue;
 }
 addCheck(t,"func check"+i+"(){\n"+body+"\n}",want);
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"goforge-"));
const failures=[];
try{
 const file=path.join(dir,"main.go");
 // Compile once; execute each case in a separate process to isolate panics and hangs.
 fs.writeFileSync(file,["package main",'import ("fmt"; "sync"; "os")',...declarations,...checks,"func main(){switch os.Args[1]{",...checks.map((_,i)=>`case "${i}": check${i}()`),"}}"].join("\n"));
 const binary=path.join(dir,"checks");
 try{execFileSync("go",["build","-o",binary,file],{encoding:"utf8",timeout:120000,stdio:"pipe"})}catch(e){
  const source=fs.readFileSync(file,"utf8").split("\n");let current="declarations";const lines=source.map(line=>{const m=line.match(/^func check(\d+)\(/);if(m)current=ids[Number(m[1])];return current});
  const diagnostic=String(e.stderr||e.message).replace(/main\.go:(\d+):/g,(m,n)=>m+" ["+lines[Number(n)-1]+"] ");throw Error(diagnostic);
 }
 for(let i=0;i<checks.length;i++){
  try{const actual=execFileSync(binary,[String(i)],{encoding:"utf8",timeout:2000,stdio:"pipe"}).trimEnd();if(actual!==expected[i])failures.push({id:ids[i],expected:expected[i],actual});}
  catch(e){failures.push({id:ids[i],error:String(e.stderr||e.message).slice(0,1000)})}
 }
}finally{fs.rmSync(dir,{recursive:true,force:true})}
const checked=new Set(ids),report={total:tasks.length,checked:checked.size,unchecked:tasks.filter(t=>!checked.has(t.id)).map(t=>({id:t.id,topic:t.topic,templateId:t.templateId})),failures};
if(process.argv.includes("--report"))fs.writeFileSync("validation-report.json",JSON.stringify(report,null,2)+"\n");
if(failures.length){console.error(JSON.stringify(failures,null,2));process.exitCode=1}else console.log(`OK: ${tasks.length} positions; ${new Set(tasks.map(t=>t.templateId)).size} templates; ${checks.length} Go output checks; ${report.unchecked.length} not executed`);
