// Build the standalone Spark client without an Android marker or remote SDK scripts.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
const out=path.resolve(process.argv[2]||'web-spark');
const files=require('../web-files.json');
const sdk=['firebase-app-compat.js','firebase-auth-compat.js'];
assert.ok(!fs.existsSync(out)||fs.readdirSync(out).length===0,'Choose an empty output directory');
fs.mkdirSync(out,{recursive:true});
for(const file of files){
 assert.match(file,/^[-\w.]+$/);
 const source=path.join(base,file),dest=path.join(out,file);
 if(file==='landing.html'){
  let html=fs.readFileSync(source,'utf8');
  for(const name of sdk){
   const url='https://www.gstatic.com/firebasejs/10.12.2/'+name;
   assert.ok(html.includes(url));
   html=html.replace(url,name);
  }
  fs.writeFileSync(dest,html);
 }else if(file==='sw.js'){
  const list=[...files.filter(f=>f!=='robots.txt'&&f!=='sw.js'),...sdk];
  const sw=fs.readFileSync(source,'utf8').replace(/const FILE_INTI=.*;/,'const FILE_INTI='+JSON.stringify(list)+';');
  assert.ok(sdk.every(f=>sw.includes(f)));
  fs.writeFileSync(dest,sw);
 }else fs.copyFileSync(source,dest);
}
for(const name of sdk)fs.copyFileSync(path.join(base,'node_modules/firebase',name),path.join(out,name));
console.log('Spark',fs.readdirSync(out).length,'files including both local Firebase SDKs.');
