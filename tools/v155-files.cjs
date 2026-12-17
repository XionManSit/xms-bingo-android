// Keep the static web and Android asset manifests aligned.
const fs=require('node:fs');
const files=require('../web-files.json');
for(const name of process.argv.slice(2)){
 if(!/^[-\w.]+$/.test(name)||!fs.existsSync(name))throw Error(name);
 if(!files.includes(name))files.push(name);
}
fs.writeFileSync('web-files.json',JSON.stringify(files,null,2)+'\n');
const sw=fs.readFileSync('sw.js','utf8');
fs.writeFileSync('sw.js',sw.replace(/const FILE_INTI=.*;/,'const FILE_INTI='+JSON.stringify(files.filter(n=>!['robots.txt','sw.js'].includes(n)))+';'));
