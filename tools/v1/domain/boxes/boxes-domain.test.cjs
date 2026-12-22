'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const engine=require('../../../../functions/board-core155.js');
const {createBoxesDomain}=require('./boxes-domain.cjs');
const scope={roomId:'room-boxes',matchId:'match-boxes'};
const project='project-fixture';
function fixture(n=2) {
  const players=Array.from({length:n},(_,i)=>'uid-'+i);
  const sessions=new Map(players.map((uid,i)=>['proof-'+i,{...scope,project,uid,sessionId:'session-'+i,active:true}]));
  sessions.set('renewed',{...sessions.get('proof-0'),sessionId:'renewed-session'});
  sessions.set('outsider',{...sessions.get('proof-0'),uid:'other'});
  const audit=[];
  const ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const domain=createBoxesDomain({...scope,project,players},ports);
  const snapshot=(proof='proof-0',afterSeq=0)=>domain.reconnect({...scope,sessionProof:proof,afterSeq});
  function play(edge) {
    const s=snapshot();
    const actor=players.indexOf(s.turnUid);
    return domain.move(request('proof-'+actor,s.seq+1,edge));
  }
  return {players,sessions,audit,ports,domain,snapshot,play};
}
function request(proof,seq,edge,eventId='event-'+seq) {
  return {...scope,sessionProof:proof,seq,eventId,action:{type:'edge',edge}};
}
test('fresh board has 24 edges, nine boxes and zero points for 2 to 4 players',()=>{
  for(const n of [2,3,4]) {
    const {snapshot}=fixture(n),s=snapshot();
    assert.deepEqual(s.edges,Array(24).fill(-1));assert.deepEqual(s.boxes,Array(9).fill(-1));
    assert.deepEqual(s.scores,Array(n).fill(0));assert.equal(s.turnUid,'uid-0');assert.equal(s.seq,0);
  }
});
test('legal edge advances turn; wrong player and occupied edge leave state unchanged',()=>{
  const {domain,snapshot,audit}=fixture();
  assert.throws(()=>domain.move(request('proof-1',1,0)),{code:'TURN_DENIED'});
  domain.move(request('proof-0',1,0));
  const s=snapshot();assert.equal(s.edges[0],0);assert.equal(s.turnUid,'uid-1');
  assert.throws(()=>domain.move(request('proof-1',2,0)),{code:'EDGE_OCCUPIED'});
  assert.deepEqual(snapshot(),s);assert.equal(audit.length,1);
});
test('a completed box earns one point and retains turn',()=>{
  const {play,snapshot}=fixture();
  for(const e of [0,3,12])play(e);
  const prior=snapshot().turnUid,r=play(13);
  assert.deepEqual(r.claimed,[0]);assert.equal(r.scores.reduce((a,b)=>a+b),1);
  assert.equal(snapshot().turnUid,prior);
});
test('shared edge can complete two boxes and records both once',()=>{
  const {play,snapshot,domain}=fixture();
  for(const e of [0,3,12,1,4,14])play(e);
  const before=snapshot(),r=play(13);
  assert.deepEqual(r.claimed,[0,1]);assert.deepEqual(r.scores,[2,0]);
  assert.equal(snapshot().turnUid,before.turnUid);
  assert.deepEqual(domain.move(request('proof-0',7,13)),r);
  assert.deepEqual(snapshot().scores,[2,0]);
});
test('full two-player game derives winner from final nine boxes and locks terminal result',()=>{
  const {play,snapshot,domain,audit}=fixture();
  let last;for(let e=0;e<24;e++)last=play(e);
  assert.deepEqual(last.result,{...scope,kind:'win',winnerUid:'uid-1',scores:[3,6]});
  const s=snapshot();assert.equal(s.seq,24);assert.equal(s.turnUid,null);assert.equal(s.receipts.length,24);
  const actor=s.edges[23];assert.deepEqual(domain.move(request('proof-'+actor,24,23)),last);
  assert.throws(()=>domain.move(request('proof-0',25,0)),{code:'MATCH_TERMINAL'});
  assert.equal(audit.length,24);assert.deepEqual(snapshot(),s);
});
test('three and four-player ties preserve engine classification without awarding a winner',()=>{
  for(const n of [3,4]){
    const {play,snapshot}=fixture(n);let last;
    for(let e=0;e<24;e++) last=play(e);
    assert.equal(last.result.kind,'tie');assert.equal(last.result.winnerUid,null);
    assert.equal(last.scores.reduce((a,b)=>a+b),9);
    assert.equal(snapshot().turnUid,null);
  }
});
test('invalid action, client score, invalid sequence and scope denied',()=>{
  const {domain,snapshot}=fixture(),s=snapshot();
  for(const edge of [-1,24,1.5,'1',NaN])assert.throws(()=>domain.move(request('proof-0',1,edge)),{code:'INVALID_ACTION'});
  assert.throws(()=>domain.move({...request('proof-0',1,0),score:9}),{code:'INVALID_REQUEST'});
  assert.throws(()=>domain.move({...request('proof-0',1,0),action:{type:'edge',edge:0,winnerUid:'uid-0'}}),{code:'INVALID_ACTION'});
  assert.throws(()=>domain.move(request('proof-0',2,0)),{code:'SEQUENCE_GAP'});
  assert.throws(()=>domain.move({...request('proof-0',1,0),matchId:'else'}),{code:'SCOPE_DENIED'});
  assert.deepEqual(snapshot(),s);
});
test('identity is scoped and renewed sessions may retry old event exactly once',()=>{
  const {domain,sessions,audit,snapshot}=fixture();
  const r=domain.move(request('proof-0',1,0));
  assert.deepEqual(domain.move(request('renewed',1,0)),r);
  assert.throws(()=>domain.move(request('proof-1',1,0)),{code:'EVENT_CONFLICT'});
  assert.throws(()=>domain.move(request('renewed',1,1)),{code:'EVENT_CONFLICT'});
  assert.throws(()=>domain.move(request('renewed',1,0,'other-event')),{code:'STALE_SEQUENCE'});
  sessions.delete('proof-0');
  assert.throws(()=>domain.move(request('proof-0',1,0)),{code:'SESSION_DENIED'});
  assert.throws(()=>snapshot('outsider'),{code:'SESSION_DENIED'});
  assert.equal(audit.length,1);
});
test('audit rejection and session switch before audit leave no state or receipt',()=>{
  const {domain,ports,snapshot,audit}=fixture();
  const before=snapshot(),hook=ports.auditHook;
  ports.auditHook=()=>false;
  assert.throws(()=>domain.move(request('proof-0',1,0)),{code:'AUDIT_FAILED'});
  ports.auditHook=hook;
  const resolver=ports.readSession;let count=0;
  ports.readSession=p=>{const s=resolver(p);return ++count===2?{...s,sessionId:'new'}:s;};
  assert.throws(()=>domain.move(request('proof-0',1,0)),{code:'SESSION_DENIED'});
  ports.readSession=resolver;assert.deepEqual(snapshot(),before);assert.equal(audit.length,0);
  assert.equal(domain.move(request('proof-0',1,0)).seq,1);
});
test('snapshot copies arrays, receipts are frozen and audit contains no proof/session',()=>{
  const {domain,snapshot,audit}=fixture();
  const r=domain.move(request('proof-0',1,0)),s=snapshot();
  s.edges[0]=99;s.boxes[0]=99;s.scores[0]=99;s.players[0]='fake';s.receipts.length=0;
  assert.equal(snapshot().edges[0],0);assert.equal(snapshot().boxes[0],-1);assert.equal(snapshot().players[0],'uid-0');
  assert.throws(()=>{r.scores[0]=999;},TypeError);
  assert.throws(()=>{r.claimed.push(0);},TypeError);
  assert.doesNotMatch(JSON.stringify(audit),/sessionProof|sessionId|proof-0|session-0/);
  assert.deepEqual(snapshot('proof-1',1).receipts,[]);
  assert.throws(()=>snapshot('proof-1',2),{code:'SEQUENCE_GAP'});
});
test('independent transition validator rejects inconsistent engine result before audit',()=>{
  const {domain,snapshot,audit}=fixture(),s=snapshot(),original=engine.move;
  try {
    engine.move=(...args)=>({...original(...args),turn:0});
    assert.throws(()=>domain.move(request('proof-0',1,0)),{code:'STATE_INTEGRITY'});
    assert.deepEqual(snapshot(),s);assert.equal(audit.length,0);
  }finally{engine.move=original;}
});
test('reentrant domain action rejected while audit runs',()=>{
  const {domain,ports,snapshot}=fixture();
  ports.auditHook=()=>{assert.throws(()=>snapshot(),{code:'BOXES_BUSY'});return true;};
  assert.equal(domain.move(request('proof-0',1,0)).seq,1);
});
test('invalid player count and duplicate UID fail closed',()=>{
  const ports={readSession(){},auditHook(){}};
  for(const players of [[],['x'],['x','x'],['a','b','c','d','e']])
    assert.throws(()=>createBoxesDomain({...scope,project,players},ports),{code:'INVALID_FIXTURE'});
});
test('project, room, match, inactive and malformed session denied',()=>{
  const {domain,sessions,snapshot}=fixture(),s=snapshot(),original=sessions.get('proof-0');
  for(const change of [{project:'other'},{roomId:'other'},{matchId:'other'},{active:false},{sessionId:''}]) {
    sessions.set('proof-0',{...original,...change});
    assert.throws(()=>domain.move(request('proof-0',1,0)),{code:'SESSION_DENIED'});
  }
  sessions.set('proof-0',original);assert.deepEqual(snapshot(),s);
});
test('mixed edge permutations preserve unique ownership and sum of nine scores',()=>{
  const {play,snapshot}=fixture(3);
  const order=[12,3,22,6,10,16,8,11,23,14,0,15,2,18,13,21,19,7,17,5,20,1,4,9];
  let points=0;
  for(const edge of order){
    const r=play(edge);points+=r.claimed.length;
    const s=snapshot();
    assert.equal(s.scores.reduce((a,b)=>a+b,0),points);
    assert.equal(s.edges.filter(e=>e>=0).length,s.seq);
    assert.equal(s.boxes.filter(b=>b>=0).length,points);
  }
  assert.equal(points,9);
});
