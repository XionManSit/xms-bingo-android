const assert=require('node:assert/strict');
const E=globalThis.XMS132=require('../xms-game132.js'),old=require('../xms-bot135.js');
const {moves,search}=require('../xms-extreme155.js');
for(const g of ['reversi','kotak','catur']){
 let s=E.init(g,['Old','Extreme']),times=[];
 for(let i=0;i<72&&s.winner===undefined;i++){
  let opts=moves(g,s),a;
  if(s.turn===1){
   const result=search(g,s,80);
   a=result.action;times.push(result.ms);
   assert(opts.some(m=>JSON.stringify(m)===JSON.stringify(a)));
  }else a=old.chooseExisting(g,s,opts,'hard');
  s=E.move(g,s,s.turn,2,a);
 }
 assert(times.length);
 console.log(g,'moves',times.length,'max ms',Math.max(...times),'winner',s.winner??'unfinished');
}
const mate=E.init('catur',['A','B']);
let s=mate;
for(const [f,t] of [[101,85],[20,52],[102,70]])s=E.move('catur',s,s.turn,2,{type:'chess',f,t});
assert.equal(E.move('catur',s,1,2,search('catur',s,350).action).winner,1);
assert.throws(()=>search('kapal',{}));
console.log('PASS mate, legality and restricted search domain');
for(const g of ['c4','gomo']){
 for(const actor of [0,1]){
  const s=old.start(g,'hard');s.turn=1;
  const base=g==='c4'?35:0,length=g==='c4'?3:4;
  s.b.fill(actor,base,base+length);
  const out=search(g,s,200);
  assert.equal(out.action.i,length);
  assert.doesNotThrow(()=>old.gridStep(s,out.action.i));
 }
 console.log('PASS',g,'immediate win and block');
}
function perft(s,d){
 return d===0?1:E.chLegal(s).reduce((n,m)=>n+perft(E.chApply(s,m),d-1),0);
}
assert.deepEqual([1,2,3].map(d=>perft(E.chessStart(),d)),[20,400,8902]);
console.log('PASS chess perft 20, 400, 8902');
