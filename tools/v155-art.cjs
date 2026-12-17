// Pack Cycles output from v155-studio.py and v155-worlds.py.
const sharp=require('sharp'),{games}=require('../xms-arcade155.js'),src=process.argv[2];
const worlds=process.argv[3];
(async()=>{
 for(const g of games){
  const frame=i=>src+'/'+g.id+i+'.png';
  const base='arc-'+g.id;
  for(const offset of [0,5]){
  const symbols=await Promise.all(Array.from({length:5},async(_,i)=>({input:await sharp(frame(i+offset)).resize(256).png().toBuffer(),left:256*i,top:0})));
  await sharp({create:{width:1280,height:256,channels:4,background:'#00000000'}}).composite(symbols).webp({quality:90,alphaQuality:95}).toFile(base+(offset?'-natural':'')+'.webp');
  }
  const bg=worlds+'/'+g.id+'-sky.png';
  for(const kind of ['sky','bonus']){
   await sharp(worlds+'/'+g.id+'-'+kind+'.png').resize(1280,720).blur(.57).webp({quality:84,effort:6}).toFile(base+'-'+kind+'.webp');
  }
  const front=await sharp(frame(0)).resize(386).png().toBuffer();
  await sharp(bg).resize(512,512).modulate({brightness:.66}).composite([{input:front,left:63,top:63}]).webp({quality:91}).toFile(base+'-cover.webp');
 }
})();
