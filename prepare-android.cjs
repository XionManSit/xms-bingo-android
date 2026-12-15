const fs=require('node:fs'),path=require('node:path');
const base=__dirname,out=path.join(base,'www'),files=JSON.parse(fs.readFileSync(path.join(base,'web-files.json')));
if(new Set(files).size!==files.length||files.some(f=>!/^[-\w.]+$/.test(f)))throw Error('Manifest file tidak valid');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const f of files){let s=path.join(base,f),d=path.join(out,f);if(!fs.statSync(s).isFile())throw Error(f);fs.copyFileSync(s,d);}
for(const f of files.filter(f=>f.endsWith('.html'))){const d=path.join(out,f);let html=fs.readFileSync(d,'utf8');html=html.replace(/<script src="xms-platform145\.js\?v=145"><\/script>/, '<script>window.__XMS_EMBEDDED_145__=true;</script><script src="xms-platform145.js?v=145"></script>');if(!html.includes('__XMS_EMBEDDED_145__'))throw Error('Marker gagal '+f);html=html.replace(/,\s*viewport-fit=cover/g,'');html=html.replace(/<link\b[^>]*href=["']https:\/\/fonts\.googleapis\.com[^"']*["'][^>]*>/gi,'');html=html.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.2\/(firebase-(?:app|auth)-compat\.js)/g,'$1');fs.writeFileSync(d,html);}
for(const f of ['firebase-app-compat.js','firebase-auth-compat.js']){const s=path.join(base,'node_modules','firebase',f);if(!fs.existsSync(s))throw Error('SDK lokal belum ada. Jalankan npm install: '+f);fs.copyFileSync(s,path.join(out,f));}
// Service Worker not needed for embedded app; do not create an extra persistent cache of packaged art.
console.log('Embedded www: '+fs.readdirSync(out).length+' files. Local Firebase SDK included.');
