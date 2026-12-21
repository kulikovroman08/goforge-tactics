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
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"goforge-"));
try{
  const file=path.join(dir,"main.go");
  fs.writeFileSync(file,["package main","import \"fmt\"",...declarations,...checks,"func main(){",...checks.map((_,i)=>"check"+i+"()"),"}"].join("\n"));
  const actual=execFileSync("go",["run",file],{encoding:"utf8",timeout:120000}).trimEnd();
  assert.equal(actual,expected.join("\n"),"Go output mismatch");
}finally{fs.rmSync(dir,{recursive:true,force:true})}
console.log("OK: "+tasks.length+" positions; "+new Set(tasks.map(t=>t.templateId)).size+" templates; "+checks.length+" Go output checks");
