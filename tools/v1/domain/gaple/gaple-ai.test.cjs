'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createGapleDomain}=require('./gaple-domain.cjs');
const {observe,chooseGapleAction,playGapleAiTurn}=require('./gaple-ai.cjs');
const scope={roomId:'room-g-ai',matchId:'match-g-ai'},project='project-test',players=['u0','u1','u2','u3'];
const deck=Array.from({length:49},(_,i)=>i).filter(t=>Math.floor(t/7)<=t%7);
function shuffle(seed){
  const d=[...deck];
  for(let i=d.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[d[i],d[j]]=[d[j],d[i]];}
  return d;
}
function fixture(d=deck){
  const sessions=new Map(players.map((uid,i)=>['p-'+i,{...scope,project,uid,sessionId:'s-'+i,active:true}]));
  const audit=[],ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const domain=createGapleDomain({...scope,project,players,deck:d},ports);
  const snap=(i=0)=>domain.reconnect({...scope,sessionProof:'p-'+i,afterSeq:0});
  const task=(i=0,difficulty='hard',extra={})=>({...scope,sessionProof:'p-'+i,aiUid:players[i],expectedSeq:snap(i).seq,eventId:'e-'+(snap(i).seq+1),difficulty,...extra});
  return {domain,snap,task,audit,ports,sessions};
}
const levels=['easy','normal','hard'];
test('three difficulties select legal deterministic moves and do not mutate observation',()=>{
  const {snap}=fixture(),s=observe(snap()),before=structuredClone(s);
  for(const level of levels){
    const a=chooseGapleAction(s,level);
    assert.ok(s.legalTiles.some(t=>JSON.stringify(t)===JSON.stringify(a.action)));
    assert.deepEqual(a,chooseGapleAction(s,level));assert.ok(a.candidatesEvaluated<=14);
  }
  assert.deepEqual(s,before);
  assert.equal(chooseGapleAction(s,'easy').action.tile,0);
  assert.equal(chooseGapleAction(s,'normal').action.tile,6);
});
test('Hard balances own endpoint support with unseen pool rather than only highest pip',()=>{
  const d=[0,1,2,3,4,5,48,...deck.filter(t=>![0,1,2,3,4,5,48].includes(t))];
  const s=observe(fixture(d).snap());
  assert.equal(chooseGapleAction(s,'normal').action.tile,48);
  assert.notEqual(chooseGapleAction(s,'hard').action.tile,48);
});
test('different hidden opponents with identical visible observations produce same choices',()=>{
  const d=[...deck];[d[7],d[14]]=[d[14],d[7]];
  const a=observe(fixture().snap()),b=observe(fixture(d).snap());
  assert.deepEqual(a,b);
  for(const level of levels)assert.deepEqual(chooseGapleAction(a,level),chooseGapleAction(b,level));
});
test('reject forbidden fields, invalid chain, mismatched counts and legal actions',()=>{
  const s=observe(fixture().snap());
  for(const bad of [{...s,hands:[[]]},{...s,stock:[]},{...s,players:['u0','u1']},{...s,players:['u0','u1','u2']},
    {...s,ownHand:[0,0,2,3,4,5,6]},{...s,chain:[[0,8]]},{...s,handCounts:[7,7,7,6]},{...s,legalTiles:[]},
    {...s,turnUid:'u1'},{...s,passes:4},{...s,seq:113}])
    assert.throws(()=>chooseGapleAction(bad,'hard'),{code:'GAPLE_AI_STATE'});
  assert.throws(()=>chooseGapleAction(s,'veryhard'),{code:'GAPLE_AI_DIFFICULTY'});
});
test('chooser no RNG; pass only when no legal tile',()=>{
  const rng=Math.random;try{
    Math.random=()=>{throw Error('RNG unexpectedly used');};
    const {domain,snap,task}=fixture();
    chooseGapleAction(observe(snap()),'hard');
    domain.move({...scope,sessionProof:'p-0',seq:1,eventId:'e-1',action:{type:'tile',tile:6,end:'R'}});
    domain.move({...scope,sessionProof:'p-1',seq:2,eventId:'e-2',action:{type:'tile',tile:13,end:'R'}});
    const s=observe(snap(2));assert.deepEqual(s.legalTiles,[]);
    for(const level of levels)assert.deepEqual(chooseGapleAction(s,level),{action:{type:'pass'},candidatesEvaluated:0});
    assert.equal(playGapleAiTurn(domain,task(2)).action.type,'pass');
  }finally{Math.random=rng;}
});
test('harness session UID, turn, stale and extra input enforcement',()=>{
  const {domain,snap,task,sessions}=fixture();
  assert.throws(()=>playGapleAiTurn(domain,task(1)),{code:'TURN_DENIED'});
  assert.throws(()=>playGapleAiTurn(domain,task(0,'easy',{sessionProof:'p-1'})),{code:'TURN_DENIED'});
  assert.throws(()=>playGapleAiTurn(domain,{...task(),hand:[48]}),{code:'GAPLE_AI_REQUEST'});
  assert.throws(()=>playGapleAiTurn(domain,task(0,'easy',{roomId:'other'})),{code:'SCOPE_DENIED'});
  const first=task(0,'normal');playGapleAiTurn(domain,first);
  assert.throws(()=>playGapleAiTurn(domain,first),{code:'GAPLE_AI_STALE'});
  const second=task(1);sessions.delete('p-1');assert.throws(()=>playGapleAiTurn(domain,second),{code:'SESSION_DENIED'});
  assert.equal(snap().seq,1);
});
test('audit failure leaves state unchanged and retry uses same legal choice',()=>{
  const {domain,snap,task,ports}=fixture(),req=task(),before=snap(),expected=chooseGapleAction(observe(before),'hard').action;
  ports.auditHook=()=>false;assert.throws(()=>playGapleAiTurn(domain,req),{code:'AUDIT_FAILED'});assert.deepEqual(snap(),before);
  ports.auditHook=()=>true;assert.deepEqual(playGapleAiTurn(domain,req).action,expected);
});
test('one scripted human seat and three AI with independent levels complete 24 games',()=>{
  for(let seed=1;seed<=24;seed++){
    const {domain,snap,task}=fixture(shuffle(seed));
    let done=false;
    for(let seq=0;seq<112;seq++){
      const s=snap(),i=players.indexOf(s.turnUid),visible=snap(i);
      const receipt=i===0?domain.move({...scope,sessionProof:'p-0',seq:seq+1,eventId:'e-'+(seq+1),
        action:visible.legalTiles.at(-1)||{type:'pass'}}):
        playGapleAiTurn(domain,task(i,levels[i-1]));
      assert.equal(receipt.seq,seq+1);
      if(receipt.result){
        const terminal=observe(snap());
        for(const level of levels)assert.equal(chooseGapleAction(terminal,level).action,null);
        assert.throws(()=>playGapleAiTurn(domain,task(0)),{code:'MATCH_TERMINAL'});
        done=true;break;
      }
    }
    assert.ok(done);
  }
});
