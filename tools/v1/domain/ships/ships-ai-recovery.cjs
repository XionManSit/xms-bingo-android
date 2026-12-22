'use strict';
const {createHash,randomBytes}=require('node:crypto');
const {isDeepStrictEqual,types:{isPromise}}=require('node:util');
const {identifier,record,validProof}=require('../gateway/gateway-ports.cjs');
const {createShipsDomain}=require('./ships-domain.cjs');
const {playShipsAiTurn}=require('./ships-ai.cjs');

const VERSION='ships-ai-m03-j-1', PREFIX='ai-turn-', MAX_BYTES=256000;
const SCOPE=['roomId','matchId','sessionProof'];
const SESSION=['project','roomId','matchId','uid','sessionId','active'];
const digest=data=>createHash('sha256').update(data,'utf8').digest('hex');
const fail=code=>{throw Object.assign(new Error(code),{code});};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const eventFor=seq=>PREFIX+seq;
function configOf(input){
  const c=record(input,['project','roomId','matchId','players','fleets','aiUid','difficulty'],true);
  if(!c||![c.project,c.roomId,c.matchId,c.aiUid].every(identifier)||!Array.isArray(c.players)
    ||c.players.length!==2||!Array.from(c.players).every(identifier)
    ||new Set(c.players).size!==c.players.length||!c.players.includes(c.aiUid)
    ||!['easy','normal','hard'].includes(c.difficulty))fail('SHIPS_RECOVERY_CONFIG');
  let fleets;
  try {
    fleets=structuredClone(c.fleets);
    // Use M03-H geometry validation, without invoking randomness or sessions.
    createShipsDomain({project:c.project,roomId:c.roomId,matchId:c.matchId,players:[...c.players],fleets},
      {readSession(){},auditHook(){return false;}});
  } catch { fail('SHIPS_RECOVERY_CONFIG'); }
  return {...c,players:[...c.players],fleets};
}
function policyOf(config){
  const {fleets,...policy}=config;
  // Journal does not retain raw fleet layouts. A trusted caller must supply
  // the same layouts after reopen. This hash is integrity, not encryption.
  return {...policy,fleetDigest:digest(JSON.stringify(fleets))};
}
function encode(config,events){
  const data=JSON.stringify({version:VERSION,config:policyOf(config),events});
  if(Buffer.byteLength(data)>MAX_BYTES)fail('SHIPS_RECOVERY_CAPACITY');
  return {head:digest(data),data};
}
function createMemoryShipsAiJournal(input){
  let current=encode(configOf(input),[]);
  return Object.freeze({
    read:()=>({...current}),
    compareAndSwap(expected,data){
      if(current.head!==expected||typeof data!=='string'||Buffer.byteLength(data)>MAX_BYTES)return false;
      current={head:digest(data),data};return true;
    },
  });
}
function readVerified(store){
  let r;
  try{r=record(syncValue(store.read()),['head','data'],true);}catch{fail('SHIPS_STORE_UNAVAILABLE');}
  if(!r||typeof r.data!=='string'||Buffer.byteLength(r.data)>MAX_BYTES||digest(r.data)!==r.head)
    fail('SHIPS_RECOVERY_INTEGRITY');
  return r;
}
function syncValue(value){
  if(isPromise(value)){
    Promise.prototype.then.call(value,undefined,()=>{});
    return undefined;
  }
  return value;
}

