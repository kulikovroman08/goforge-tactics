import fs from 'node:fs';import assert from 'node:assert/strict';
const names=['index.html','app.js','theory.js','sw.js'];
const files=Object.fromEntries(names.map(name=>[name,fs.readFileSync(name,'utf8')]));
const current=files['index.html'].match(/window\.GOFORGE_BUILD="(v\d+\.\d+)"/)?.[1];
assert.ok(current,'Release marker missing');
const next=process.argv[2];
if(next&&next!=='--check'){
 assert.match(next,/^v\d+\.\d+$/);
 for(const name of names){files[name]=files[name].replaceAll(current,next);fs.writeFileSync(name,files[name]);}
}
const version=next&&next!=='--check'?next:current;
assert.ok(files['index.html'].includes('>'+version+'</small>'),'Header version');
assert.ok(files['app.js'].includes('window.GOFORGE_APP_BUILD="'+version+'"'));
assert.ok(files['theory.js'].includes('window.GOFORGE_THEORY_BUILD="'+version+'"'));
assert.ok(files['sw.js'].includes('const BUILD="'+version+'"'));
const scripts=[...files['index.html'].matchAll(/<script src="([^"?]+)\?v=([^"]+)"/g)];
assert.equal(scripts.length,12);
for(const [,file,tag] of scripts){assert.equal(tag,version,file);assert.ok(files['sw.js'].includes('"'+file+'"'),file+' must be precached');}
console.log('PASS: versioned release bundle',version);
