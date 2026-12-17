/* Room links are ASCII. Version 4-L, byte mode, 80 data bytes and 20 parity bytes. */
(function(root){
 'use strict';
 const size=33;
 function multiply(x,y){
  let result=0;
  for(;y;y>>=1){
   if(y&1)result^=x;
   x=(x<<1)^((x&128)?0x11d:0);
  }
  return result;
 }
 function codewords(link){
  const input=new TextEncoder().encode(link);
  if(input.length>78)throw RangeError('Tautan terlalu panjang untuk QR room.');
  const stream=[];
  function push(value,width){
   for(let i=width-1;i>=0;i--)stream.push(value>>i&1);
  }
  push(4,4);push(input.length,8);
  for(const b of input)push(b,8);
  push(0,4);
  for(let pad=0;stream.length<640;pad++)push(pad%2?17:236,8);
  // Single Reed-Solomon block in GF(256) using the QR primitive polynomial.
  let generator=[1],power=1;
  for(let n=0;n<20;n++){
   const next=Array(generator.length+1).fill(0);
   generator.forEach((v,i)=>{next[i]^=v;next[i+1]^=multiply(v,power);});
   generator=next;power=multiply(power,2);
  }
  const rem=Array(20).fill(0);
  for(let offset=0;offset<640;offset+=8){
   const value=stream.slice(offset,offset+8).reduce((acc,b)=>acc*2+b,0);
   const factor=rem.shift()^value;
   rem.push(0);
   for(let i=0;i<20;i++)rem[i]^=multiply(generator[i+1],factor);
  }
  for(const b of rem)push(b,8);
  return stream;
 }
 function matrix(link){
  const bits=codewords(link), cells=Array.from({length:size},()=>Array(size).fill(null));
  function set(x,y,v){if(cells[y]&&x>=0&&x<size)cells[y][x]=Number(v);}
  function marker(x,y,r){
   for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
    const ring=Math.max(Math.abs(i),Math.abs(j));
    set(x+i,y+j,r===4?ring!==2&&ring!==4:ring!==1);
   }
  }
  marker(3,3,4);marker(29,3,4);marker(3,29,4);marker(26,26,2);
  for(let i=8;i<25;i++){set(i,6,i%2===0);set(6,i,i%2===0);}
  // Encoded format word for level L with mask 0, mirrored around both axes.
  const format=0x77c4;
  for(let i=0;i<15;i++){
   const v=format>>i&1;
   set(8,i<6?i:i<8?i+1:18+i,v);
   set(i<8?32-i:i===8?7:14-i,8,v);
  }
  set(8,25,1);
  let k=0,up=true;
  for(let col=32;col>0;col-=2){
   if(col===6)col--;
   for(let row=0;row<size;row++){
    const y=up?32-row:row;
    for(let x=col;x>=col-1;x--){
     if(cells[y][x]===null)set(x,y,(bits[k++]||0)^((x+y)%2===0));
    }
   }
   up=!up;
  }
  return cells;
 }
 function svg(link){
  const cells=matrix(link);
  let path='';
  cells.forEach((row,y)=>row.forEach((bit,x)=>{if(bit)path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';}));
  return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="246" height="246" viewBox="0 0 41 41" shape-rendering="crispEdges"><path fill="#fff" d="M0 0H41V41H0z"/><path fill="#091122" d="'+path+'"/></svg>');
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={matrix,svg};
 else root.XMSRoomQR=svg;
})(globalThis);