// Trusted local fixture only: config, clock, session resolver, CAS store and
// scheduler are not public player inputs. Hash binds bytes, not authority.
function openShipsAiMatch(input,ports,store){
  const config=configOf(input);
  if(typeof ports?.readHumanSession!=='function'||typeof ports?.now!=='function'
    ||typeof store?.read!=='function'||typeof store?.compareAndSwap!=='function')fail('SHIPS_RECOVERY_CONFIG');
  const {aiUid,difficulty,...domainConfig}=config;
  const scope={roomId:config.roomId,matchId:config.matchId};
  const proof=randomBytes(32).toString('hex');
  const sessionId='synthetic-ships-'+randomBytes(12).toString('hex');
  const humanResolver=ports.readHumanSession, now=ports.now;
  let current=readVerified(store),parsed;
  try{parsed=JSON.parse(current.data);}catch{fail('SHIPS_RECOVERY_INTEGRITY');}
  const j=record(parsed,['version','config','events'],true);
  if(!j||j.version!==VERSION||!isDeepStrictEqual(j.config,policyOf(config))||!Array.isArray(j.events)||j.events.length>98)
    fail('SHIPS_RECOVERY_SCOPE');
  let replaying=true, replayEvent=null, events=[], poisoned=false, busy=false,lastClock=-1;
  const domain=createShipsDomain(domainConfig,{
    readSession(p){
      if(replaying){
        if(p!==proof||!replayEvent)return undefined;
        return {...scope,project:config.project,uid:replayEvent.uid,sessionId,active:true};
      }
      if(p===proof)return {...scope,project:config.project,uid:aiUid,sessionId,active:true};
      const s=record(syncValue(humanResolver(p)),SESSION);
      return s&&s.uid!==aiUid?s:undefined;
    },
    auditHook(event){
      if(replaying){
        if(!isDeepStrictEqual(event,replayEvent))return false;
        events.push(event);return true;
      }
      try{
        const next=encode(config,[...events,event]);
        if(syncValue(store.compareAndSwap(current.head,next.data))!==true){poisoned=true;return false;}
        const saved=readVerified(store);
        if(saved.head!==next.head||saved.data!==next.data){poisoned=true;return false;}
        current=next;events.push(event);return true;
      }catch{poisoned=true;return false;}
    },
  });
  try{
    for(let i=0;i<j.events.length;i++){
      const e=record(j.events[i],['roomId','matchId','uid','eventId','seq','action','receipt'],true);
      if(!e||e.roomId!==scope.roomId||e.matchId!==scope.matchId||e.seq!==i+1||!config.players.includes(e.uid)
        ||!identifier(e.eventId)||(e.uid===aiUid?e.eventId!==eventFor(e.seq):e.eventId.startsWith(PREFIX)))fail('SHIPS_RECOVERY_REPLAY');
      replayEvent=e;
      domain.move({...scope,sessionProof:proof,eventId:e.eventId,seq:e.seq,action:e.action});
      if(events.length!==i+1)fail('SHIPS_RECOVERY_REPLAY');
    }
    if(encode(config,events).data!==current.data)fail('SHIPS_RECOVERY_REPLAY');
  }catch{fail('SHIPS_RECOVERY_REPLAY');}
  finally{replaying=false;replayEvent=null;}

  function checkHead(){
    const latest=readVerified(store);
    if(latest.head!==current.head||latest.data!==current.data){poisoned=true;fail('SHIPS_RECOVERY_STALE');}
  }
  function exclusive(fn){
    if(busy)fail('SHIPS_AI_BUSY');
    if(poisoned)fail('SHIPS_RECOVERY_RESTART');
    busy=true;
    try{checkHead();const out=fn();checkHead();return out;}finally{busy=false;}
  }
  function clock(){
    let value;
    try{value=syncValue(now());}catch{fail('SHIPS_CLOCK_UNAVAILABLE');}
    if(!integer(value)||value<lastClock)fail('SHIPS_CLOCK_UNAVAILABLE');
    lastClock=value;return value;
  }
  function human(input,keys){
    const r=record(input,keys,true);
    if(!r||!validProof(r.sessionProof)||r.sessionProof===proof)fail('SHIPS_HUMAN_REQUEST');
    return r;
  }
  const players=Object.freeze({
    move(input){return exclusive(()=>{
      const r=human(input,[...SCOPE,'eventId','seq','action']);
      if(!identifier(r.eventId)||r.eventId.startsWith(PREFIX))fail('SHIPS_EVENT_RESERVED');
      return domain.move(r);
    });},
    reconnect(input){return exclusive(()=>domain.reconnect(human(input,[...SCOPE,'afterSeq'])));},
  });
  function runAiTurn(input){
    return exclusive(()=>{
      const r=record(input,['expectedSeq','deadlineMs'],true);
      if(!r||!integer(r.expectedSeq)||r.expectedSeq>98||!integer(r.deadlineMs))fail('SHIPS_SCHEDULER_REQUEST');
      const eventId=eventFor(r.expectedSeq+1);
      const state=domain.reconnect({...scope,sessionProof:proof,afterSeq:0});
      if(state.seq>r.expectedSeq){
        const prior=state.receipts.find(x=>x.seq===r.expectedSeq+1&&x.eventId===eventId);
        if(prior)return prior;
        fail('SHIPS_AI_STALE');
      }
      if(state.seq!==r.expectedSeq)fail('SHIPS_AI_STALE');
      if(state.result)fail('MATCH_TERMINAL');
      if(state.turnUid!==aiUid)fail('TURN_DENIED');
      if(clock()>=r.deadlineMs)fail('SHIPS_AI_TIMEOUT');
      const guarded={reconnect:domain.reconnect,move(move){
        if(clock()>=r.deadlineMs)fail('SHIPS_AI_TIMEOUT');
        return domain.move(move);
      }};
      return playShipsAiTurn(guarded,{...scope,sessionProof:proof,aiUid,difficulty,expectedSeq:r.expectedSeq,eventId});
    });
  }
  return Object.freeze({players,runAiTurn});
}
module.exports={createMemoryShipsAiJournal,openShipsAiMatch};
