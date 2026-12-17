// Compare alternate seats without changing the rules or random generator.
// A stopped game is not counted as a draw.
'use strict';
const assert=require('node:assert/strict');
const E=globalThis.XMS132=require('../xms-game132'),B=require('../xms-bot135');
const {search,moves}=require('../xms-extreme155');
for(const g of ['c4','gomo','kotak','reversi','catur']){
 const grid=['c4','gomo'].includes(g);
 for(const side of [0,1]){
  const times=[],depths=[];
  let state=grid?B.start(g,'hard'):E.init(g,['A','B']),plies=0;
  while(state.winner===undefined&&plies<250){
   const opts=moves(g,state);
   let a;
   if(state.turn===side){
    const result=search(g,state,g==='catur'?230:90);
    times.push(result.ms);depths.push(result.depth);a=result.action;
   }else if(grid){
    // boardBot always evaluates as side 1.
    const view=state.turn?state:{...state,b:state.b.map(x=>x<0?x:1-x),turn:1};
    a={type:'place',i:B.boardBot(view,'hard')};
   }else a=B.chooseExisting(g,state,opts,'hard');
   assert(opts.some(m=>JSON.stringify(m)===JSON.stringify(a)),'Illegal move '+g);
   state=grid?B.gridStep(state,a.i):E.move(g,state,state.turn,2,a);
   plies++;
  }
  const outcome=state.winner===undefined?'unfinished':state.winner===-1?'draw':state.winner===side?'win':'loss';
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({g,side,outcome,plies,legal:true,searches:times.length,p95Ms:times[Math.floor(.95*times.length)],maxMs:times.at(-1),maxDepth:Math.max(...depths)}));
 }
}
