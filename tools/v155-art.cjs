// Run after Blender. One atlas and a hand-drawn panoramic scene per world.
const sharp=require('sharp'),{games}=require('../xms-arcade155.js'),src=process.argv[2];
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const tower=(i,h)=>'<g transform="translate('+i+' '+h+')"><path fill="#14142c" d="M-30 380V0H30V380M-42 0 0 -68 42 0Z"/><path fill="#ffd287" d="M-44 0 0 -71 43 0 0 -58Z"/>'+many(3,j=>'<rect x="'+(j*14-18)+'" y="22" width="7" height="18" fill="#ffc57f"/>')+'</g>';
function world(g){
 let seed=79;const rand=()=> (seed=seed*48271%2147483647)/2147483647;
 const color=g.color;
 const scenery={
  golden:many(5,i=>tower(i*66,270+Math.cos(i*2)*65)),
  double:many(7,i=>'<g transform="translate('+(51*i)+' '+(90+Math.cos(i)*46)+')"><path d="M0 -180V100" stroke="#fec167"/><ellipse ry="34" rx="23" fill="url(#moon)"/><path d="M-13 -31H13M-13 31H13M0 34V67" stroke="#f8ba69" stroke-width="5"/></g>'),
  dragon:many(4,i=>'<path fill="#0b2632" stroke="'+color+'" transform="translate(125 '+(190+i*47)+')" d="M-45 24V-20H45V24L95 0Q0 -22 0 -62Q0 -22 -95 0Z"/>'),
  pharaoh:many(3,i=>'<g transform="translate('+(137*i)+' '+(125+Math.cos(i)*72)+')"><path fill="#181733" stroke="#e9b458" d="M0 0 122 260H-122Z"/><path fill="#c88437" d="M0 0 122 260H38Z"/></g>'),
  mega:'<g transform="translate(122 160) rotate(-30)"><circle r="87" fill="url(#moon)"/><path fill="none" stroke="#fdca8b" stroke-width="9" d="M-77 -17C-233 15 -94 32 0 32S233 15 77 -17"/></g>'
 }[g.id];
 const side='<circle cx="146" cy="235" r="170" fill="url(#light)"/>'+scenery+
 many(4,n=>'<path fill="#080e22" opacity="'+(.32+n*.18)+'" d="M-20 560'+many(15,k=>' L'+(k*42)+' '+(275+n*51+rand()*80))+'V560Z"/>')+
 many(9,i=>'<path d="M0 '+(i*5+387)+'Q130 '+(550-i*6)+' 318 482" stroke="#ffdd9e" opacity=".24" fill="none"/>');
 return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="512"><defs><radialGradient id="light"><stop stop-color="'+color+'"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></radialGradient><linearGradient id="moon" x2=".3" y2="1"><stop stop-color="#fffacf"/><stop offset=".4" stop-color="'+color+'"/><stop offset="1" stop-color="#161029"/></linearGradient></defs><path fill="#090d22" d="M0 0H1024V512H0Z"/><ellipse cx="512" cy="256" rx="550" ry="365" fill="url(#light)" opacity=".65"/>'+side+'<g transform="translate(1024 0) scale(-1 1)">'+side+'</g>'+
 many(3,i=>'<circle cx="512" cy="245" r="'+(190+19*i)+'" fill="none" stroke="#ffde97" opacity=".5" stroke-width="'+(i===1?5:1)+'" stroke-dasharray="'+(i===1?'3 11':'none')+'"/>')+
 many(225,i=>'<path transform="translate('+Math.floor(rand()*1024)+' '+Math.floor(rand()*512)+') scale('+(i%9===0?1:.34)+')" fill="#ffe7a6" opacity="'+rand()+'" d="M0 -10 1 -1 7 0 1 1 0 10 -1 1 -7 0 -1 -1Z"/>')+'</svg>');
}
(async()=>{
 for(const g of games){
  const frame=i=>src+'/'+g.id+i+'.png';
  const base='arc-'+g.id;
  for(const offset of [0,5]){
  const symbols=await Promise.all(Array.from({length:5},async(_,i)=>({input:await sharp(frame(i+offset)).resize(256).png().toBuffer(),left:256*i,top:0})));
  await sharp({create:{width:1280,height:256,channels:4,background:'#00000000'}}).composite(symbols).webp({quality:90,alphaQuality:95}).toFile(base+(offset?'-natural':'')+'.webp');
  }
  const bg=world(g);
  await sharp(bg,{density:120}).resize(1536,864,{fit:"fill"}).webp({quality:84}).toFile(base+'-sky.webp');
  const front=await sharp(frame(0)).resize(386).png().toBuffer();
  await sharp(bg).resize(512,512,{fit:'fill'}).composite([{input:front,left:63,top:63}]).webp({quality:91}).toFile(base+'-cover.webp');
 }
})();
