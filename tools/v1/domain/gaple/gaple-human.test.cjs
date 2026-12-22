'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHumanGapleDomain,createGapleDomain}=require('./gaple-domain.cjs');
const {observe,playGapleAiTurn}=require('./gaple-ai.cjs');
const engine=require('../../../../functions/board-core155.js');
const scope={roomId:'room-gh',matchId:'match-gh'},project='test';
const deck=Array.from({length:49},(_,i)=>i).filter(t=>Math.floor(t/7)<=t%7);
const tile=(tile,end='R')=>({type:'tile',tile,end}),draw={type:'draw'},pass={type:'pass'};
function shuffle(seed){const d=[...deck];for(let i=d.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[d[i],d[j]]=[d[j],d[i]];}return d;}
function fixture(n=2,d=deck){
  const players=Array.from({length:n},(_,i)=>'u'+i),audit=[],sessions=new Map(players.map((uid,i)=>['p'+i,{...scope,project,uid,sessionId:'s'+i,active:true}]));
  const ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const config={...scope,project,players,capacity:n,deck:d};
  const domain=createHumanGapleDomain(config,ports);
  const snap=(i=0,afterSeq=0)=>domain.reconnect({...scope,sessionProof:'p'+i,afterSeq});
  const req=(i,action,extra={})=>({...scope,sessionProof:'p'+i,eventId:'e'+(snap(i).seq+1),seq:snap(i).seq+1,action,...extra});
  return {domain,snap,req,ports,audit,config,sessions,players};
}
test('human rooms 2/3/4 capacities, seven each, correct private stock counts',()=>{
  for(const n of [2,3,4]){
    const {snap,config}=fixture(n);
    for(let i=0;i<n;i++){
      const s=snap(i);assert.equal(s.mode,'human');assert.equal(s.capacity,n);assert.equal(s.stockCount,28-7*n);
      assert.deepEqual(s.ownHand,deck.slice(i*7,i*7+7));assert.equal(s.stock,undefined);assert.equal(s.hands,undefined);
      assert.equal(s.canDraw,false);assert.equal(s.canPass,false);
    }
    config.capacity=4;config.players.push('intruder');assert.equal(snap().capacity,n);assert.equal(snap().players.length,n);
  }
});
test('reject underfilled overfilled room, duplicate uid and unsupported capacity',()=>{
  const {ports,config}=fixture();
  for(const c of [{...config,capacity:3},{...config,capacity:1},{...config,capacity:5},{...config,players:['u0','u0']},{...config,players:['u0']},{...config,capacity:'2'},{...config,deck:[...deck.slice(1),deck[1]]}])
    assert.throws(()=>createHumanGapleDomain(c,ports),{code:'INVALID_FIXTURE'});
  const {capacity,...legacy}=config;assert.throws(()=>createGapleDomain(legacy,ports),{code:'INVALID_FIXTURE'});
});
test('draw only when stranded, keeps turn, own hand receives stock last, receipt private',()=>{
  const {domain,snap,req,audit}=fixture();
  assert.throws(()=>domain.move(req(0,draw)),{code:'ILLEGAL_DRAW'});
  domain.move(req(0,tile(0)));
  assert.equal(snap(1).canDraw,true);assert.equal(snap(1).canPass,false);
  assert.throws(()=>domain.move(req(1,pass)),{code:'ILLEGAL_PASS'});
  const before=snap(0),r=req(1,draw),receipt=domain.move(r);
  assert.equal(receipt.action.type,'draw');assert.equal(receipt.action.tile,undefined);
  assert.equal(snap(1).turnUid,'u1');assert.equal(snap(1).ownHand.at(-1),deck.at(-1));
  assert.equal(snap(0).stockCount,13);assert.deepEqual(snap(0).ownHand,before.ownHand);
  assert.deepEqual(snap(0).handCounts,[6,8]);assert.deepEqual(snap(0).receipts,before.receipts);
  assert.equal(audit.at(-1).receipt.action.tile,undefined);
  assert.equal(domain.move(r),receipt);assert.equal(snap(0).stockCount,13);
});
test('audit denial does not consume hidden stock or change state',()=>{
  const {domain,snap,req,ports}=fixture();
  domain.move(req(0,tile(0)));const before=snap(1),r=req(1,draw);
  ports.auditHook=()=>false;assert.throws(()=>domain.move(r),{code:'AUDIT_FAILED'});assert.deepEqual(snap(1),before);
  ports.auditHook=()=>true;domain.move(r);assert.equal(snap(1).ownHand.at(-1),deck.at(-1));assert.equal(snap().stockCount,13);
});
test('draw injection, wrong room/turn, sequence and capacity mutation rejected',()=>{
  const {domain,req,snap}=fixture(3);
  assert.throws(()=>domain.move(req(0,{...draw,tile:48})),{code:'INVALID_ACTION'});
  assert.throws(()=>domain.move(req(0,tile(0),{capacity:4})),{code:'INVALID_REQUEST'});
  assert.throws(()=>domain.move(req(1,draw)),{code:'TURN_DENIED'});
  assert.throws(()=>domain.move(req(0,tile(0),{roomId:'other'})),{code:'SCOPE_DENIED'});
  assert.throws(()=>domain.move(req(0,tile(0),{seq:2})),{code:'SEQUENCE_GAP'});assert.equal(snap().seq,0);
});
test('other seats cannot distinguish different hidden stock order before draw',()=>{
  const d=[...deck];[d[26],d[27]]=[d[27],d[26]];
  const a=fixture(2),b=fixture(2,d);
  assert.deepEqual(a.snap(0),b.snap(0));
  for(const f of [a,b]){f.domain.move(f.req(0,tile(0)));f.domain.move(f.req(1,draw));}
  assert.deepEqual(a.snap(0),b.snap(0));assert.notDeepEqual(a.snap(1).ownHand,b.snap(1).ownHand);
});
test('human rooms cannot be passed to the four seat AI harness',()=>{
  for(const n of [2,3,4]){
    const {domain,snap}=fixture(n);
    assert.throws(()=>observe(snap()),{code:'GAPLE_AI_STATE'});
    assert.throws(()=>playGapleAiTurn(domain,{...scope,sessionProof:'p0',aiUid:'u0',expectedSeq:0,eventId:'ai1',difficulty:'hard'}),{code:'GAPLE_AI_STATE'});
    assert.equal(snap().seq,0);
  }
});
test('complete differential matches all capacities: draw pass win tie legality and privacy',()=>{
  for(const n of [2,3,4]){
    const seen=new Set();
    for(let seed=1;seed<=60;seed++){
      const d=shuffle(seed),{domain,snap,req,players}=fixture(n,d);
      let core={v:1,step:0,log:'',turn:0,hands:players.map((_,i)=>d.slice(i*7,i*7+7)),stock:d.slice(n*7),chain:[],passes:0};
      let done=false;
      for(let j=0;j<112;j++){
        const i=core.turn,s=snap(i),a=s.legalTiles[0]||(s.canDraw?draw:pass);
        assert.deepEqual(s.ownHand,core.hands[i]);assert.equal(s.stockCount,core.stock.length);
        const r=domain.move(req(i,a)),action=a.type==='tile'?{type:'tile',i:core.hands[i].indexOf(a.tile),end:a.end}:a;
        seen.add(a.type);core=engine.move('gaple',core,i,n,action);
        assert.deepEqual(snap().chain,core.chain);assert.deepEqual(snap().handCounts,core.hands.map(h=>h.length));assert.equal(snap().stockCount,core.stock.length);
        if(core.winner!==undefined){assert.equal(r.result.winnerUid,core.winner===-1?null:players[core.winner]);assert.equal(snap().turnUid,null);done=true;break;}
        assert.equal(snap().turnUid,players[core.turn]);assert.equal(r.result,null);
      }
      assert.ok(done);
    }
    assert.ok(seen.has('tile'));assert.ok(seen.has('pass'));assert.equal(seen.has('draw'),n<4);
  }
});
