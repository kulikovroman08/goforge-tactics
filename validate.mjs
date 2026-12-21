import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
const context={window:{}};
vm.runInNewContext(fs.readFileSync("tasks.js","utf8"),context);
const tasks=context.window.TASKS;
assert.ok(Array.isArray(tasks)&&tasks.length>=300);
assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);
for(const t of tasks){
  assert.ok(t.id&&t.templateId&&t.topic&&t.skill&&t.question&&t.hint&&t.explanation,t.id);
  assert.ok(Array.isArray(t.answers)&&t.answers.length===4&&new Set(t.answers).size===4,t.id);
  assert.ok(t.answers.every(a=>typeof a==="string"&&a.trim()),t.id);
}
for(const t of tasks.filter(t=>t.steps)){
  assert.ok(t.steps.length>=2&&t.steps.length<=5,t.id);
  for(const step of t.steps){
    assert.ok(step.question&&step.hint,t.id);
    assert.ok(step.answers.length===4&&new Set(step.answers).size===4&&step.answers.every(x=>typeof x==="string"&&x.trim()),t.id);
  }
  assert.deepEqual(Array.from(t.answers),Array.from(t.steps[0].answers));
}
const declarations=[],checks=[],expected=[];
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
  checks.push("func check"+idx+"(){\n"+code+"\n}");
  expected.push(t.templateId==="go-defer"?"3\n2\n1":t.answers[0]);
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
  checks.push("func check"+index+"(){\n"+input+"\n"+body+"\n"+finish+"\n}");
  expected.push(want);
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"goforge-"));
try{
  const file=path.join(dir,"main.go");
  fs.writeFileSync(file,["package main","import (\"fmt\"; \"sync\")",...declarations,...checks,"func main(){",...checks.map((_,i)=>"check"+i+"()"),"}"].join("\n"));
  const actual=execFileSync("go",["run",file],{encoding:"utf8",timeout:120000}).trimEnd();
  assert.equal(actual,expected.join("\n"),"Go output mismatch");
}finally{fs.rmSync(dir,{recursive:true,force:true})}
console.log("OK: "+tasks.length+" positions; "+new Set(tasks.map(t=>t.templateId)).size+" templates; "+checks.length+" Go output checks");
