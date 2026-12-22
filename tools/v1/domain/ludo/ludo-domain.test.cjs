'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../../../../functions/board-core155.js');
const {createLudoDomain}=require('./ludo-domain.cjs');
const scope={roomId:'room-ludo',matchId:'match-ludo'},project='project-test';
function fixture(values=[6,5,6,2,6,4],n=2){
  const players=Array.from({length:n},(_,i)=>'uid-'+i),audit=[],draws=[];
  const sessions=new Map(players.map((uid,i)=>['proof-'+i,{...scope,project,uid,sessionId:'session-'+i,active:true}]));
  sessions.set('renewed',{...sessions.get('proof-0'),sessionId:'renewed'});
  const ports={readSession:p=>sessions.get(p),readDie:r=>{draws.push(r);return values[(draws.length-1)%values.length];},
    auditHook:e=>{audit.push(e);return true;}};
  const domain=createLudoDomain({...scope,project,players},ports);
  const snap=(sessionProof='proof-0',afterSeq=0)=>domain.reconnect({...scope,sessionProof,afterSeq});
  const action=(a)=>{const s=snap(),p='proof-'+players.indexOf(s.turnUid);return domain.move(req(p,s.seq+1,a));};
  return {domain,snap,action,players,ports,sessions,draws,audit};
}
const roll={type:'roll'},piece=i=>({type:'piece',piece:i});
const req=(sessionProof,seq,action,eventId='event-'+seq)=>({...scope,sessionProof,seq,eventId,action});
test('fresh two/four player board starts all pieces at home',()=>{
  for(const n of [2,4]){
    const {snap}=fixture([6],n),s=snap();assert.deepEqual(s.pieces,Array.from({length:n},()=>[-1,-1,-1,-1]));
    assert.equal(s.die,0);assert.deepEqual(s.legalPieces,[]);assert.equal(s.turnUid,'uid-0');
  }
  assert.throws(()=>fixture([6],3),{code:'INVALID_FIXTURE'});
});
test('non-six without mobile piece passes turn; six exits home and retains turn',()=>{
  const {action,snap}=fixture([3,6]);
  assert.equal(action(roll).rolled,3);assert.equal(snap().turnUid,'uid-1');assert.equal(snap().die,0);
  action(roll);assert.deepEqual(snap().legalPieces,[0,1,2,3]);assert.equal(snap().die,6);
  const r=action(piece(0));assert.equal(r.from,-1);assert.equal(r.to,0);assert.equal(snap().turnUid,'uid-1');
});
test('invalid or client-specified dice and wrong turn cannot consume draw',()=>{
  const {domain,draws,snap}=fixture();
  assert.throws(()=>domain.move(req('proof-0',1,{type:'roll',value:6})),{code:'INVALID_ACTION'});
  assert.throws(()=>domain.move(req('proof-0',1,piece(0))),{code:'ROLL_REQUIRED'});
  assert.throws(()=>domain.move(req('proof-1',1,roll)),{code:'TURN_DENIED'});
  assert.throws(()=>domain.move(req('proof-0',2,roll)),{code:'SEQUENCE_GAP'});
  assert.equal(draws.length,0);assert.equal(snap().seq,0);
});
test('valid roll not repeatable until piece moved and no illegal piece action',()=>{
  const {domain,snap,draws,action}=fixture([6]);
  action(roll);
  assert.throws(()=>domain.move(req('proof-0',2,roll)),{code:'PIECE_REQUIRED'});
  assert.throws(()=>domain.move(req('proof-0',2,piece(4))),{code:'INVALID_ACTION'});
  assert.equal(draws.length,1);assert.equal(snap().die,6);
  action(piece(0));assert.equal(snap().pieces[0][0],0);
});
test('three consecutive sixes skip current turn without extra piece move',()=>{
  const {action,snap}=fixture([6,6,6]);
  action(roll);action(piece(0));action(roll);action(piece(0));const r=action(roll);
  assert.equal(r.rolled,6);assert.equal(snap().pieces[0][0],6);
  assert.equal(snap().die,0);assert.equal(snap().sixes,0);assert.equal(snap().turnUid,'uid-1');
});
test('capture on a non-safe cell returns enemy piece to home and grants another turn',()=>{
  const {action,snap}=fixture([6,5,6,2,6,4]);
  action(roll);action(piece(0));action(roll);action(piece(0)); // A to 5
  action(roll);action(piece(0));action(roll);action(piece(0)); // B local 2/global 15
  action(roll);action(piece(0));action(roll);const r=action(piece(0));
  assert.equal(r.to,15);assert.deepEqual(r.captured,[{uid:'uid-1',piece:0}]);
  assert.equal(snap().pieces[1][0],-1);assert.equal(snap().turnUid,'uid-0');
});
test('safe cell prevents capture according to legacy rules',()=>{
  const {action,snap}=fixture([6,5,6,6,6,6,2]);
  action(roll);action(piece(0));action(roll);action(piece(0)); // A=5
  action(roll);action(piece(0));action(roll);action(piece(1));action(roll); // B triple six, skip
  action(roll);action(piece(0));action(roll);const r=action(piece(0)); // A=13
  assert.equal(r.to,13);assert.deepEqual(r.captured,[]);
  assert.equal(snap().pieces[1][0],0);assert.equal(snap().pieces[1][1],0);assert.equal(snap().turnUid,'uid-1');
});
test('audit failure retains pending dice and changed event id cannot reroll',()=>{
  const {domain,ports,snap,draws,audit}=fixture([6,1]),hook=ports.auditHook,before=snap();
  ports.auditHook=()=>false;assert.throws(()=>domain.move(req('proof-0',1,roll)),{code:'AUDIT_FAILED'});
  assert.deepEqual(snap(),before);assert.equal(draws.length,1);
  ports.auditHook=hook;
  const r=domain.move(req('renewed',1,roll,'replacement'));assert.equal(r.rolled,6);
  assert.equal(draws.length,1);assert.equal(audit.length,1);
  assert.deepEqual(domain.move(req('proof-0',1,roll,'replacement')),r);assert.equal(draws.length,1);
});
test('invalid or failed dice port is fail closed, without a committed receipt',()=>{
  const {domain,ports,snap,audit}=fixture();
  for(const value of [0,7,1.5,'6',undefined]){
    ports.readDie=()=>value;assert.throws(()=>domain.move(req('proof-0',1,roll)),{code:'DICE_INVALID'});
  }
  ports.readDie=()=>{throw Error('unavailable');};
  assert.throws(()=>domain.move(req('proof-0',1,roll)),{code:'DICE_UNAVAILABLE'});
  assert.equal(snap().seq,0);assert.equal(audit.length,0);
});
test('session/scope/revocation and event conflicts denied; audit no proof or session',()=>{
  const {domain,snap,draws,sessions,audit}=fixture();
  assert.throws(()=>domain.move({...req('proof-0',1,roll),roomId:'other'}),{code:'SCOPE_DENIED'});
  const r=domain.move(req('proof-0',1,roll));
  assert.deepEqual(domain.move(req('renewed',1,roll)),r);
  assert.throws(()=>domain.move(req('proof-1',1,roll)),{code:'EVENT_CONFLICT'});
  assert.throws(()=>domain.move(req('proof-0',1,piece(0))),{code:'EVENT_CONFLICT'});
  sessions.delete('proof-0');assert.throws(()=>domain.move(req('proof-0',1,roll)),{code:'SESSION_DENIED'});
  assert.equal(snap('renewed').seq,1);assert.equal(draws.length,1);assert.equal(audit.length,1);
  assert.doesNotMatch(JSON.stringify([...audit,...draws]),/sessionProof|sessionId|proof-0|session-0/);
});
test('snapshot mutation and receipt mutation cannot affect authoritative state',()=>{
  const {action,snap}=fixture([6]);const r=action(roll),s=snap();
  s.pieces[0][0]=57;s.players[0]='fake';s.legalPieces.length=0;s.receipts.length=0;
  assert.equal(snap().pieces[0][0],-1);assert.equal(snap().players[0],'uid-0');
  assert.deepEqual(snap().legalPieces,[0,1,2,3]);assert.deepEqual(snap().receipts,[r]);
  assert.throws(()=>{r.rolled=5;},TypeError);
});
test('engine divergence stops piece move before audit',()=>{
  const {action,snap,audit}=fixture([6]);action(roll);const before=snap(),original=engine.move;
  try{engine.move=(...args)=>({...original(...args),turn:1});
    assert.throws(()=>action(piece(0)),{code:'STATE_INTEGRITY'});assert.deepEqual(snap(),before);assert.equal(audit.length,1);
  }finally{engine.move=original;}
});
test('complete games match legacy transition with same synthetic dice and enforce finish',()=>{
  for(const n of [2,4]){
    let seed=13;const values=Array.from({length:2000},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>16)%6+1;});
    const {action,snap,players,draws,domain}=fixture(values,n);let old=engine.init('ludo',players);
    let last,finish=false,steps=0;
    for(;steps<4000;steps++){
      const s=snap(),actor=players.indexOf(s.turnUid);
      let a,oldAction,value;
      if(!s.die){a=roll;oldAction={type:'roll'};value=values[draws.length%values.length];}
      else{
        const chosen=[...s.legalPieces].sort((x,y)=>s.pieces[actor][y]-s.pieces[actor][x]||x-y)[0];
        a=piece(chosen);oldAction={type:'piece',i:chosen};
      }
      last=action(a);
      const random=Math.random;
      try{Math.random=()=>{if(value===undefined)throw Error('unexpected RNG');return (value-0.5)/6;};
        old=engine.move('ludo',old,actor,n,oldAction);
      }finally{Math.random=random;}
      const actual=snap();assert.deepEqual(actual.pieces,old.p);assert.equal(actual.die,old.die);
      assert.equal(actual.sixes,old.sixes);assert.equal(actual.seq,old.step);
      if(last.result){assert.equal(last.result.winnerUid,players[old.winner]);finish=true;break;}
      assert.equal(actual.turnUid,players[old.turn]);
    }
    assert.ok(finish,'synthetic match should finish under event cap');
    assert.throws(()=>domain.move(req('proof-0',snap().seq+1,roll)),{code:'MATCH_TERMINAL'});
    assert.ok(snap().pieces[players.indexOf(last.result.winnerUid)].every(p=>p===57));
  }
});
test('session change after draw preserves pending result for authorized retry',()=>{
  const {domain,snap,ports,draws}=fixture([6,1]),before=snap(),read=ports.readSession;
  let n=0;ports.readSession=p=>++n===2?{...read(p),sessionId:'changed'}:read(p);
  assert.throws(()=>domain.move(req('proof-0',1,roll)),{code:'SESSION_DENIED'});
  ports.readSession=read;assert.deepEqual(snap(),before);
  assert.equal(domain.move(req('renewed',1,roll)).rolled,6);assert.equal(draws.length,1);
});
test('local domain never invokes legacy Math.random and audit is non-reentrant',()=>{
  const original=Math.random;
  try{
    Math.random=()=>{throw Error('external random forbidden');};
    const {domain,ports,snap,action,draws}=fixture([6]);
    ports.auditHook=()=>{assert.throws(()=>snap(),{code:'LUDO_BUSY'});return true;};
    action(roll);action(piece(0));assert.equal(snap().pieces[0][0],0);
    assert.equal(draws.length,1);assert.equal(snap().seq,2);
  }finally{Math.random=original;}
});
