'use strict';
const assert=require('node:assert/strict'),B=require('../xms-bot135');
const {place}=require('../functions/ranked');
function rules(){
 for(const game of ['c4','gomo']){
  for(let sample=0;sample<100;sample++){
   let s=B.start(game,'hard');
   const room={game,board:'-'.repeat(s.b.length),turn:'X',moves:[]};
   while(s.winner===undefined){
    const options=B.gridMoves(s),i=options[Math.floor(Math.random()*options.length)];
    s=B.gridStep(s,i);place(room,i);
    assert.equal(room.board,s.b.map(n=>n<0?'-':n===0?'X':'O').join(''));
    assert.equal(room.winner,s.winner===undefined?undefined:s.winner<0?'draw':s.winner===0?'X':'O');
   }
  }
 }
 console.log('PASS 200 complete grid games against independent server transitions');
}
if(require.main===module)rules();
module.exports=async({url,a,b,admin,fixture,db,store})=>{
 assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/xms138Ranked$/);
 const stranger=await fixture('spectator');
 async function send(user,data,status=200){
  const resp=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+(user?.token||'invalid'),'content-type':'application/json'},body:JSON.stringify({data})});
  assert.equal(resp.status,status,'ranked '+data.op+' returned '+resp.status);
  if(status===200)return (await resp.json()).result;
 }
 const create=game=>({op:'create',game,request:crypto.randomUUID()});
 await send(a,create('ttt'),400);await send(null,create('ttt'),401);
 await db.ref('xms138/serverConfig/ranked').set(true);
 await send(admin,create('ttt'),400);await send(a,create('dragon'),400);
 for(const [game,line] of Object.entries({ttt:[0,3,1,4,2],c4:[3,4,3,4,3,4,3],gomo:[0,11,1,12,2,13,3,14,4]})){
  const q=create(game);
  const initial=await Promise.all([send(a,q),send(a,q)]);
  assert.deepEqual(initial[0],initial[1]);
  const {id}=initial[0],join={op:'join',id},read={op:'read',id};
  await send(a,join,400);await send(b,join);await send(stranger,join,400);
  await send(stranger,read,400);
  const move={op:'move',id,i:line[0],version:0};
  await send(b,move,400);await send(a,{...move,winner:'X'},400);
  await send(a,{...move,i:1000},400);
  for(const [version,i] of line.entries()){
   const user=version%2?b:a,action={op:'move',id,version,i};
   const results=await Promise.all([send(user,action),send(user,action)]);
   assert.deepEqual(results[0],results[1]);assert.equal(results[0].room.moves.length,version+1);
  }
  const restored=await send(b,read);
  assert.equal(restored.room.winner,'X');assert.equal(restored.room.status,'done');
  assert.deepEqual(restored.room.moves,line);assert(!JSON.stringify(restored).includes(a.uid));
  await send(a,{...move,i:1},400);
  const {rows}=await send(b,{op:'top',game});
  assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>[r.wins,r.played]),[[1,1],[0,1]]);
  console.log('PASS ranked',game,'two users, concurrent retries, result, recovery, isolated standings');
 }
 assert.equal((await store.collection('verifiedResults155').get()).size,3);
 assert.equal((await store.collection('slotWallets155').doc(a.uid).get()).exists,false);
 if(process.argv.includes('--boards'))await require('./v155-board-match.cjs')({send,fixture,store});
 if(process.argv.includes('--browser'))await require('./v155-ranked-ui.cjs')({url,a,b,send});
 await db.ref('xms138/serverConfig/ranked').remove();
};
