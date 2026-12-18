'use strict';
const assert=require('node:assert/strict'),engine=require('../xms-game132');
const {place}=require('../functions/ranked');
const mate=[[101,85],[20,52],[102,70],[3,71]].map(([f,t])=>(128*f+t)*5);
const games=['catur','kotak','reversi'];
function plan(game){
 const room={game,board:engine.init(game,['X','O']),moves:[],turn:'X',actors:'',status:'playing'};
 const turns=[];
 while(room.status!=='done'){
  const s=room.board;
  assert(room.moves.length<100);
  const i=game==='catur'?mate[room.moves.length]:game==='kotak'?s.edges.indexOf(-1):engine.revMoves(s.b,s.turn)[0];
  turns.push({i,actor:s.turn});
  place(room,i);
 }
 assert.equal(room.actors.length,turns.length);
 assert.deepEqual(room.actors.split(''),turns.map(x=>'XO'[x.actor]));
 if(game==='catur')assert.equal(room.winner,'O');
 if(game==='kotak')assert(turns.some((x,i)=>x.actor===turns[i+1]?.actor));
 return {room,turns};
}
if(require.main===module){
 for(const game of games){
  const {room,turns}=plan(game);
  console.log('PASS',game,turns.length,'moves',room.winner,'repeat turns',turns.filter((a,i)=>turns[i-1]?.actor===a.actor).length);
 }
}
module.exports=async({send,fixture,store})=>{
 const players=[await fixture('north'),await fixture('south')];
 for(const game of games){
  const {turns,room}=plan(game);
  const {id}=await send(players[0],{op:'create',game,request:crypto.randomUUID()});
  await send(players[1],{op:'join',id});
  await send(players[0],{op:'move',id,i:99999,version:0},400);
  for(const [version,{i,actor}] of turns.entries()){
   const q={op:'move',id,version,i};
   const next=await send(players[actor],q);
   assert.equal(next.room.moves.length,version+1);
   if(!version||version===turns.length-1||turns[version-1]?.actor===actor){
    assert.deepEqual(await send(players[actor],q),next);
    await send(players[1-actor],q,400);
   }
  }
  const saved=await send(players[1],{op:'read',id});
  assert.deepEqual(saved.room.board,room.board);assert.equal(saved.room.winner,room.winner);
  assert.equal(saved.room.status,'done');
  const {rows}=await send(players[0],{op:'top',game});
  assert.equal(rows.length,2);assert(rows.every(r=>r.played===1));
  assert.equal(rows.reduce((n,r)=>n+r.wins,0),Number(room.winner!=='draw'));
  assert.equal((await store.collection('verifiedResults155').doc(id).get()).data().version,turns.length);
  console.log('PASS authoritative',game,turns.length,'moves, retries, restored board and both verified scores');
 }
};
