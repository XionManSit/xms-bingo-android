// Real game transitions. The worker sees only the player's own observation.
const assert=require('node:assert/strict');
const E=globalThis.XMS132=require('../xms-game132'),P=require('../xms-134');
const B=require('../xms-bot135'),{decide}=require('../xms-extreme155');
function play(g,s){
 const options=P.botActions(g,s,true);
 const view=B.visibleState(g,s,options);
 for(const name of ['fleet','hands','stock','deck'])assert(!(name in view));
 const {action}=decide(g,structuredClone(view),100);
 assert(options.some(o=>o.type===action.type&&o.i===action.i&&o.end===action.end));
 return action;
}
const k=E.init('kapal',['A','B']);k.shots[0]=[7,8,6];k.fleet[1]=[7,8,9,10];
const choice=play('kapal',k);assert.equal(choice.i,9);
k.fleet[1]=[7,8,14,15];assert.deepEqual(play('kapal',k),choice);
const w=E.init('warna',['A','B']);w.hands[0]=[{c:-1,v:'W'},{c:2,v:'4'},{c:2,v:'5'}];
w.pile=[{c:1,v:'3'}];w.color=1;
assert.deepEqual(play('warna',w),{type:'card',i:0,color:2});
const l=E.init('ludo',['A','B']);l.p[0]=[56,0,0,-1];l.die=1;
assert.deepEqual(play('ludo',l),{type:'piece',i:0});
for(const g of ['ludo','kapal','gaple','warna']){
 const result={wins:0,losses:0,draws:0,actions:0,maxMs:0};
 for(let test=0;test<80;test++){
  let s=E.init(g,['A','B']);
  const side=test%2;
  for(let j=0;s.winner===undefined&&j<4000;j++){
   const old=s.turn!==side,now=performance.now();
   const a=old?B.chooseExisting(g,s,P.botActions(g,s),'hard'):play(g,s);
   if(!old){
    result.actions++;
    result.maxMs=Math.max(result.maxMs,performance.now()-now);
    if(['gaple','warna'].includes(g)){
     const altered=structuredClone(s);
     altered.hands[1-side].fill(null);altered.stock.fill(null);
     assert.deepEqual(play(g,altered),a);
    }
   }
   s=E.move(g,s,s.turn,2,a);
  }
  assert.notEqual(s.winner,undefined,g);
  result[s.winner===side?'wins':s.winner<0?'draws':'losses']++;
 }
 result.maxMs=Math.ceil(result.maxMs);
 console.log('PASS',g,JSON.stringify(result));
}
for(const g of ['kilat','multi','bingo75','dragon'])assert.throws(()=>B.visibleState(g,{},[]));
let tested=0;
function checkTtt(s){
 if(P.tttWin(s)){assert.notEqual(P.tttWin(s),'X');tested++;return;}
 for(let i=0;i<9;i++)if(s[i]===''){
  const next=s.slice();next[i]='X';
  if(!P.tttWin(next)){
   const {action}=decide('ttt',next);
   assert.equal(next[action.i],'');next[action.i]='O';
  }
  checkTtt(next);
 }
}
checkTtt(Array(9).fill(''));
console.log('PASS Tic Tac Toe vs every legal player continuation',tested);
