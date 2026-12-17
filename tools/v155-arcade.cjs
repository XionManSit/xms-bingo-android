const assert=require('node:assert/strict'),{games,codeFor,puzzle}=require('../xms-arcade155.js');
const legacy=Object.values(require('../xms-room133.js').prefixes);
assert.equal(new Set([...legacy,...games.map(g=>g.prefix)]).size,26);
for(const bad of ['PT00001','GS999999','GF000000A','DP-22222','GF012345\n'])assert.throws(()=>puzzle(bad));
for(const g of games){
 const next=codeFor(g);assert.equal(puzzle(next).g,g);
 for(let t=0;t<1000;t++){
  const code=g.prefix+String(t*1001).padStart(6,0),a=puzzle(code),b=puzzle(code);
  assert(!a.solved());assert(!a.spin(-1));assert(!a.spin(g.cols));assert(!a.spin(0.2));
  for(let i=0;i<g.cols;i++){
   const column=Array.from({length:g.h},(_,r)=>a.tile(i,r));
   assert.equal(new Set(column).size,g.h);
   assert.equal(column[a.row(i)],0);
   for(let y=0;y<g.h;y++)assert.equal(column[y],b.tile(i,y));
  }
  while(!a.solved()){assert(a.spin(a.hint()));assert(a.steps<=g.cols*(g.h-1));}
  assert(!a.spin(0));for(let i=0;i<g.cols;i++)assert.equal(a.tile(i,g.path[i]),0);
 }
 console.log(g.title,'PASS 1000 replay + solutions');
}
