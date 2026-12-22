'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createShipsDomain}=require('./ships-domain.cjs');
const {chooseShipsShot,playShipsAiTurn}=require('./ships-ai.cjs');
const scope={roomId:'room-ai-ships',matchId:'match-ai-ships'},project='project-test';
const A=[[0,1,2],[7,8,9],[14,15],[21,22]],B=[[28,29,30],[35,36,37],[42,43],[45,46]],ALT=[[28,29,30],[31,32,33],[38,39],[47,48]];
function fixture(fleets=[A,B]){
  const players=['uid-a','uid-b'],audit=[];
  const sessions=new Map([['a','uid-a'],['b','uid-b']].map(([p,uid])=>[p,{...scope,project,uid,sessionId:'session-'+p,active:true}]));
  const ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const domain=createShipsDomain({...scope,project,players,fleets},ports);
  const snap=(p='a')=>domain.reconnect({...scope,sessionProof:p,afterSeq:0});
  const task=(extra={})=>({...scope,sessionProof:'a',aiUid:'uid-a',expectedSeq:snap().seq,eventId:'ai-'+(snap().seq+1),difficulty:'hard',...extra});
  const shot=(p,seq,cell)=>domain.move({...scope,sessionProof:p,eventId:'human-'+seq,seq,action:{type:'shot',cell}});
  return {domain,snap,task,shot,ports,audit,sessions};
}
const obs=(outgoing=[],terminal=false)=>({outgoing,terminal});
test('three levels choose only unshot cells, deterministic and bounded',()=>{
  const o=obs([{cell:0,hit:false},{cell:24,hit:true}]),before=structuredClone(o);
  for(const level of ['easy','normal','hard']){
    const a=chooseShipsShot(o,level);
    assert.ok(a.action.cell>=0&&a.action.cell<49&&!o.outgoing.some(x=>x.cell===a.action.cell));
    assert.ok(a.placementsConsidered<=154);
    assert.deepEqual(chooseShipsShot(o,level),a);
  }
  assert.deepEqual(o,before);
});
test('normal targets neighbor of observed hit and easy follows fixed hunt order',()=>{
  const o=obs([{cell:24,hit:true}]);
  assert.equal(chooseShipsShot(o,'easy').action.cell,0);
  assert.ok([17,23,25,31].includes(chooseShipsShot(o,'normal').action.cell));
});
test('hard follows aligned observations and excludes known miss',()=>{
  const o=obs([{cell:23,hit:true},{cell:24,hit:true},{cell:22,hit:false}]);
  const a=chooseShipsShot(o,'hard');
  assert.equal(a.action.cell,25);
  assert.equal(a.placementsConsidered,154);
  assert.notEqual(chooseShipsShot(o,'easy').action.cell,25);
});
test('AI chooses same shot in two indistinguishable hidden fleet worlds',()=>{
  const x=fixture([A,B]),y=fixture([A,ALT]);
  for(const f of [x,y]){f.shot('a',1,28);f.shot('b',2,48);f.shot('a',3,4);f.shot('b',4,47);}
  assert.deepEqual(x.snap(),y.snap());
  for(const level of ['easy','normal','hard']){
    const a=chooseShipsShot(obs(x.snap().outgoing),level),b=chooseShipsShot(obs(y.snap().outgoing),level);
    assert.deepEqual(a,b);
  }
  const a=playShipsAiTurn(x.domain,x.task()),b=playShipsAiTurn(y.domain,y.task());
  assert.equal(a.cell,b.cell); // outcome may legitimately differ in hidden worlds
});
test('chooser rejects hidden fleet or any extra fields, duplicate and corrupt observations',()=>{
  for(const bad of [
    {...obs(),opponentFleet:B},{...obs(),ownFleet:A},{...obs(),uid:'uid-a'},
    obs([{cell:1,hit:true},{cell:1,hit:false}]),obs([{cell:49,hit:false}]),obs([{cell:1,hit:'yes'}]),
    obs([{cell:1,hit:true,ship:0}]),obs(Array.from({length:10},(_,cell)=>({cell,hit:true}))),
    obs(Array.from({length:11},(_,cell)=>({cell,hit:true})),true)
  ])assert.throws(()=>chooseShipsShot(bad,'hard'),{code:'SHIPS_AI_OBSERVATION'});
  assert.throws(()=>chooseShipsShot(obs(),'expert'),{code:'SHIPS_AI_DIFFICULTY'});
});
test('terminal win or loss always produces null and no more targeting',()=>{
  assert.equal(chooseShipsShot(obs([],true),'hard').action,null);
  assert.equal(chooseShipsShot(obs(Array.from({length:10},(_,cell)=>({cell,hit:true})),true),'normal').action,null);
});
test('AI submits one authoritative shot, stale retry and wrong turn denied',()=>{
  const {domain,snap,task,audit}=fixture(),input=task();
  const r=playShipsAiTurn(domain,input);assert.equal(r.seq,1);
  assert.equal(snap().turnUid,'uid-b');assert.equal(audit.length,1);
  assert.throws(()=>playShipsAiTurn(domain,input),{code:'SHIPS_AI_STALE'});
  assert.throws(()=>playShipsAiTurn(domain,task()),{code:'TURN_DENIED'});
  assert.equal(audit.length,1);
});
test('wrong proof, revoked session, scope mismatch and forged DTO cannot commit',()=>{
  const {domain,task,snap,audit,sessions}=fixture();
  assert.throws(()=>playShipsAiTurn(domain,task({sessionProof:'b'})),{code:'SHIPS_AI_IDENTITY'});
  assert.throws(()=>playShipsAiTurn(domain,task({roomId:'other'})),{code:'SCOPE_DENIED'});
  assert.throws(()=>playShipsAiTurn(domain,{...task(),opponentFleet:B}),{code:'SHIPS_AI_REQUEST'});
  const t=task();sessions.delete('a');assert.throws(()=>playShipsAiTurn(domain,t),{code:'SESSION_DENIED'});
  assert.equal(snap('b').seq,0);assert.equal(audit.length,0);
});
test('audit reject preserves observation and same input can retry after recovery',()=>{
  const {domain,task,snap,ports,audit}=fixture(),r=task(),before=snap(),hook=ports.auditHook;
  ports.auditHook=()=>false;assert.throws(()=>playShipsAiTurn(domain,r),{code:'AUDIT_FAILED'});
  assert.deepEqual(snap(),before);ports.auditHook=hook;
  assert.equal(playShipsAiTurn(domain,r).seq,1);assert.equal(audit.length,1);
});
test('all three strategies complete legal synthetic matches with no duplicate targets',()=>{
  for(const difficulty of ['easy','normal','hard']){
    const {domain,snap}=fixture();let terminal;
    for(let seq=0;seq<98;seq++){
      const s=snap(),p=s.turnUid==='uid-a'?'a':'b';
      const own=snap(p);
      const r=playShipsAiTurn(domain,{...scope,aiUid:own.yourUid,sessionProof:p,expectedSeq:seq,eventId:'auto-'+seq,difficulty});
      assert.ok(!own.outgoing.some(x=>x.cell===r.cell));
      if(r.result){terminal=r.result;break;}
    }
    assert.ok(terminal);assert.equal(snap().turnUid,null);
    const p=terminal.winnerUid==='uid-a'?'a':'b';
    assert.equal(snap(p).outgoing.filter(x=>x.hit).length,10);
    assert.throws(()=>playShipsAiTurn(domain,{...scope,aiUid:snap(p).yourUid,sessionProof:p,
      expectedSeq:snap(p).seq,eventId:'after-final',difficulty}),{code:'MATCH_TERMINAL'});
  }
});
test('late-game chooser never repeats a target even after many misses',()=>{
  const hits=new Set([0,1,2,7,8,9,14,15,21]);
  const o=obs(Array.from({length:48},(_,cell)=>({cell,hit:hits.has(cell)})));
  for(const level of ['easy','normal','hard'])assert.equal(chooseShipsShot(o,level).action.cell,48);
});
test('adapter does not read own fleet, opponent fleet, incoming shots or receipts',()=>{
  const {domain,task}=fixture(),input=task();
  const wrapped={move:domain.move,reconnect(r){
    const s=domain.reconnect(r);
    for(const key of ['ownFleet','opponentFleet','incoming','receipts'])Object.defineProperty(s,key,{
      get(){throw Error('forbidden observation '+key);}
    });
    return s;
  }};
  assert.equal(playShipsAiTurn(wrapped,input).seq,1);
});
test('chooser requires no random or external input',()=>{
  const original=Math.random;
  try{
    Math.random=()=>{throw Error('random not permitted');};
    for(const level of ['easy','normal','hard'])assert.ok(chooseShipsShot(obs(),level).action);
  }finally{Math.random=original;}
});
