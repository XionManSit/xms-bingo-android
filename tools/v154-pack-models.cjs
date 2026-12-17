// Embed the studio renders in the existing, local application asset table.
const fs = require('node:fs'), path = require('node:path'), sharp = require('sharp');
const file = path.resolve(__dirname, '../xms-art143.js');
const input = path.resolve(process.argv[2]);
require(file);
const assets = {...global.XMSArt143};
const keys = ['obj-bingo-ball','ball-red','ball-orange','ball-yellow','ball-green',
              ...['blue','yellow','red','green','white','black'].map(c=>'piece-'+c)];
(async () => {
 for(const key of keys){
  const {data,info} = await sharp(path.join(input,key+'.png'))
    .webp({quality:87,alphaQuality:94,effort:6}).toBuffer({resolveWithObject:true});
  if(info.channels!==4||info.width!==256||info.height!==256)throw Error(key);
  assets[key] = 'data:image/webp;base64,'+data.toString('base64');
 }
 const src = fs.readFileSync(file,'utf8');
 const table = Object.entries(assets).map(([key,value])=>JSON.stringify(key)+':'+JSON.stringify(value)).join(',\n');
 const updated = src.replace(/Object\.freeze\(\{[\s\S]*?\}\);/,()=>'Object.freeze({\n'+table+'\n});');
 fs.writeFileSync(file,updated);
 console.log('Packed',keys.length,'studio renders.');
})().catch(err=>{console.error(err);process.exitCode=1});
