'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const engine=require('../../../../functions/board-core155.js');
const {createShipsDomain}=require('./ships-domain.cjs');
const scope={roomId:'room-ships',matchId:'match-ships'},project='project-test';
const A=[[0,1,2],[7,8,9],[14,15],[21,22]],B=[[28,29,30],[35,36,37],[42,43],[45,46]];
const ALT=[[28,29,30],[31,32,33],[38,39],[47,48]];
function fixture(fleets=[A,B]){
  const players=['uid-a','uid-b'],audit=[];
  const sessions=new Map([['a','uid-a'],['b','uid-b'],['renewed','uid-a'],['observer','outside']].map(([p,uid])=>
    [p,{...scope,project,uid,sessionId:'session-'+p,active:true}]));
  const ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const config={...scope,project,players,fleets:structuredClone(fleets)};
  const domain=createShipsDomain(config,ports);
  const snap=(sessionProof='a',afterSeq=0)=>domain.reconnect({...scope,sessionProof,afterSeq});
  return {domain,snap,ports,sessions,audit,config};
}
const shot=(sessionProof,seq,cell,eventId='shot-'+seq)=>({...scope,sessionProof,seq,eventId,action:{type:'shot',cell}});
test('board exposes only own fleet and public observations; no opponent coordinates',()=>{
  const {snap}=fixture();
  assert.deepEqual(snap('a').ownFleet,A);assert.deepEqual(snap('b').ownFleet,B);
  assert.deepEqual(snap('a').outgoing,[]);assert.deepEqual(snap('a').incoming,[]);
  assert.deepEqual(Object.keys(snap()).sort(),['roomId','matchId','seq','turnUid','yourUid','ownFleet','outgoing','incoming','result','receipts'].sort());
});
test('indistinguishable opponent fleets before and after same observed hit/miss',()=>{
  const x=fixture([A,B]),y=fixture([A,ALT]);
  assert.deepEqual(x.snap(),y.snap());
  for(const f of [x,y]){
    f.domain.move(shot('a',1,28));f.domain.move(shot('b',2,48));f.domain.move(shot('a',3,4));
  }
  assert.deepEqual(x.snap(),y.snap());
  assert.deepEqual(x.audit,y.audit);
});
test('valid 7x7 horizontal/vertical fleets and fleet cloning',()=>{
  const vertical=[[0,7,14],[1,8,15],[2,9],[3,10]];
  const {snap,config}=fixture([vertical,B]);
  config.fleets[0][0][0]=48;
  assert.deepEqual(snap().ownFleet,vertical);
});
test('invalid fleet geometry, overlap, sizes, out-of-range and duplicate seat denied',()=>{
  for(const bad of [
    [[6,7,8],[14,15,16],[21,22],[28,29]],
    [[0,8,16],[7,8,9],[14,15],[21,22]],
    [[0,1,2],[2,3,4],[14,15],[21,22]],
    [[0,1,2],[7,8,9],[14,15],[48,49]],
    [[0,1,2],[7,8,9],[14,15],[21,21]],
    [[0,1],[7,8],[14,15],[21,22]],
  ])assert.throws(()=>fixture([bad,B]),{code:'FLEET_INVALID'});
  const {config,ports}=fixture();
  assert.throws(()=>createShipsDomain({...config,players:['same','same']},ports),{code:'INVALID_FIXTURE'});
});
test('hit and miss always alternate turns, including after hit',()=>{
  const {domain,snap}=fixture();
  const h=domain.move(shot('a',1,28));assert.equal(h.hit,true);assert.equal(snap().turnUid,'uid-b');
  const m=domain.move(shot('b',2,48));assert.equal(m.hit,false);assert.equal(snap().turnUid,'uid-a');
  assert.deepEqual(snap().outgoing,[{cell:28,hit:true}]);assert.deepEqual(snap().incoming,[{cell:48,hit:false}]);
});
test('repeat target, stale sequence and wrong turn leave authoritative state unchanged',()=>{
  const {domain,snap,audit}=fixture(),initial=snap();
  assert.throws(()=>domain.move(shot('b',1,28)),{code:'TURN_DENIED'});
  assert.deepEqual(snap(),initial);
  domain.move(shot('a',1,28));domain.move(shot('b',2,48));const before=snap();
  assert.throws(()=>domain.move(shot('a',3,28)),{code:'SHOT_REPEATED'});
  assert.throws(()=>domain.move(shot('a',4,29)),{code:'SEQUENCE_GAP'});
  assert.throws(()=>domain.move(shot('a',1,29,'new')),{code:'STALE_SEQUENCE'});
  assert.deepEqual(snap(),before);assert.equal(audit.length,2);
});
test('action and DTO reject client hit, winner, fleet and invalid coordinates',()=>{
  const {domain,snap}=fixture();
  for(const c of [-1,49,1.5,'1',NaN])assert.throws(()=>domain.move(shot('a',1,c)),{code:'INVALID_ACTION'});
  assert.throws(()=>domain.move({...shot('a',1,28),winnerUid:'uid-a'}),{code:'INVALID_REQUEST'});
  assert.throws(()=>domain.move({...shot('a',1,28),action:{type:'shot',cell:28,hit:true}}),{code:'INVALID_ACTION'});
  assert.throws(()=>domain.move({...shot('a',1,28),fleet:B}),{code:'INVALID_REQUEST'});
  assert.equal(snap().seq,0);
});
test('renewed valid session gets identical receipt; conflicts cannot retrieve other receipt',()=>{
  const {domain,snap,audit}=fixture();
  const r=domain.move(shot('a',1,28));
  assert.deepEqual(domain.move(shot('renewed',1,28)),r);
  assert.throws(()=>domain.move(shot('b',1,28)),{code:'EVENT_CONFLICT'});
  assert.throws(()=>domain.move(shot('a',1,29)),{code:'EVENT_CONFLICT'});
  assert.deepEqual(snap('a').receipts,[r]);assert.deepEqual(snap('b').receipts,[]);
  assert.equal(audit.length,1);
});
test('scope, observer, inactive and changed project reject reads and writes',()=>{
  const {domain,snap,sessions}=fixture();
  assert.throws(()=>snap('observer'),{code:'SESSION_DENIED'});
  assert.throws(()=>domain.move({...shot('a',1,28),roomId:'other'}),{code:'SCOPE_DENIED'});
  const original=sessions.get('a');
  for(const patch of [{active:false},{project:'other'},{matchId:'other'},{roomId:'other'},{sessionId:''}]){
    sessions.set('a',{...original,...patch});assert.throws(()=>snap(),{code:'SESSION_DENIED'});
    assert.throws(()=>domain.move(shot('a',1,28)),{code:'SESSION_DENIED'});
  }
  sessions.set('a',original);assert.equal(snap().seq,0);
});
test('audit deny or session switch before audit leaves no receipt and no mutation',()=>{
  const {domain,snap,ports,audit}=fixture(),before=snap(),hook=ports.auditHook;
  ports.auditHook=()=>false;assert.throws(()=>domain.move(shot('a',1,28)),{code:'AUDIT_FAILED'});
  ports.auditHook=hook;
  const read=ports.readSession;let count=0;
  ports.readSession=p=>++count===2?{...read(p),sessionId:'changed'}:read(p);
  assert.throws(()=>domain.move(shot('a',1,28)),{code:'SESSION_DENIED'});
  ports.readSession=read;assert.deepEqual(snap(),before);assert.equal(audit.length,0);
  assert.equal(domain.move(shot('a',1,28)).seq,1);
});
test('terminal exactly on tenth hit, result frozen, retries do not re-audit or leak fleet',()=>{
  const {domain,snap,audit}=fixture();
  const misses=Array.from({length:49},(_,i)=>48-i).filter(i=>!A.flat().includes(i));
  let last;
  for(let i=0;i<10;i++){
    last=domain.move(shot('a',2*i+1,B.flat()[i]));
    if(i<9){assert.equal(last.result,null);domain.move(shot('b',2*i+2,misses[i]));}
  }
  assert.deepEqual(last.result,{...scope,kind:'win',winnerUid:'uid-a'});
  const s=snap();assert.equal(s.turnUid,null);assert.equal(s.seq,19);assert.equal(audit.length,19);
  assert.deepEqual(domain.move(shot('renewed',19,B.flat()[9])),last);
  assert.throws(()=>domain.move(shot('b',20,0)),{code:'MATCH_TERMINAL'});
  assert.throws(()=>{last.result.winnerUid='uid-b';},TypeError);
  assert.equal(audit.length,19);assert.deepEqual(snap(),s);
});
test('snapshot mutation cannot change stored fleet, observations or receipt',()=>{
  const {domain,snap,audit}=fixture();const r=domain.move(shot('a',1,28)),s=snap();
  s.ownFleet[0][0]=48;s.outgoing[0].hit=false;s.receipts.pop();
  assert.deepEqual(snap().ownFleet,A);assert.equal(snap().outgoing[0].hit,true);
  assert.deepEqual(snap().receipts,[r]);assert.throws(()=>{r.hit=false;},TypeError);
  assert.doesNotMatch(JSON.stringify(audit),/sessionProof|sessionId|ownFleet|fleet/);
});
test('reconnect afterSeq filters only requester receipts; future cursor denied',()=>{
  const {domain,snap}=fixture();
  domain.move(shot('a',1,28));domain.move(shot('b',2,48));const r=domain.move(shot('a',3,29));
  assert.deepEqual(snap('a',1).receipts,[r]);assert.equal(snap('b',1).receipts.length,1);
  assert.throws(()=>snap('a',4),{code:'SEQUENCE_GAP'});
});
test('independent engine state validator catches inconsistent result before audit',()=>{
  const {domain,snap,audit}=fixture(),original=engine.move,before=snap();
  try{engine.move=(...args)=>({...original(...args),winner:0});
    assert.throws(()=>domain.move(shot('a',1,28)),{code:'STATE_INTEGRITY'});
    assert.deepEqual(snap(),before);assert.equal(audit.length,0);
  }finally{engine.move=original;}
});
test('reentrant request from audit is rejected without duplicate commit',()=>{
  const {domain,snap,ports}=fixture();
  ports.auditHook=()=>{assert.throws(()=>snap(),{code:'SHIPS_BUSY'});return true;};
  assert.equal(domain.move(shot('a',1,28)).seq,1);assert.equal(snap().receipts.length,1);
});
test('second player may win and nonwinning player receives only own observations',()=>{
  const {domain,snap}=fixture();const misses=Array.from({length:49},(_,i)=>i).filter(i=>!B.flat().includes(i));
  let last;
  for(let i=0;i<10;i++){domain.move(shot('a',2*i+1,misses[i]));last=domain.move(shot('b',2*i+2,A.flat()[i]));}
  assert.equal(last.result.winnerUid,'uid-b');assert.equal(snap('a').seq,20);
  assert.deepEqual(snap('a').ownFleet,A);assert.deepEqual(snap('b').ownFleet,B);
  assert.equal(snap('a').receipts.length,10);assert.ok(snap('a').receipts.every(r=>!r.hit));
});
test('trusted fleet fixture does not invoke legacy random fleet generator',()=>{
  const original=Math.random;
  try{Math.random=()=>{throw Error('unexpected random generation');};
    const {domain}=fixture();assert.equal(domain.move(shot('a',1,28)).hit,true);
  }finally{Math.random=original;}
});
