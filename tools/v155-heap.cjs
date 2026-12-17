// Use after the timed soak. GC here is test instrumentation only.
const assert=require('node:assert/strict');
const {search}=require('../xms-extreme155.js');
const E=require('../xms-game132.js'),{score}=require('../functions/slots');
assert(global.gc,'Use node --expose-gc tools/v155-heap.cjs');
let s=E.init('reversi',['A','B']);
const start=performance.now();
for(let batch=0;batch<6;batch++){
 let maxMs=0;
 for(let i=0;i<120;i++){
  const result=search('reversi',s,30);
  maxMs=Math.max(maxMs,result.ms);
  s=E.move('reversi',s,s.turn,2,result.action);
  if(s.winner!==undefined)s=E.init('reversi',['A','B']);
  for(let j=0;j<100;j++)score(Array.from({length:15},()=>Math.floor(Math.random()*5)));
 }
 const before=process.memoryUsage();
 global.gc();
 const after=process.memoryUsage();
 console.log(JSON.stringify({batch:batch+1,elapsedMs:Math.round(performance.now()-start),maxMs,before:before.heapUsed,after:after.heapUsed,rss:after.rss}));
}
