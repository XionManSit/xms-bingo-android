'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createBoxesDomain}=require('./boxes-domain.cjs');
const {chooseBoxesAction,playBoxesAiTurn}=require('./boxes-ai.cjs');
const scope={roomId:'room-ai-boxes',matchId:'match-ai-boxes'};
const project='project-test';
function fixture(n=2){
  const players=Array.from({length:n},(_,i)=>'uid-'+i),audit=[];
  const sessions=new Map(players.map((uid,i)=>['proof-'+i,{...scope,project,uid,sessionId:'session-'+i,active:true}]));
  const ports={readSession:p=>sessions.get(p),auditHook:e=>{audit.push(e);return true;}};
  const domain=createBoxesDomain({...scope,project,players},ports);
  const snap=(p='proof-0')=>domain.reconnect({...scope,sessionProof:p,afterSeq:0});
  const play=edge=>{const s=snap();return domain.move({...scope,sessionProof:'proof-'+players.indexOf(s.turnUid),eventId:'human-'+(s.seq+1),seq:s.seq+1,action:{type:'edge',edge}});};
  const task=(extra={})=>({...scope,sessionProof:'proof-0',aiUid:'uid-0',expectedSeq:snap().seq,eventId:'ai-'+(snap().seq+1),difficulty:'easy',...extra});
  return {domain,snap,play,task,sessions,ports,audit};
}
test('three difficulties return legal deterministic bounded choices and preserve snapshot',()=>{
  const {snap}=fixture(),state=snap(),before=structuredClone(state);
  for(const [level,depth,budget] of [['easy',1,64],['normal',2,700],['hard',5,3500]]){
    const a=chooseBoxesAction(state,level);
    assert.equal(state.edges[a.action.edge],-1);
    assert.ok(a.nodes<=budget);assert.ok(a.completedDepth>=1&&a.completedDepth<=depth);
    assert.deepEqual(chooseBoxesAction(state,level),a);
  }
  assert.ok(chooseBoxesAction(state,'hard').completedDepth>chooseBoxesAction(state,'normal').completedDepth);
  assert.deepEqual(state,before);
});
test('normal and hard avoid offering a free box that easy exposes',()=>{
  const {play,snap}=fixture();play(3);play(12);
  const s=snap(),easy=chooseBoxesAction(s,'easy');
  assert.equal(easy.action.edge,0);
  for(const level of ['normal','hard']){
    const a=chooseBoxesAction(s,level);
    assert.ok(![0,13].includes(a.action.edge));
    assert.equal(s.edges[a.action.edge],-1);
  }
});
test('all difficulties can capture two boxes and preserve extra turn through domain',()=>{
  for(const level of ['easy','normal','hard']){
    const {play,snap,domain,task}=fixture();
    for(const edge of [0,3,12,1,4,14])play(edge);
    assert.equal(chooseBoxesAction(snap(),level).action.edge,13);
    const r=playBoxesAiTurn(domain,task({difficulty:level}));
    assert.deepEqual(r.claimed,[0,1]);assert.deepEqual(r.scores,[2,0]);assert.equal(snap().turnUid,'uid-0');
  }
});
test('multiplayer policies work for three and four seats within budget',()=>{
  for(const n of [3,4]){
    const {snap,domain,task}=fixture(n);
    const a=chooseBoxesAction(snap(),'hard');
    assert.ok(a.nodes<=3500);assert.equal(snap().edges[a.action.edge],-1);
    assert.equal(playBoxesAiTurn(domain,task({difficulty:'hard'})).seq,1);
    assert.equal(snap().turnUid,'uid-1');
  }
});
test('terminal win and tie have no legal AI proposal or new committed turn',()=>{
  for(const n of [2,3]){
    const {play,snap,domain,task}=fixture(n);
    for(let edge=0;edge<24;edge++)play(edge);
    assert.equal(chooseBoxesAction(snap(),'hard').action,null);
    assert.throws(()=>playBoxesAiTurn(domain,task()),{code:'MATCH_TERMINAL'});
    assert.equal(snap().seq,24);
  }
});
test('shape, score, seq, ownership, closure and difficulty fail closed',()=>{
  const {snap}=fixture(),s=snap();
  for(const bad of [{...s,seq:2},{...s,scores:[9,0]},{...s,edges:[0]},{...s,boxes:Array(9).fill(0)},
    {...s,turnUid:'other'},{...s,players:['uid-0','uid-0']},{...s,result:{kind:'win'}},{...s,extra:1}]){
    assert.throws(()=>chooseBoxesAction(bad,'easy'),{code:'BOXES_AI_STATE'});
  }
  assert.throws(()=>chooseBoxesAction(s,'expert'),{code:'BOXES_AI_DIFFICULTY'});
});
test('AI requires current sequence and turn; duplicate scheduler call cannot move again',()=>{
  const {snap,domain,task,audit}=fixture();
  const original=task(),r=playBoxesAiTurn(domain,original);
  assert.equal(r.seq,1);
  assert.throws(()=>playBoxesAiTurn(domain,original),{code:'BOXES_AI_STALE'});
  assert.throws(()=>playBoxesAiTurn(domain,task()),{code:'TURN_DENIED'});
  assert.equal(audit.length,1);assert.equal(snap().seq,1);
});
test('wrong proof cannot act for AI; no forged scope or result can commit',()=>{
  const {domain,task,snap,audit,sessions}=fixture();
  assert.throws(()=>playBoxesAiTurn(domain,task({sessionProof:'proof-1'})),{code:'TURN_DENIED'});
  assert.throws(()=>playBoxesAiTurn(domain,task({roomId:'other'})),{code:'SCOPE_DENIED'});
  assert.throws(()=>playBoxesAiTurn(domain,{...task(),winnerUid:'uid-0'}),{code:'BOXES_AI_REQUEST'});
  const initial=task();sessions.delete('proof-0');
  assert.throws(()=>playBoxesAiTurn(domain,initial),{code:'SESSION_DENIED'});
  assert.equal(snap('proof-1').seq,0);assert.equal(audit.length,0);
});
test('audit rejection preserves board and legal retry can proceed',()=>{
  const {domain,task,snap,ports,audit}=fixture(),before=snap(),input=task(),hook=ports.auditHook;
  ports.auditHook=()=>false;
  assert.throws(()=>playBoxesAiTurn(domain,input),{code:'AUDIT_FAILED'});
  assert.deepEqual(snap(),before);
  ports.auditHook=hook;
  assert.equal(playBoxesAiTurn(domain,input).seq,1);assert.equal(audit.length,1);
});
test('hard never selects already occupied edge across a complete synthetic two-player game',()=>{
  const {domain,snap,task}=fixture();
  for(let seq=0;seq<24;seq++){
    const s=snap(),actor=s.players.indexOf(s.turnUid);
    const r=playBoxesAiTurn(domain,task({aiUid:s.turnUid,sessionProof:'proof-'+actor,difficulty:'hard'}));
    assert.equal(r.seq,seq+1);assert.equal(snap().edges.filter(x=>x>=0).length,seq+1);
  }
  const s=snap();assert.equal(s.scores.reduce((a,b)=>a+b),9);assert.ok(s.result);
});
test('hard completes exact five-edge endgame and agrees with exhaustive minimax',()=>{
  const engine=require('../../../../functions/board-core155.js');
  const {play,snap}=fixture();
  for(let i=0;i<19;i++)play(i);
  const s=snap(),root=s.players.indexOf(s.turnUid);
  const state={...engine.init('kotak',s.players),step:s.seq,turn:root,edges:[...s.edges],boxes:[...s.boxes]};
  const edges=b=>b.edges.map((x,i)=>x===-1?i:-1).filter(i=>i>=0);
  function solve(b){
    if(b.winner!==undefined)return b.boxes.filter(x=>x===root).length-b.boxes.filter(x=>x===1-root).length;
    const values=edges(b).map(i=>solve(engine.move('kotak',b,b.turn,2,{type:'edge',i})));
    return b.turn===root?Math.max(...values):Math.min(...values);
  }
  const result=chooseBoxesAction(s,'hard');
  assert.equal(result.completedDepth,5);
  assert.equal(solve(engine.move('kotak',state,root,2,{type:'edge',i:result.action.edge})),solve(state));
});
