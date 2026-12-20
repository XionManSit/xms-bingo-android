const fs=require('node:fs'),path=require('node:path');
const base=__dirname,out=path.join(base,'www'),files=JSON.parse(fs.readFileSync(path.join(base,'web-files.json')));
if(new Set(files).size!==files.length||files.some(f=>!/^[-\w.]+$/.test(f)))throw Error('Manifest file tidak valid');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const f of files){let s=path.join(base,f),d=path.join(out,f);if(!fs.statSync(s).isFile())throw Error(f);fs.copyFileSync(s,d);}
const {versionName,versionCode}=JSON.parse(fs.readFileSync(path.join(base,'.xms-release.json'),'utf8'));
const embeddedCode=Number(process.env.XMS_VERSION_CODE??versionCode);
if(!Number.isSafeInteger(embeddedCode)||embeddedCode<1||embeddedCode>2100000000||
   versionName!==require('./package.json').version)throw Error('Metadata versi Android tidak valid');
const index=path.join(out,'index.html');
const shell=fs.readFileSync(index,'utf8');
const marker='window.XMS_BUILD=Object.freeze('+JSON.stringify({versionName,versionCode})+');';
if(!shell.includes(marker))throw Error('Versi shell tidak cocok dengan metadata');
fs.writeFileSync(index,shell.replace(marker,'window.XMS_BUILD=Object.freeze('+JSON.stringify({versionName,versionCode:embeddedCode})+');'));
for(const f of files.filter(f=>f.endsWith('.html'))){const d=path.join(out,f);let html=fs.readFileSync(d,'utf8');html=html.replace(/<script src="xms-platform145\.js\?v=145"><\/script>/, '<script>window.__XMS_EMBEDDED_145__=true;</script><script src="xms-platform145.js?v=145"></script>');if(!html.includes('__XMS_EMBEDDED_145__'))throw Error('Marker gagal '+f);html=html.replace(/,\s*viewport-fit=cover/g,'');html=html.replace(/<link\b[^>]*href=["']https:\/\/fonts\.googleapis\.com[^"']*["'][^>]*>/gi,'');html=html.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.2\/(firebase-(?:app|auth)-compat\.js)/g,'$1');fs.writeFileSync(d,html);}
for(const f of ['firebase-app-compat.js','firebase-auth-compat.js']){const s=path.join(base,'node_modules','firebase',f);if(!fs.existsSync(s))throw Error('SDK lokal belum ada. Jalankan npm install: '+f);fs.copyFileSync(s,path.join(out,f));}
// Android WebView can fail an importScripts request during a cold Worker
// start. Keep its two engine dependencies in the same packaged resource.
const workerPath = path.join(out, 'xms-extreme155.js');
const worker = fs.readFileSync(workerPath, 'utf8');
const imports = "if(!node)importScripts('xms-game132.js','xms-bot135.js');";
if (!worker.includes(imports)) throw Error('Unexpected AI Worker import bootstrap');
const workerParts = ['xms-game132.js', 'xms-bot135.js']
  .map(name => fs.readFileSync(path.join(out, name), 'utf8'));
workerParts.push(worker.replace(imports, ''));
fs.writeFileSync(workerPath, "'use strict';\n/* XMS embedded AI dependencies */\n" + workerParts.join('\n;\n'));
const bundledWorker = fs.readFileSync(workerPath, 'utf8');
if (!bundledWorker.includes('/* XMS embedded AI dependencies */') || bundledWorker.includes(imports))
  throw Error('AI Worker embedding verification failed');

// Android redraws entire boards on each move. Package one lossless bitmap
// per design so WebView can reuse it for every matching piece, tile or die.
async function packArtwork(){
 const sharp=require('sharp');
 const {make153}=require('./xms-142.js');
 require('./xms-art143.js');
 const art={...globalThis.XMSArt143};
 const generated=new Set();
 for(const key of Object.keys(art)){
  if(/^(chess|pawn|piece)-/.test(key)){
   const meta=await sharp(Buffer.from(art[key].split(',')[1],'base64')).metadata();
   if(meta.width!==256||meta.height!==256||!meta.hasAlpha)throw Error('Invalid V154 figurine '+key);
   generated.add(art[key]);continue;
  }
  const svg=make153(key);
  if(!svg)continue;
  const {data,info}=await sharp(Buffer.from(svg),{density:216})
   .resize(256,256).webp({lossless:true}).toBuffer({resolveWithObject:true});
  if(info.width!==256||info.height!==256||info.channels!==4)throw Error('Invalid bitmap '+key);
  art[key]='data:image/webp;base64,'+data.toString('base64');
  generated.add(art[key]);
 }
 if(generated.size!==60)throw Error('Expected 60 distinct V154 bitmaps, got '+generated.size);
 fs.writeFileSync(path.join(out,'xms-art143.js'),'window.XMSArt143=Object.freeze('+JSON.stringify(art)+');\n');
}
packArtwork().then(()=>console.log('Embedded www: '+fs.readdirSync(out).length+' files. Local Firebase SDK and 60 V154 bitmaps included.'))
 .catch(error=>{console.error(error);process.exitCode=1;});
