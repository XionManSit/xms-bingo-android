const fs=require('node:fs'),path=require('node:path');
const base=__dirname,out=path.join(base,'www'),files=JSON.parse(fs.readFileSync(path.join(base,'web-files.json')));
if(new Set(files).size!==files.length||files.some(f=>!/^[-\w.]+$/.test(f)))throw Error('Manifest file tidak valid');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const f of files){let s=path.join(base,f),d=path.join(out,f);if(!fs.statSync(s).isFile())throw Error(f);fs.copyFileSync(s,d);}
for(const f of files.filter(f=>f.endsWith('.html'))){const d=path.join(out,f);let html=fs.readFileSync(d,'utf8');html=html.replace(/<script src="xms-platform145\.js\?v=145"><\/script>/, '<script>window.__XMS_EMBEDDED_145__=true;</script><script src="xms-platform145.js?v=145"></script>');if(!html.includes('__XMS_EMBEDDED_145__'))throw Error('Marker gagal '+f);html=html.replace(/,\s*viewport-fit=cover/g,'');html=html.replace(/<link\b[^>]*href=["']https:\/\/fonts\.googleapis\.com[^"']*["'][^>]*>/gi,'');html=html.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.2\/(firebase-(?:app|auth)-compat\.js)/g,'$1');fs.writeFileSync(d,html);}
for(const f of ['firebase-app-compat.js','firebase-auth-compat.js']){const s=path.join(base,'node_modules','firebase',f);if(!fs.existsSync(s))throw Error('SDK lokal belum ada. Jalankan npm install: '+f);fs.copyFileSync(s,path.join(out,f));}
// A new board mounts 32 pieces at once. Rasterize the 12 distinct designs
// once at build time so Android WebView can reuse their decoded bitmaps.
async function packChess(){
 const sharp=require('sharp');
 const {make153}=require('./xms-142.js');
 const pieces={};
 for(const color of ['w','b'])for(const kind of ['k','q','r','b','n','p']){
  const key='chess-'+kind+'-'+color;
  const {data,info}=await sharp(Buffer.from(make153(key)),{density:216})
   .resize(256,256).webp({lossless:true}).toBuffer({resolveWithObject:true});
  if(info.width!==256||info.height!==256||info.channels!==4)throw Error('Invalid chess bitmap '+key);
  pieces[key]='data:image/webp;base64,'+data.toString('base64');
 }
 if(new Set(Object.values(pieces)).size!==12)throw Error('Duplicate chess artwork');
 fs.appendFileSync(path.join(out,'xms-art143.js'),'\nwindow.XMSChess153=Object.freeze('+JSON.stringify(pieces)+');\n');
}
packChess().then(()=>console.log('Embedded www: '+fs.readdirSync(out).length+' files. Local Firebase SDK and 12 V153 chess bitmaps included.'))
 .catch(error=>{console.error(error);process.exitCode=1;});
