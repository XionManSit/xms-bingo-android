// Shared pure paytable. A training result is never accepted by the server.
(function(root){
'use strict';
const sizes={dragon:[5,3],pharaoh:[5,4],golden:[5,5],double:[6,4],mega:[6,5]};
const labels={
 dragon:['Naga giok','Lampion','Batangan emas','Liontin giok','Mutiara naga'],
 pharaoh:['Firaun','Ankh','Scarab','Piramida','Mata Horus'],
 golden:['Mahkota','Rubi','Piala','Tongkat','Peti harta'],
 double:['Semanggi','Tapal kuda','Kucing','Dadu','Lonceng'],
 mega:['Kristal','Planet','Meteor','Bintang','Portal']
};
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
    !Array.from(symbols).every(x=>Number.isInteger(x)&&x>=0&&x<5))throw Error('Susunan simbol tidak valid.');
 let prize=0,count=0;
 const lines=[],hits=[];
 tracks(game,phase).forEach(track=>{
  const row=track.map(i=>symbols[i]),target=row.find(x=>x!==0);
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
  const x=rand(100);return x<5?0:x<39?1:x<69?2:x<95?3:4;
 });
 return score(symbols,game,phase);
}
const api={sizes,labels,tracks,score,draw};
if(typeof module!=='undefined')module.exports=api;else root.XMSSpin=api;
})(globalThis);
