// Shared pure paytable. A training result is never accepted by the server.
(function(root){
'use strict';
const sizes={dragon:[5,3],pharaoh:[5,4],golden:[5,5],double:[6,4],mega:[6,5]};
const labels={
 dragon:['Naga giok','Lampion','Batangan emas','Liontin giok','Mutiara naga','Kipas','Bambu','Koin Tiongkok','Gulungan sutra','Teratai'],
 pharaoh:['Firaun','Ankh','Scarab','Piramida','Mata Horus','Papirus','Kendi','Obelisk','Tablet batu','Bulu Maat'],
 golden:['Mahkota','Rubi','Piala','Tongkat','Peti harta','Kunci emas','Cincin','Perisai','Kalung','Medali'],
 double:['Semanggi','Tapal kuda','Kucing','Dadu','Lonceng','Angpao','Jeruk emas','Simpul','Kantong rezeki','Kembang api'],
 mega:['Kristal','Planet','Meteor','Bintang','Portal','Roket','Satelit','Bulan','Komet','UFO']
};
// IDs 0..4 remain valid for existing ledger entries. A, B and C retain
// their previous aggregate weights. No extra payout for visual rarity.
const families=[0,1,2,3,4,1,1,2,2,3];
const weights=[5,6,6,6,5,14,14,12,12,20];
const family=id=>['Wild','A','B','C','Scatter'][families[id]];
const bag=weights.flatMap((n,i)=>Array(n).fill(i));
function tracks(game,phase=0){
 const [cols,rows]=sizes[game];
 if(!Number.isInteger(phase)||phase<0||phase>=rows*(cols-4))throw Error('Posisi garis tidak valid.');
 // A move of the frame is independent of the symbols. Never search for better/worse lines.
 return Array.from({length:3},(_,i)=>{
  const y=(phase+i)%rows,x=(Math.floor(phase/rows)+i)%(cols-4);
  return Array.from({length:5},(_,j)=>y*cols+x+j);
 });
}
function score(symbols,game='dragon',phase=0){
 const [cols,rows]=sizes[game];
 if(!Array.isArray(symbols)||symbols.length!==cols*rows||
    !Array.from(symbols).every(x=>Number.isInteger(x)&&x>=0&&x<10))throw Error('Susunan simbol tidak valid.');
 let prize=0,count=0;
 const lines=[],hits=[];
 tracks(game,phase).forEach(track=>{
  const row=track.map(i=>families[symbols[i]]),target=row.find(x=>x!==0);
  count+=row.filter(x=>x===4).length;
  let n=0;
  while(n<5&&(row[n]===0||(target!==4&&row[n]===target)))n++;
  if(n>=3){
   lines.push(Math.floor(track[0]/cols));hits.push(...track.slice(0,n));prize+=[0,0,0,10,25,60][n];
  }
 });
 if(count>=4)prize+=20;
 const tier=prize>=100?'Super Win':prize>=60?'Mega Win':prize>=25?'Big Win':prize?'Normal Win':'';
 return {symbols,phase,lines,hits,prize,scatter:count,freeAward:count>=3?3:0,tier};
}
function draw(game,rand){
 const [cols,rows]=sizes[game],phase=rand(rows*(cols-4));
 const symbols=Array.from({length:cols*rows},()=>{
  return bag[rand(100)];
 });
 return score(symbols,game,phase);
}
const api={weights,family,families,sizes,labels,tracks,score,draw};
if(typeof module!=='undefined')module.exports=api;else root.XMSSpin=api;
})(globalThis);
