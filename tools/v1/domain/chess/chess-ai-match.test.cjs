'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createChessAiMatch } = require('./chess-ai-match.cjs');
const { createMemoryChessJournal, recoverChessDomain } = require('./chess-recovery.cjs');

const scope = { roomId:'room-ai', matchId:'match-ai' };
const config = { ...scope, project:'project-test', players:['ai-uid','human-uid'], aiUid:'ai-uid', difficulty:'easy' };
const domainConfig = { ...scope, project:config.project, players:[...config.players] };
function fixture({ config: c = config, store, now, resolver } = {}) {
  const clock = { value:10 };
  const sessions = new Map([['human-proof','human-uid'],['forged-ai','ai-uid'],['outsider','other']]);
  const ports = { now:now ?? (() => clock.value), readHumanSession:resolver ?? (proof => sessions.has(proof)
    ? { ...scope, project:config.project, uid:sessions.get(proof), sessionId:'session-'+proof, active:true } : undefined) };
  const match = createChessAiMatch(c, ports, store);
  return { match, first:match.first, clock, sessions, ports };
}
const task = (expectedSeq=0,deadlineMs=100) => ({expectedSeq,deadlineMs});
const peek = (instance, sessionProof='human-proof') => instance.players.reconnect({ ...scope, sessionProof, afterSeq:0 });
const move = (seq=2, sessionProof='human-proof', eventId='human-event-2') => ({
  ...scope, sessionProof, eventId, seq, action:{type:'move',from:20,to:52},
});

