'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createGapleDomain}=require('./gaple-domain.cjs');
const engine=require('../../../../functions/board-core155.js');
const scope={roomId:'room-gaple',matchId:'match-gaple'},project='p-test';
const players=['u0','u1','u2','u3'];
const deck=Array.from({length:49},(_,i)=>i).filter(t=>Math.floor(t/7)<=t%7);
function shuffled(seed){
  const d=[...deck];
  for(let i=d.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[d[i],d[j]]=[d[j],d[i]];}
  return d;
}
function fixture(d=deck){
  const audit=[],sessions=new Map(players.map((uid,i)=>['proof-'+i,{...scope,project,uid,sessionId:'s'+i,active:true}]));
  const ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const domain=createGapleDomain({...scope,project,players,deck:d},ports);
  const snap=(i=0,afterSeq=0)=>domain.reconnect({...scope,sessionProof:'proof-'+i,afterSeq});
  const req=(i,action,extra={})=>({...scope,sessionProof:'proof-'+i,eventId:'e'+(snap(i).seq+1),seq:snap(i).seq+1,action,...extra});
  return {domain,snap,req,ports,audit,sessions};
}
const play=(tile,end='R')=>({type:'tile',tile,end}),pass={type:'pass'};
test('four players, full unique deck required; two-player policy blocked',()=>{
  const ports={readSession:()=>null,auditHook:()=>true};
  const base={...scope,project,players,deck};
  for(const x of [{...base,players:players.slice(0,2)},{...base,players:['u0','u0','u2','u3']},{...base,deck:[...deck.slice(1),deck[1]]},{...base,deck:[...deck.slice(1),7]},{...base,deck:deck.slice(1)}])
    assert.throws(()=>createGapleDomain(x,ports),{code:'INVALID_FIXTURE'});
});
test('own seven cards only, independent copied snapshots and no RNG',()=>{
  const rng=Math.random;
  try{Math.random=()=>{throw Error('unexpected random');};
    const {snap}=fixture();
    for(let i=0;i<4;i++){const s=snap(i);assert.deepEqual(s.ownHand,deck.slice(i*7,i*7+7));assert.deepEqual(s.handCounts,[7,7,7,7]);
      assert.equal(s.yourUid,players[i]);assert.equal(s.hands,undefined);assert.equal(s.deck,undefined);assert.equal(s.stock,undefined);}
    const a=snap();a.ownHand.pop();a.handCounts[0]=0;a.players[0]='fake';assert.equal(snap().ownHand.length,7);assert.equal(snap().players[0],'u0');
  }finally{Math.random=rng;}
});
test('opening right, illegal pass, illegal left and wrong tile do not mutate',()=>{
  const {domain,snap,req}=fixture(),before=snap();
  for(const [a,code] of [[pass,'ILLEGAL_PASS'],[play(0,'L'),'ILLEGAL_TILE'],[play(8),'ILLEGAL_TILE'],[{...play(0),score:99},'INVALID_ACTION'],[{type:'draw'},'INVALID_ACTION']])
    assert.throws(()=>domain.move(req(0,a)),{code});
  assert.deepEqual(snap(),before);
  const r=domain.move(req(0,play(6)));
  assert.equal(r.seq,1);assert.deepEqual(snap().chain,[[0,6]]);assert.equal(snap().turnUid,'u1');
});
test('left/right orientation follows engine; bad endpoint rejected',()=>{
  const {domain,snap,req}=fixture();
  domain.move(req(0,play(6)));
  assert.throws(()=>domain.move(req(1,play(8))),{code:'ILLEGAL_TILE'});
  domain.move(req(1,play(13)));
  assert.deepEqual(snap().chain,[[0,6],[6,1]]);
  assert.equal(snap().turnUid,'u2');
  domain.move(req(2,pass));assert.equal(snap().passes,1);
});
test('wrong uid, scope, revocation, stale and gaps do not commit',()=>{
  const {domain,req,snap,sessions}=fixture();
  assert.throws(()=>domain.move(req(1,play(8))),{code:'TURN_DENIED'});
  assert.throws(()=>domain.move(req(0,play(6),{matchId:'bad'})),{code:'SCOPE_DENIED'});
  assert.throws(()=>domain.move(req(0,play(6),{seq:2})),{code:'SEQUENCE_GAP'});
  domain.move(req(0,play(6)));
  assert.throws(()=>domain.move(req(1,play(13),{seq:1,eventId:'other'})),{code:'STALE_SEQUENCE'});
  const r=req(1,play(13));sessions.delete('proof-1');assert.throws(()=>domain.move(r),{code:'SESSION_DENIED'});assert.equal(snap().seq,1);
});
test('idempotent receipt and own receipt cursor; conflicting actor/action rejected',()=>{
  const {domain,req,snap}=fixture(),r=req(0,play(6)),first=domain.move(r);
  assert.equal(domain.move(r),first);
  assert.throws(()=>domain.move({...r,action:play(5)}),{code:'EVENT_CONFLICT'});
  assert.throws(()=>domain.move({...r,sessionProof:'proof-1'}),{code:'EVENT_CONFLICT'});
  assert.deepEqual(snap(0).receipts,[first]);assert.deepEqual(snap(1).receipts,[]);assert.deepEqual(snap(0,1).receipts,[]);
});
test('audit denial and session change before commit fail closed',()=>{
  const {domain,req,snap,ports,sessions}=fixture(),r=req(0,play(6)),before=snap();
  ports.auditHook=()=>false;assert.throws(()=>domain.move(r),{code:'AUDIT_FAILED'});assert.deepEqual(snap(),before);
  let calls=0;ports.readSession=p=>({...sessions.get(p),sessionId:++calls===1?'s0':'new'});
  assert.throws(()=>domain.move(r),{code:'SESSION_DENIED'});
  ports.readSession=p=>sessions.get(p);assert.deepEqual(snap(),before);
  ports.auditHook=()=>true;assert.equal(domain.move(r).seq,1);
});
test('audit and receipt expose played tile, never hidden cards or session proofs',()=>{
  const {domain,req,audit}=fixture();
  const r=domain.move(req(0,play(6)));
  const payload=JSON.stringify([r,audit]);
  for(const field of ['proof-0','sessionId','ownHand','hands','deck','stock'])assert.ok(!payload.includes(field));
  assert.equal(audit[0].uid,'u0');assert.equal(r.action.tile,6);
});
test('full games differential against legacy incl unique win, blocked win and tie',()=>{
  const found=new Set();
  for(let seed=1;seed<=150;seed++){
    const d=shuffled(seed),{domain,req,snap}=fixture(d);
    let core={v:1,step:0,log:'',turn:0,hands:players.map((_,i)=>d.slice(i*7,i*7+7)),chain:[],stock:[],passes:0};
    for(let i=0;i<112;i++){
      const actor=core.turn,s=snap(actor);
      assert.deepEqual(s.ownHand,core.hands[actor]);assert.deepEqual(s.chain,core.chain);
      const a=s.legalTiles[0]||pass;
      const action=a.type==='tile'?{type:'tile',i:core.hands[actor].indexOf(a.tile),end:a.end}:pass;
      const r=domain.move(req(actor,a));
      core=engine.move('gaple',core,actor,4,action);
      assert.deepEqual(snap().handCounts,core.hands.map(h=>h.length));assert.deepEqual(snap().chain,core.chain);
      if(core.winner!==undefined){
        assert.equal(r.result.winnerUid,core.winner===-1?null:players[core.winner]);
        assert.equal(snap().turnUid,null);
        found.add(core.winner===-1?'tie':core.passes===4?'blocked-win':'empty-win');
        assert.throws(()=>domain.move(req(actor,pass)),{code:'MATCH_TERMINAL'});break;
      }
      assert.equal(r.result,null);assert.equal(snap().turnUid,players[core.turn]);
      if(i===111)assert.fail('match not terminal');
    }
    if(found.size===3)break;
  }
  assert.deepEqual([...found].sort(),['blocked-win','empty-win','tie']);
});
test('left placement flips orientation and next legal tile keeps pass counter zero',()=>{
  const d=[...deck],i=d.indexOf(1),j=d.indexOf(8);[d[i],d[j]]=[d[j],d[i]];
  const {domain,snap,req}=fixture(d);
  domain.move(req(0,play(6)));
  domain.move(req(1,play(1,'L')));
  assert.deepEqual(snap().chain,[[1,0],[0,6]]);
  const s=snap(2);assert.ok(s.legalTiles.length>0);
  domain.move(req(2,s.legalTiles[0]));assert.equal(snap().passes,0);
});
test('swapping hidden cards among other seats leaves own initial observation unchanged',()=>{
  const d=[...deck];[d[7],d[14]]=[d[14],d[7]];
  assert.deepEqual(fixture(d).snap(0),fixture().snap(0));
});
