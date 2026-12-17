// Independent sample for all five V155 games. GC here is test instrumentation only.
const assert=require('node:assert/strict');
const {search}=require('../xms-extreme155.js');
const E=require('../xms-game132.js'),{score}=require('../functions/slots');
assert(global.gc,'Use node --expose-gc tools/v155-heap.cjs');
let s=E.init('reversi',['A','B']);
const {sizes}=require("../functions/xms-spin155");
const games=Object.keys(sizes);
function sample(i){const g=games[i%5],[x,y]=sizes[g];return score(Array.from({length:x*y},()=>Math.floor(Math.random()*10)),g,i%(y*(x-4)));}
const start=performance.now();
for(let batch=0;batch<6;batch++){
 let maxMs=0;
 for(let i=0;i<120;i++){
  const result=search('reversi',s,30);
  maxMs=Math.max(maxMs,result.ms);
  s=E.move('reversi',s,s.turn,2,result.action);
  if(s.winner!==undefined)s=E.init('reversi',['A','B']);
  for(let j=0;j<100;j++)sample(i*100+j);
 }
 const before=process.memoryUsage();
 global.gc();
 const after=process.memoryUsage();
 console.log(JSON.stringify({batch:batch+1,elapsedMs:Math.round(performance.now()-start),maxMs,before:before.heapUsed,after:after.heapUsed,rss:after.rss}));
}
