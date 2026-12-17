const assert=require('node:assert/strict'),sharp=require('sharp'),fs=require('fs'),crypto=require('crypto');
const {sizes,labels}=require('../xms-spin155');
(async()=>{
 const a=[],tiles=new Set(),out=process.argv[2]||'qa-v155';fs.mkdirSync(out,{recursive:true});
 for(const [i,id] of Object.keys(sizes).entries()){
  const f='arc-'+id+'.webp', m=await sharp(f).metadata();
  assert(m.hasAlpha&&m.height===256&&m.width===1280);
  for(const [j,name] of labels[id].entries()){
   const b=await sharp(f).extract({left:j*256,top:0,width:256,height:256}).raw().toBuffer();
   assert(b.some((v,index)=>index%4===3&&v===0)&&b.some((v,index)=>index%4===3&&v===255));
   tiles.add(crypto.createHash('sha256').update(b).digest('hex'));
   const svg='<svg width="216" height="230" xmlns="http://www.w3.org/2000/svg"><text x="108" y="214" font-family="DejaVu Sans" font-size="16" font-weight="bold" fill="#ffdfa1" text-anchor="middle">'+['Wild','A','B','C','Scatter'][j]+' · '+name+'</text></svg>';
   const input=await sharp(b,{raw:{width:256,height:256,channels:4}}).resize(192).png().toBuffer();
   a.push({input,left:216*j+12,top:230*i},{input:Buffer.from(svg),left:216*j,top:230*i});
  }
  const cover=await sharp('arc-'+id+'-cover.webp').metadata(),bg=await sharp('arc-'+id+'-sky.webp').metadata();
  assert(cover.width===512&&cover.height===512&&bg.width<=1920&&bg.height<=1080);
 }
 assert.equal(tiles.size,25);
 const file=out+'/Katalog-25.png';
 await sharp({create:{width:1080,height:1150,channels:3,background:'#0b1932'}}).composite(a).png().toFile(file);
 await sharp(file).resize(594).png().toFile(out+'/sheet.png');
 console.log('PASS 25 different 256px RGBA symbols, 5 atlases, 5 covers, 5 local worlds');
})().catch(e=>{console.error(e);process.exitCode=1});
