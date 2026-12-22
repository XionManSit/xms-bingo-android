'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createMemoryShipsAiJournal,openShipsAiMatch}=require('./ships-ai-recovery.cjs');
const scope={roomId:'room-ship-recovery',matchId:'match-ship-recovery'};
const A=[[0,1,2],[7,8,9],[14,15],[21,22]],B=[[28,29,30],[35,36,37],[42,43],[45,46]],ALT=[[28,29,30],[31,32,33],[38,39],[47,48]];
const config={...scope,project:'project-test',players:['ai-uid','human-uid'],fleets:[A,B],aiUid:'ai-uid',difficulty:'easy'};
function fixture({config:c=config,store=createMemoryShipsAiJournal(c),now,resolver}={}){
  const clock={value:10},sessions=new Map([['human','human-uid'],['fake-ai','ai-uid'],['outsider','other']]);
  const ports={now:now??(()=>clock.value),readHumanSession:resolver??(p=>sessions.has(p)?
    {...scope,project:config.project,uid:sessions.get(p),sessionId:'session-'+p,active:true}:undefined)};
  const open=(st=store,co=c)=>openShipsAiMatch(co,ports,st);
  return {store,open,domain:open(),clock,sessions,ports};
}
const task=(expectedSeq=0,deadlineMs=100)=>({expectedSeq,deadlineMs});
const peek=(d,sessionProof='human',afterSeq=0)=>d.players.reconnect({...scope,sessionProof,afterSeq});
const shot=(cell=1,seq=2,sessionProof='human',eventId='human-'+seq)=>({...scope,sessionProof,eventId,seq,action:{type:'shot',cell}});
const signed=data=>({head:createHash('sha256').update(data).digest('hex'),data});
function modify(store,fn,rehash=true){
  const old=store.read(),j=JSON.parse(old.data);fn(j);const data=JSON.stringify(j);
  return {read:()=>rehash?signed(data):{...old,data},compareAndSwap:()=>false};
}
test('human cannot use AI identity or reserved event namespace',()=>{
  const {domain}=fixture();
  assert.throws(()=>peek(domain,'fake-ai'),{code:'SESSION_DENIED'});
  assert.throws(()=>domain.players.move(shot(0,1,'fake-ai')),{code:'SESSION_DENIED'});
  assert.throws(()=>domain.players.move(shot(0,1,'human','ai-turn-1')),{code:'SHIPS_EVENT_RESERVED'});
  assert.throws(()=>domain.runAiTurn({...task(),difficulty:'hard'}),{code:'SHIPS_SCHEDULER_REQUEST'});
  assert.equal(peek(domain).seq,0);
});
test('private journal binds fleet digest without storing raw fleets or session proof',()=>{
  const {domain,store}=fixture();domain.runAiTurn(task());domain.players.move(shot());
  const j=JSON.parse(store.read().data);
  assert.equal(typeof j.config.fleetDigest,'string');assert.equal(j.config.fleetDigest.length,64);
  assert.equal(Object.hasOwn(j.config,'fleets'),false);
  assert.doesNotMatch(store.read().data,/sessionProof|sessionId|synthetic-ships-|ownFleet|opponentFleet|"fleets"/);
  assert.deepEqual(peek(domain).ownFleet,B);
});
test('reopen restores exact human observation and AI receipt across a new transport',()=>{
  const {domain,store,open}=fixture();const ai=domain.runAiTurn(task());
  const human=domain.players.move(shot()),prior=store.read();
  const copied=JSON.parse(JSON.stringify(prior));
  const recovered=open({read:()=>copied,compareAndSwap:()=>false});
  assert.deepEqual(peek(recovered),peek(domain));assert.deepEqual(peek(recovered,'human',1).receipts,[human]);
  assert.deepEqual(recovered.runAiTurn(task(0,0)),ai);
  assert.deepEqual(store.read(),prior);
  assert.equal(open().runAiTurn(task(2)).seq,3);
});
test('different fleets, AI policy, seats and scope cannot reopen checkpoint',()=>{
  const {open,store}=fixture();
  for(const ch of [{fleets:[A,ALT]},{difficulty:'hard'},{aiUid:'human-uid'},{players:['human-uid','ai-uid']},
    {roomId:'other'},{project:'other'},{matchId:'other'}]){
    assert.throws(()=>open(store,{...config,...ch}),{code:'SHIPS_RECOVERY_SCOPE'});
  }
  assert.throws(()=>open(modify(store,j=>{j.version='old';})),{code:'SHIPS_RECOVERY_SCOPE'});
  assert.throws(()=>open(store,{...config,fleets:[]}),{code:'SHIPS_RECOVERY_CONFIG'});
});
test('tampered checkpoint or forged hit/receipt and wrong AI event fail closed',()=>{
  const {domain,open,store}=fixture();domain.runAiTurn(task());domain.players.move(shot());
  assert.throws(()=>open(modify(store,j=>{j.events[0].seq=9;},false)),{code:'SHIPS_RECOVERY_INTEGRITY'});
  for(const corrupt of [
    j=>{j.events[0].action.cell=49;},
    j=>{j.events[0].receipt.hit=!j.events[0].receipt.hit;},
    j=>{j.events[0].eventId='human';},
    j=>{j.events[1].eventId='ai-turn-2';},
    j=>{j.events.reverse();},
    j=>{j.events[0].uid='human-uid';},
    j=>{j.events[0].receipt.ownFleet=A;},
    j=>{j.events[0].sessionProof='fake';},
  ])assert.throws(()=>open(modify(store,corrupt)),{code:'SHIPS_RECOVERY_REPLAY'});
});
test('deadline elapsed before or during planning never commits',()=>{
  const {domain,store,clock}=fixture();const prior=store.read();
  clock.value=100;assert.throws(()=>domain.runAiTurn(task()),{code:'SHIPS_AI_TIMEOUT'});
  assert.deepEqual(store.read(),prior);
  let n=0;const f=fixture({now:()=>++n===1?10:100});
  assert.throws(()=>f.domain.runAiTurn(task()),{code:'SHIPS_AI_TIMEOUT'});
  assert.equal(peek(f.domain).seq,0);
  assert.equal(f.open().runAiTurn(task(0,200)).seq,1);
});
test('clock rollback and async clock fail closed',()=>{
  let n=0;const f=fixture({now:()=>++n===1?50:49});
  assert.throws(()=>f.domain.runAiTurn(task()),{code:'SHIPS_CLOCK_UNAVAILABLE'});
  assert.equal(peek(f.domain).seq,0);
});
test('uncertain ACK after commit is recovered exactly once with expired deadline',()=>{
  const raw=createMemoryShipsAiJournal(config);
  const store={read:raw.read,compareAndSwap(head,data){assert.equal(raw.compareAndSwap(head,data),true);throw Error('lost ack');}};
  const {domain,open}=fixture({store});
  assert.throws(()=>domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
  assert.throws(()=>peek(domain),{code:'SHIPS_RECOVERY_RESTART'});
  const saved=raw.read(),recovered=open();
  assert.equal(recovered.runAiTurn(task(0,0)).seq,1);
  assert.deepEqual(raw.read(),saved);assert.equal(peek(recovered).seq,1);
});
test('CAS rejection/false ACK leaves authoritative journal unchanged',()=>{
  const raw=createMemoryShipsAiJournal(config),before=raw.read();
  for(const answer of [false,true]){
    const {domain}=fixture({store:{read:raw.read,compareAndSwap:()=>answer}});
    assert.throws(()=>domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
    assert.throws(()=>peek(domain),{code:'SHIPS_RECOVERY_RESTART'});
    assert.deepEqual(raw.read(),before);
  }
});
test('stale instance cannot act and competing CAS permits one winner',()=>{
  const raw=createMemoryShipsAiJournal(config);
  const {domain:winner,open}=fixture({store:raw}),old=open();
  const loser=fixture({store:{read:raw.read,compareAndSwap(head,data){
    winner.runAiTurn(task());return raw.compareAndSwap(head,data);
  }}}).domain;
  assert.throws(()=>loser.runAiTurn(task()),{code:'AUDIT_FAILED'});
  assert.throws(()=>old.runAiTurn(task()),{code:'SHIPS_RECOVERY_STALE'});
  assert.equal(open().runAiTurn(task()).seq,1);assert.equal(peek(open()).seq,1);
});
test('renewed human session retains own receipt but expired proof rejected',()=>{
  const {domain,open,sessions}=fixture();domain.runAiTurn(task());
  const r=domain.players.move(shot());
  sessions.delete('human');const recovered=open();
  assert.throws(()=>peek(recovered),{code:'SESSION_DENIED'});
  sessions.set('renewed','human-uid');
  assert.deepEqual(recovered.players.move(shot(1,2,'renewed')),r);
  assert.throws(()=>recovered.runAiTurn(task(1)),{code:'SHIPS_AI_STALE'});
});
test('complete synthetic match can reopen without revealing opponent fleet',()=>{
  const {domain,open}=fixture();let result;
  for(let i=0;i<98;i++){
    const s=peek(domain);let r;
    if(s.turnUid==='ai-uid')r=domain.runAiTurn(task(s.seq));
    else r=domain.players.move(shot(Array.from({length:49},(_,x)=>x).find(x=>!s.outgoing.some(t=>t.cell===x)),s.seq+1));
    if(r.result){result=r.result;break;}
  }
  assert.ok(result);const before=peek(domain),restored=open();
  assert.deepEqual(peek(restored),before);assert.deepEqual(before.ownFleet,B);
  assert.equal(before.turnUid,null);
  assert.throws(()=>restored.runAiTurn(task(before.seq)),{code:'MATCH_TERMINAL'});
});
test('AI as second seat waits for human turn and reopens',()=>{
  const c={...config,players:['human-uid','ai-uid']};
  const {domain,open}=fixture({config:c});
  assert.throws(()=>domain.runAiTurn(task()),{code:'TURN_DENIED'});
  domain.players.move(shot(28,1));const r=domain.runAiTurn(task(1));
  assert.deepEqual(open().runAiTurn(task(1,0)),r);
  assert.equal(peek(open()).turnUid,'human-uid');
});
test('oversized, malformed and unavailable checkpoint are rejected',()=>{
  const {open}=fixture();
  for(const data of ['{','x'.repeat(256001)])assert.throws(()=>open({read:()=>signed(data),compareAndSwap:()=>false}),{code:'SHIPS_RECOVERY_INTEGRITY'});
  assert.throws(()=>open({read(){throw Error('unavailable');},compareAndSwap:()=>false}),{code:'SHIPS_STORE_UNAVAILABLE'});
});
test('async resolver, clock and CAS rejection do not leak unhandled rejection',async()=>{
  const a=fixture({resolver:()=>Promise.reject(Error('bad'))});
  assert.throws(()=>peek(a.domain),{code:'SESSION_DENIED'});
  const b=fixture({now:()=>Promise.reject(Error('clock'))});
  assert.throws(()=>b.domain.runAiTurn(task()),{code:'SHIPS_CLOCK_UNAVAILABLE'});
  const raw=createMemoryShipsAiJournal(config);
  const c=fixture({store:{read:raw.read,compareAndSwap:()=>Promise.reject(Error('CAS'))}});
  assert.throws(()=>c.domain.runAiTurn(task()),{code:'AUDIT_FAILED'});
  await new Promise(resolve=>setImmediate(resolve));assert.equal(peek(fixture({store:raw}).domain).seq,0);
});
test('reentrant scheduler attempt from clock cannot duplicate commit',()=>{
  let controller,calls=0;
  const f=fixture({now:()=>{calls++;assert.throws(()=>controller.runAiTurn(task()),{code:'SHIPS_AI_BUSY'});return 10;}});
  controller=f.domain;assert.equal(controller.runAiTurn(task()).seq,1);
  assert.equal(calls,2);assert.equal(peek(controller).seq,1);
});
test('equivalent public observations after reopen do not expose different AI armadas',()=>{
  const x=fixture(),y=fixture({config:{...config,fleets:[ALT,B]}});
  for(const f of [x,y]){f.domain.runAiTurn(task());f.domain.players.move(shot(4));}
  assert.notEqual(x.store.read().head,y.store.read().head);
  assert.deepEqual(peek(x.open()),peek(y.open()));
});
