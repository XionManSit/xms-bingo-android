'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createMemoryBoxesAiJournal,openBoxesAiMatch}=require('./boxes-ai-recovery.cjs');
const scope={roomId:'room-recover',matchId:'match-recover'};
const config={...scope,project:'project-fixture',players:['ai-uid','human-uid'],aiUid:'ai-uid',difficulty:'easy'};
function fixture({config:c=config,store=createMemoryBoxesAiJournal(c),now,resolver}={}){
  const sessions=new Map([['human','human-uid'],['fake-ai','ai-uid'],['outsider','other'],['human2','human-2']]);
  const clock={value:10};
  const ports={now:now??(()=>clock.value),readHumanSession:resolver??(p=>sessions.has(p)?
    {...scope,project:config.project,uid:sessions.get(p),sessionId:'session-'+p,active:true}:undefined)};
  const open=(s=store,co=c)=>openBoxesAiMatch(co,ports,s);
  return {store,open,domain:open(),clock,sessions,ports};
}
const task=(expectedSeq=0,deadlineMs=100)=>({expectedSeq,deadlineMs});
const peek=(d,sessionProof='human',afterSeq=0)=>d.players.reconnect({...scope,sessionProof,afterSeq});
const move=(edge=1,seq=2,sessionProof='human',eventId='human-'+seq)=>({...scope,sessionProof,eventId,seq,action:{type:'edge',edge}});
const signed=data=>({head:createHash('sha256').update(data).digest('hex'),data});
function modify(store,fn,rehash=true){
  const old=store.read(),j=JSON.parse(old.data);fn(j);const data=JSON.stringify(j);
  return {read:()=>rehash?signed(data):{...old,data},compareAndSwap:()=>false};
}
test('private AI capability and human scope cannot be spoofed',()=>{
  const {domain,store}=fixture();
  assert.throws(()=>peek(domain,'fake-ai'),{code:'SESSION_DENIED'});
  assert.throws(()=>domain.players.move(move(0,1,'fake-ai')),{code:'SESSION_DENIED'});
  assert.throws(()=>domain.players.move(move(0,1,'human','ai-turn-1')),{code:'BOXES_EVENT_RESERVED'});
  assert.throws(()=>domain.players.move({...move(),aiUid:'ai-uid'}),{code:'BOXES_HUMAN_REQUEST'});
  assert.throws(()=>domain.runAiTurn({...task(),difficulty:'hard'}),{code:'BOXES_SCHEDULER_REQUEST'});
  assert.equal(peek(domain).seq,0);
  domain.runAiTurn(task());
  assert.doesNotMatch(store.read().data,/sessionProof|sessionId|synthetic-boxes-|session-human/);
});
test('restart restores exact board, score, turn, receipts and deterministic AI policy',()=>{
  const {domain,open,store}=fixture();
  const ai=domain.runAiTurn(task());
  domain.players.move(move());
  const saved=store.read(),before=peek(domain),restored=open();
  assert.deepEqual(peek(restored),before);
  assert.deepEqual(peek(restored,'human',1).receipts,[before.receipts[1]]);
  assert.deepEqual(restored.runAiTurn(task(0,0)),ai);
  assert.deepEqual(store.read(),saved);
  assert.equal(restored.runAiTurn(task(2)).seq,3);
});
test('fresh transport of persisted bytes recovers without original instance',()=>{
  const {domain,open,store}=fixture();
  domain.runAiTurn(task());
  const saved=JSON.parse(JSON.stringify(store.read()));
  assert.deepEqual(peek(open({read:()=>saved,compareAndSwap:()=>false})),peek(domain));
});
test('policy, scope, version and seat changes cannot reopen same journal',()=>{
  const {open,store}=fixture();
  for(const patch of [{difficulty:'hard'},{aiUid:'human-uid'},{project:'other'},{roomId:'other'},{matchId:'other'},{players:['human-uid','ai-uid']}]){
    assert.throws(()=>open(store,{...config,...patch}),{code:'BOXES_RECOVERY_SCOPE'});
  }
  assert.throws(()=>open(modify(store,j=>{j.version='old';})),{code:'BOXES_RECOVERY_SCOPE'});
});
test('bad hash and rehashed illegal event or forged receipt fail replay',()=>{
  const {domain,open,store}=fixture();domain.runAiTurn(task());domain.players.move(move());
  assert.throws(()=>open(modify(store,j=>{j.events[0].seq=9;},false)),{code:'BOXES_RECOVERY_INTEGRITY'});
  for(const corrupt of [
    j=>{j.events[0].action.edge=99;},
    j=>{j.events[0].eventId='human';},
    j=>{j.events[1].eventId='ai-turn-2';},
    j=>{j.events[0].receipt.scores=[9,0];},
    j=>{j.events.reverse();},
    j=>{j.events[1].action.edge=j.events[0].action.edge;},
    j=>{j.events[0].uid='human-uid';},
    j=>{j.events[0].sessionProof='fake';},
  ])assert.throws(()=>open(modify(store,corrupt)),{code:'BOXES_RECOVERY_REPLAY'});
});
test('expired or mid-search deadline never submits a move',()=>{
  let n=0;
  const {domain,open,store}=fixture({now:()=>++n===1?10:100});
  const prior=store.read();
  assert.throws(()=>domain.runAiTurn(task()),{code:'BOXES_AI_TIMEOUT'});
  assert.deepEqual(store.read(),prior);assert.equal(peek(domain).seq,0);
  assert.equal(open().runAiTurn(task(0,200)).seq,1);
});
test('clock rollback fails closed and leaves journal unchanged',()=>{
  let n=0;
  const {domain,store}=fixture({now:()=>++n===1?50:49});
  const prior=store.read();
  assert.throws(()=>domain.runAiTurn(task()),{code:'BOXES_CLOCK_UNAVAILABLE'});
  assert.deepEqual(store.read(),prior);
});
test('lost ACK after CAS persists exactly once and can recover with expired deadline',()=>{
  const raw=createMemoryBoxesAiJournal(config);
  const store={read:raw.read,compareAndSwap(head,data){
    assert.equal(raw.compareAndSwap(head,data),true);throw Error('lost ack');
  }};
  const {domain,open}=fixture({store});
  assert.throws(()=>domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
  assert.throws(()=>peek(domain),{code:'BOXES_RECOVERY_RESTART'});
  const saved=raw.read(),restored=open();
  assert.equal(restored.runAiTurn(task(0,0)).seq,1);
  assert.deepEqual(raw.read(),saved);assert.equal(peek(restored).receipts.length,1);
});
test('CAS rejection and false success do not expose unverified state',()=>{
  const raw=createMemoryBoxesAiJournal(config);
  for(const response of [false,true]){
    const {domain}=fixture({store:{read:raw.read,compareAndSwap:()=>response}});
    assert.throws(()=>domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
    assert.throws(()=>peek(domain),{code:'BOXES_RECOVERY_RESTART'});
  }
  assert.equal(peek(fixture({store:raw}).domain).seq,0);
});
test('stale second instance cannot submit; reopening reuses receipt',()=>{
  const {domain,open}=fixture(),old=open();
  const r=domain.runAiTurn(task());
  assert.throws(()=>old.runAiTurn(task()),{code:'BOXES_RECOVERY_STALE'});
  assert.deepEqual(open().runAiTurn(task()),r);
});
test('competing CAS interleaving allows only one accepted AI move',()=>{
  const raw=createMemoryBoxesAiJournal(config);
  const winner=fixture({store:raw}).domain;
  const {domain,open}=fixture({store:{read:raw.read,compareAndSwap(head,data){
    winner.runAiTurn(task());return raw.compareAndSwap(head,data);
  }}});
  assert.throws(()=>domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
  assert.equal(peek(open()).receipts.length,1);
});
test('human can renew/revoke sessions and cannot reuse old AI sequence',()=>{
  const {domain,open,sessions}=fixture();
  domain.runAiTurn(task());const receipt=domain.players.move(move());
  sessions.delete('human');
  const restored=open();
  assert.throws(()=>peek(restored),{code:'SESSION_DENIED'});
  sessions.set('renewed','human-uid');
  assert.deepEqual(restored.players.move(move(1,2,'renewed')),receipt);
  assert.throws(()=>restored.runAiTurn(task(1)),{code:'BOXES_AI_STALE'});
});
test('synthetic full match survives reopen and replays terminal receipt',()=>{
  const {domain,open}=fixture();let last;
  for(let i=0;i<24;i++){
    const s=peek(domain);
    if(s.turnUid==='ai-uid')last=domain.runAiTurn(task(s.seq));
    else last=domain.players.move(move(s.edges.findIndex(x=>x===-1),s.seq+1));
  }
  const before=peek(domain),restored=open();assert.deepEqual(peek(restored),before);
  assert.ok(last.result);assert.equal(before.scores.reduce((a,b)=>a+b),9);
  assert.throws(()=>restored.runAiTurn(task(24)),{code:'MATCH_TERMINAL'});
});
test('three players retain authorization and AI can be non-first seat',()=>{
  const c={...config,players:['human-uid','ai-uid','human-2']};
  const {domain,open}=fixture({config:c});
  assert.throws(()=>domain.runAiTurn(task()),{code:'TURN_DENIED'});
  domain.players.move(move(0,1));
  domain.runAiTurn(task(1));
  const restored=open();assert.equal(peek(restored,'human2').turnUid,'human-2');
  assert.equal(restored.players.move(move(2,3,'human2')).seq,3);
});
test('oversized checkpoint, unreadable store and malformed JSON fail closed',()=>{
  const {open}=fixture();
  for(const data of ['{','x'.repeat(128001)]){
    assert.throws(()=>open({read:()=>signed(data),compareAndSwap:()=>false}),{code:'BOXES_RECOVERY_INTEGRITY'});
  }
  assert.throws(()=>open({read(){throw Error('offline');},compareAndSwap:()=>false}),{code:'BOXES_STORE_UNAVAILABLE'});
});
test('async session/clock/CAS rejection is handled without unhandled promise',async()=>{
  const a=fixture({resolver:()=>Promise.reject(Error('bad'))});
  assert.throws(()=>peek(a.domain),{code:'SESSION_DENIED'});
  const b=fixture({now:()=>Promise.reject(Error('clock'))});
  assert.throws(()=>b.domain.runAiTurn(task()),{code:'BOXES_CLOCK_UNAVAILABLE'});
  const raw=createMemoryBoxesAiJournal(config);
  const c=fixture({store:{read:raw.read,compareAndSwap:()=>Promise.reject(Error('CAS'))}});
  assert.throws(()=>c.domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(peek(fixture({store:raw}).domain).seq,0);
});
test('reentrant scheduler attempt does not duplicate moves',()=>{
  let d,calls=0;
  const f=fixture({now:()=>{calls++;assert.throws(()=>d.runAiTurn(task()),{code:'BOXES_AI_BUSY'});return 10;}});
  d=f.domain;assert.equal(d.runAiTurn(task()).seq,1);
  assert.equal(calls,2);assert.equal(peek(d).receipts.length,1);
});
