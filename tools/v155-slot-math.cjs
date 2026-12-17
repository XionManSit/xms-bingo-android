// Exhaust the line space independently of the server's loop and combine exact
// scatter multiplicities. No production endpoint or simulated wallet is used.
const assert=require('node:assert/strict');
const {games}=require('../xms-arcade155.js'),{score,validate}=require('../functions/slots');
const ctx={uid:'player',adminUid:'owner'};
assert.equal(games.length,5);
assert.equal(new Set([...Object.keys(require('../xms-room133.js').prefixes),...games.map(g=>g.id)]).size,26);
for(const {id} of games)validate(ctx,{kind:'spin',game:id,id:crypto.randomUUID()});
const weights=[5,34,30,26,5];
let sum=0,mean=0,hit=0;
for(let n=0;n<5**5;n++){
 const line=Array.from({length:5},(_,i)=>Math.floor(n/5**i)%5);
 const p=line.reduce((p,x)=>p*weights[x]/100,1);
 // A prefix wins when compatible with at least one of A, B or C.
 let award=0;
 for(const length of [3,4,5]){
  if([1,2,3].some(symbol=>line.slice(0,length).every(x=>!x||x===symbol)))award={3:10,4:25,5:60}[length];
 }
 const result=score([...line,1,2,3,1,2,2,1,2,3,1]);
 assert.equal(result.prize,award+(line.filter(x=>x===4).length>=4?20:0));
 assert.equal(result.lines.length,Number(award>0));
 sum+=p;mean+=award*p;if(award)hit+=p;
}
assert(Math.abs(sum-1)<1e-10);
let free=0,bonus=0;
for(let i=0,choose=1;i<=15;i++){
 const p=choose*.05**i*.95**(15-i);
 if(i>=3)free+=p;
 if(i>=4)bonus+=p;
 choose=choose*(15-i)/(i+1);
}
assert(free*3<1);
console.log(JSON.stringify({combinations:3125,lineHit:hit,scatter3plus:free,scatter4plus:bonus,expectedCoinsWithFree:(mean*3+bonus*20)/(1-free*3)}));
const S=require('../functions/xms-spin155');
const fs=require('node:fs');
assert.deepEqual(fs.readFileSync('functions/xms-spin155.js'),fs.readFileSync('xms-spin155.js'));
let phases=0;
for(const [id,[c,h]] of Object.entries(S.sizes)){
 const seen=new Set();
 for(let phase=0;phase<h*(c-4);phase++){
  phases++;
  const cells=S.tracks(id,phase).flat();
  assert.equal(new Set(cells).size,15);
  for(const i of cells){assert(i>=0&&i<c*h);seen.add(i);}
  const syms=Array(c*h).fill(4);
  cells.forEach((v,i)=>syms[v]=i%5%3+1);
  const r=()=>S.score(syms,id,phase);
  assert.equal(r().prize,0);assert.equal(r().freeAward,0);assert.equal(r().tier,'');
  syms[cells[1]]=0;syms[cells[2]]=1;syms[cells[3]]=3;syms[cells[4]]=2;
  assert.equal(r().prize,10);assert.equal(r().tier,'Normal Win');
  syms[cells[3]]=0;assert.equal(r().tier,'Big Win');
  syms[cells[4]]=0;assert.equal(r().tier,'Mega Win');
  for(let i=5;i<10;i++)syms[cells[i]]=1;
  assert.equal(r().tier,'Super Win');
  for(let i=10;i<13;i++)syms[cells[i]]=4;
  assert.equal(r().freeAward,3);assert.equal(r().prize,120);
  syms[cells[13]]=4;assert.equal(r().prize,140);
 }
 assert.equal(seen.size,c*h);
 assert.throws(()=>S.score([],id));
}
console.log('PASS all board positions, tiers, bonus, server/client parity',phases,'frames');
