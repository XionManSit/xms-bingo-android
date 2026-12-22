'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createLudoDomain}=require('./ludo-domain.cjs');
const {chooseLudoAction,playLudoAiAction}=require('./ludo-ai.cjs');
const scope={roomId:'room-ludo-ai',matchId:'match-ludo-ai'},project='project-test';
function fixture(n=2,values=[6,5,6,2,6,4]){
  const players=Array.from({length:n},(_,i)=>'uid-'+i),draws=[],audit=[];
  const sessions=new Map(players.map((uid,i)=>['proof-'+i,{...scope,project,uid,sessionId:'session-'+i,active:true}]));
  const ports={readSession:p=>sessions.get(p),readDie:r=>{draws.push(r);return values[(draws.length-1)%values.length];},
    auditHook:e=>{audit.push(e);return true;}};
  const domain=createLudoDomain({...scope,project,players},ports);
  const snap=(sessionProof='proof-0')=>domain.reconnect({...scope,sessionProof,afterSeq:0});
  const task=(extra={})=>({...scope,sessionProof:'proof-0',aiUid:'uid-0',expectedSeq:snap().seq,eventId:'ai-'+(snap().seq+1),difficulty:'hard',...extra});
  return {domain,snap,task,draws,audit,ports,sessions,players};
}
function board(pieces,die=3,legal=[0,1]){
  return {...scope,seq:20,players:['uid-0','uid-1'],turnUid:'uid-0',pieces,die,sixes:die===6?1:0,legalPieces:legal,result:null,receipts:[]};
}
test('all three levels propose a roll without choosing die or sampling RNG',()=>{
  const {snap,draws}=fixture(),before=snap();
  for(const difficulty of ['easy','normal','hard'])assert.deepEqual(chooseLudoAction(before,difficulty),
    {action:{type:'roll'},candidatesEvaluated:0});
  assert.equal(draws.length,0);assert.deepEqual(snap(),before);
});
test('all three choose a legal piece after the committed die, without further roll',()=>{
  const {domain,snap,task,draws}=fixture();
  playLudoAiAction(domain,task());
  const current=snap(),before=structuredClone(current);
  assert.equal(current.die,6);
  for(const difficulty of ['easy','normal','hard']){
    const a=chooseLudoAction(current,difficulty);
    assert.ok(current.legalPieces.includes(a.action.piece));assert.ok(a.candidatesEvaluated<=4);
    assert.deepEqual(a,chooseLudoAction(current,difficulty));
  }
  assert.deepEqual(current,before);assert.equal(draws.length,1);
  playLudoAiAction(domain,task());assert.equal(draws.length,1);assert.equal(snap().seq,2);
});
test('normal and hard choose available capture over easy first piece',()=>{
  const s=board([[5,11,-1,-1],[2,-1,-1,-1]],4);
  assert.equal(chooseLudoAction(s,'easy').action.piece,0);
  assert.equal(chooseLudoAction(s,'normal').action.piece,1);
  assert.equal(chooseLudoAction(s,'hard').action.piece,1);
});
test('hard considers enemy reach and protects piece on known safe cell',()=>{
  const s=board([[16,18,-1,-1],[0,-1,-1,-1]]);
  assert.equal(chooseLudoAction(s,'normal').action.piece,0);
  assert.equal(chooseLudoAction(s,'hard').action.piece,1);
});
test('normal and hard prefer exact finish over unnecessary piece move',()=>{
  const s=board([[10,54,-1,-1],[0,-1,-1,-1]],3);
  assert.equal(chooseLudoAction(s,'normal').action.piece,1);
  assert.equal(chooseLudoAction(s,'hard').action.piece,1);
});
test('overshoot is excluded and invalid snapshot/difficulty rejected',()=>{
  const s=board([[56,50,-1,-1],[0,-1,-1,-1]],3,[1]);
  for(const level of ['easy','normal','hard'])assert.equal(chooseLudoAction(s,level).action.piece,1);
  for(const bad of [{...s,die:7},{...s,legalPieces:[0,1]},{...s,turnUid:'other'},{...s,sixes:2},
    {...s,pieces:[[58,50,-1,-1],[0,-1,-1,-1]]},{...s,nextDie:6}])
    assert.throws(()=>chooseLudoAction(bad,'hard'),{code:'LUDO_AI_STATE'});
  assert.throws(()=>chooseLudoAction(s,'expert'),{code:'LUDO_AI_DIFFICULTY'});
});
test('valid terminal snapshot returns no further AI action',()=>{
  const s={...board([[57,57,57,57],[1,2,3,4]],0,[]),turnUid:null,result:{...scope,kind:'win',winnerUid:'uid-0'}};
  assert.equal(chooseLudoAction(s,'hard').action,null);
});
test('scheduler commits roll then piece; old request and wrong turn rejected',()=>{
  const {domain,task,snap,draws}=fixture();
  const first=task();assert.equal(playLudoAiAction(domain,first).rolled,6);
  assert.throws(()=>playLudoAiAction(domain,first),{code:'LUDO_AI_STALE'});
  assert.equal(playLudoAiAction(domain,task()).seq,2);
  playLudoAiAction(domain,task());playLudoAiAction(domain,task());
  assert.equal(snap().turnUid,'uid-1');
  assert.throws(()=>playLudoAiAction(domain,task()),{code:'TURN_DENIED'});
  assert.equal(draws.length,2);
});
test('invalid proof or attempted dice injection cannot commit',()=>{
  const {domain,task,draws,snap,sessions}=fixture();
  assert.throws(()=>playLudoAiAction(domain,task({sessionProof:'proof-1'})),{code:'TURN_DENIED'});
  assert.throws(()=>playLudoAiAction(domain,{...task(),die:6}),{code:'LUDO_AI_REQUEST'});
  assert.throws(()=>playLudoAiAction(domain,task({roomId:'else'})),{code:'SCOPE_DENIED'});
  const r=task();sessions.delete('proof-0');assert.throws(()=>playLudoAiAction(domain,r),{code:'SESSION_DENIED'});
  assert.equal(snap('proof-1').seq,0);assert.equal(draws.length,0);
});
test('audit denial and retry use same trusted die, not AI-chosen die',()=>{
  const {domain,task,snap,ports,draws}=fixture(),hook=ports.auditHook,r=task();
  ports.auditHook=()=>false;
  assert.throws(()=>playLudoAiAction(domain,r),{code:'AUDIT_FAILED'});
  assert.equal(snap().seq,0);assert.equal(draws.length,1);
  ports.auditHook=hook;
  assert.equal(playLudoAiAction(domain,r).rolled,6);
  assert.equal(draws.length,1);
});
test('chooser never calls random in roll or piece phase',()=>{
  const original=Math.random;
  try{
    Math.random=()=>{throw Error('unexpected RNG');};
    const {snap}=fixture(2,[6]);
    assert.equal(chooseLudoAction(snap(),'hard').action.type,'roll');
    assert.ok(chooseLudoAction(board([[16,18,-1,-1],[0,-1,-1,-1]]),'hard').action);
  }finally{Math.random=original;}
});
test('all strategies complete two/four-player matches with independent per-seat difficulty',()=>{
  for(const n of [2,4]){
    let seed=17;const values=Array.from({length:2048},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return 1+(seed>>>16)%6;});
    const {domain,snap,players,draws}=fixture(n,values);
    let finished=false,rolls=0;
    for(let seq=0;seq<4096;seq++){
      const s=snap(),actor=players.indexOf(s.turnUid),difficulty=['easy','normal','hard','hard'][actor];
      const choice=chooseLudoAction(s,difficulty);
      if(choice.action.type==='roll')rolls++;else assert.ok(s.legalPieces.includes(choice.action.piece));
      const r=playLudoAiAction(domain,{...scope,sessionProof:'proof-'+actor,aiUid:s.turnUid,
        expectedSeq:seq,eventId:'sim-'+seq,difficulty});
      assert.equal(draws.length,rolls);
      if(r.result){assert.ok(snap().pieces[players.indexOf(r.result.winnerUid)].every(x=>x===57));finished=true;break;}
    }
    assert.ok(finished);
  }
});