test('public player API cannot impersonate AI or reserve AI event ids', () => {
  const { first } = fixture();
  assert.throws(() => peek(first,'forged-ai'), {code:'SESSION_DENIED'});
  assert.throws(() => first.players.move(move(1,'forged-ai','human-event')), {code:'SESSION_DENIED'});
  assert.throws(() => first.players.move(move(1,'human-proof','ai-turn-1')), {code:'AI_EVENT_RESERVED'});
  assert.throws(() => first.players.move({...move(1),aiUid:'ai-uid'}), {code:'AI_HUMAN_REQUEST'});
  assert.equal(peek(first).seq,0);
  assert.deepEqual(Object.keys(first.players).sort(),['move','reconnect']);
});
test('scheduler capability is separate, policy fixed, and normal turn authority remains', () => {
  const { first } = fixture();
  assert.throws(() => first.runAiTurn({...task(),difficulty:'hard'}),{code:'AI_SCHEDULER_REQUEST'});
  assert.throws(() => first.players.move(move(1)),{code:'TURN_DENIED'});
  const r=first.runAiTurn(task());
  assert.equal(r.eventId,'ai-turn-1');
  assert.throws(() => first.runAiTurn(task(1)),{code:'AI_TURN_DENIED'});
  assert.equal(first.players.move(move()).seq,2);
  assert.equal(first.runAiTurn(task(2)).eventId,'ai-turn-3');
  assert.equal(peek(first).seq,3);
});
test('expired deadline before search leaves state fixed; a new deadline can resume', () => {
  const { first,clock } = fixture();
  clock.value=100;
  assert.throws(() => first.runAiTurn(task()),{code:'AI_TIMEOUT'});
  assert.equal(peek(first).seq,0);
  assert.equal(first.runAiTurn(task(0,200)).seq,1);
});
test('deadline reached during planning prevents submit and restart can resume', () => {
  let count=0;
  const { first,match } = fixture({now:()=>++count===1?10:100});
  assert.throws(() => first.runAiTurn(task()),{code:'AI_TIMEOUT'});
  assert.equal(peek(first).seq,0);
  assert.equal(match.open().runAiTurn(task(0,200)).seq,1);
});
test('backward or unavailable clock cannot submit a move', () => {
  let n=0;
  const { first }=fixture({now:()=>++n===1?50:49});
  assert.throws(()=>first.runAiTurn(task()),{code:'AI_CLOCK_UNAVAILABLE'});
  assert.equal(peek(first).seq,0);
  const bad=fixture({now:()=>{throw Error('clock');}}).first;
  assert.throws(()=>bad.runAiTurn(task()),{code:'AI_CLOCK_UNAVAILABLE'});
  assert.equal(peek(bad).seq,0);
});
test('AI event receipt survives restart and a retry does not execute another move', () => {
  const { first,match,clock }=fixture();
  const r=first.runAiTurn(task());
  first.players.move(move());
  const restored=match.open();
  clock.value=1000;
  assert.deepEqual(restored.runAiTurn(task()),r);
  assert.equal(peek(restored).seq,2);
  assert.throws(()=>restored.runAiTurn(task(1)),{code:'AI_STALE_SEQUENCE'});
  assert.throws(()=>restored.runAiTurn(task(3)),{code:'AI_STALE_SEQUENCE'});
});
test('lost commit acknowledgement is recovered exactly once from trusted store', () => {
  const underlying=createMemoryChessJournal(domainConfig);
  const store={read:underlying.read,compareAndSwap(expected,data){
    assert.equal(underlying.compareAndSwap(expected,data),true);
    throw Error('lost ack');
  }};
  const { first,match }=fixture({store});
  assert.throws(()=>first.runAiTurn(task()),{code:'AUDIT_FAILED'});
  assert.throws(()=>first.runAiTurn(task()),{code:'RECOVERY_RESTART_REQUIRED'});
  const after=underlying.read();
  const restored=match.open();
  assert.equal(restored.runAiTurn(task(0,0)).eventId,'ai-turn-1');
  assert.deepEqual(underlying.read(),after);
  assert.equal(peek(restored).receipts.length,1);
});
test('CAS rejection leaves checkpoint unchanged and retry after reopen is allowed', () => {
  const underlying=createMemoryChessJournal(domainConfig);
  let reject=true;
  const store={read:underlying.read,compareAndSwap(expected,data){return reject?false:underlying.compareAndSwap(expected,data);}};
  const { first,match }=fixture({store});
  const prior=underlying.read();
  assert.throws(()=>first.runAiTurn(task()),{code:'AUDIT_FAILED'});
  assert.deepEqual(underlying.read(),prior);
  reject=false;
  assert.equal(match.open().runAiTurn(task()).seq,1);
});
test('stale second scheduler cannot submit a duplicate or inspect stale state', () => {
  const { first,match }=fixture();
  const old=match.open();
  first.runAiTurn(task());
  assert.throws(()=>old.runAiTurn(task()),{code:'RECOVERY_STALE'});
  const restored=match.open();
  assert.equal(restored.runAiTurn(task()).seq,1);
  assert.equal(peek(restored).receipts.length,1);
});
test('sessions and scope remain authorized after reopening', () => {
  const { first,match,sessions }=fixture();
  first.runAiTurn(task());
  sessions.delete('human-proof');
  const restored=match.open();
  assert.throws(()=>peek(restored),{code:'SESSION_DENIED'});
  sessions.set('human-proof','human-uid');
  assert.throws(()=>restored.players.move({...move(),roomId:'other'}),{code:'SCOPE_DENIED'});
  assert.equal(restored.players.move(move()).seq,2);
});
test('nonfresh journal without pinned AI policy cannot be imported', () => {
  const store=createMemoryChessJournal(domainConfig);
  const domain=recoverChessDomain(domainConfig,{readSession:()=>({...scope,project:config.project,uid:'ai-uid',sessionId:'old',active:true})},store);
  domain.move({...scope,sessionProof:'old',eventId:'old-event',seq:1,action:{type:'move',from:100,to:68}});
  assert.throws(()=>fixture({store}),{code:'AI_MATCH_NOT_FRESH'});
});
test('invalid AI binding and malformed scheduler calls rejected', () => {
  assert.throws(()=>fixture({config:{...config,aiUid:'other'}}),{code:'AI_MATCH_CONFIG'});
  assert.throws(()=>fixture({config:{...config,difficulty:'extreme'}}),{code:'AI_MATCH_CONFIG'});
  const { first }=fixture();
  assert.throws(()=>first.runAiTurn(task(-1)),{code:'AI_SCHEDULER_REQUEST'});
  assert.throws(()=>first.runAiTurn(task(0,NaN)),{code:'AI_SCHEDULER_REQUEST'});
  assert.equal(peek(first).seq,0);
});
test('async human resolver or clock fails closed without leaking rejection', async () => {
  const bad=fixture({resolver:()=>Promise.reject(Error('async'))}).first;
  assert.throws(()=>peek(bad),{code:'SESSION_DENIED'});
  const clock=fixture({now:()=>Promise.reject(Error('async'))}).first;
  assert.throws(()=>clock.runAiTurn(task()),{code:'AI_CLOCK_UNAVAILABLE'});
  await new Promise(resolve=>setImmediate(resolve));
});
test('AI can occupy black seat and waits until authorized human white move', () => {
  const { first }=fixture({config:{...config,players:['human-uid','ai-uid']}});
  assert.throws(()=>first.runAiTurn(task()),{code:'AI_TURN_DENIED'});
  first.players.move({...move(1,'human-proof','human-first'),action:{type:'move',from:100,to:68}});
  assert.equal(first.runAiTurn(task(1)).eventId,'ai-turn-2');
  assert.equal(peek(first).turnUid,'human-uid');
});
test('AI private proof and session identifier never enter journal or public receipts', () => {
  const store=createMemoryChessJournal(domainConfig);
  const { first }=fixture({store});
  first.runAiTurn(task());
  const saved=store.read().data;
  assert.doesNotMatch(saved,/synthetic-ai-|sessionProof|sessionId|human-proof/);
  assert.doesNotMatch(JSON.stringify(peek(first)),/synthetic-ai-|sessionProof|sessionId/);
});
test('reentrant scheduler from clock is refused without duplicate effects', () => {
  let controller, calls=0;
  const { first }=fixture({now:()=>{
    calls++;
    assert.throws(()=>controller.runAiTurn(task()),{code:'AI_MATCH_BUSY'});
    return 10;
  }});
  controller=first;
  assert.equal(first.runAiTurn(task()).seq,1);
  assert.equal(calls,2);
  assert.equal(peek(first).receipts.length,1);
});
