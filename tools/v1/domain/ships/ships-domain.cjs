'use strict';
const engine=require('../../../../functions/board-core155.js');
const {createGatewayRequest,identifier,record,validProof}=require('../gateway/gateway-ports.cjs');

const GAME='kapal',SCOPE=['roomId','matchId','sessionProof'];
const SESSION=['project','roomId','matchId','uid','sessionId','active'];
const fail=code=>{throw Object.assign(new Error(code),{code});};
const cell=n=>Number.isInteger(n)&&n>=0&&n<49;
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((x,i)=>a[i]===x);

function fleetOf(raw){
  if(!Array.isArray(raw)||raw.length!==4)fail('FLEET_INVALID');
  const ships=Array.from(raw,ship=>{
    if(!Array.isArray(ship)||![2,3].includes(ship.length)||!Array.from(ship).every(cell)
      ||new Set(ship).size!==ship.length)fail('FLEET_INVALID');
    const sorted=[...ship].sort((a,b)=>a-b);
    const horizontal=sorted.every((x,i)=>x===sorted[0]+i&&Math.floor(x/7)===Math.floor(sorted[0]/7));
    const vertical=sorted.every((x,i)=>x===sorted[0]+7*i);
    if(!horizontal&&!vertical)fail('FLEET_INVALID');
    return sorted;
  });
  if(!same(ships.map(s=>s.length).sort((a,b)=>a-b),[2,2,3,3])||new Set(ships.flat()).size!==10)
    fail('FLEET_INVALID');
  return ships;
}

// Trusted fixture configuration, never a player DTO. Ships preserve the
// existing engine's 7×7 board and fleet lengths 3,3,2,2.
function createShipsDomain(input,ports){
  const c=record(input,['project','roomId','matchId','players','fleets'],true);
  if(!c||![c.project,c.roomId,c.matchId].every(identifier)||!Array.isArray(c.players)||c.players.length!==2
    ||!Array.from(c.players).every(identifier)||c.players[0]===c.players[1]
    ||!Array.isArray(c.fleets)||c.fleets.length!==2
    ||typeof ports?.readSession!=='function'||typeof ports?.auditHook!=='function')fail('INVALID_FIXTURE');
  const seats=[...c.players],scope={roomId:c.roomId,matchId:c.matchId},fleets=Array.from(c.fleets,fleetOf);
  // Build the pinned fixture directly; do not invoke engine.init randomness.
  let state={v:1,step:0,log:'',turn:0,fleet:fleets.map(f=>f.flat()),shots:[[],[]]};
  let result=null,busy=false;
  const journal=new Map();

  function exclusive(fn){
    if(busy)fail('SHIPS_BUSY');busy=true;
    try{return fn(createGatewayRequest(ports));}finally{busy=false;}
  }
  function authenticate(gateway,r){
    if(r.roomId!==scope.roomId||r.matchId!==scope.matchId||!validProof(r.sessionProof))fail('SCOPE_DENIED');
    const s=record(gateway.call('readSession',[r.sessionProof],'SESSION_DENIED'),SESSION);
    if(!s||s.active!==true||s.project!==c.project||s.roomId!==scope.roomId||s.matchId!==scope.matchId
      ||!seats.includes(s.uid)||!identifier(s.sessionId))fail('SESSION_DENIED');
    return s;
  }

  function move(input){
    return exclusive(gateway=>{
      const r=record(input,[...SCOPE,'eventId','seq','action'],true);
      if(!r||!identifier(r.eventId)||!Number.isSafeInteger(r.seq)||r.seq<1)fail('INVALID_REQUEST');
      const session=authenticate(gateway,r);
      const action=record(r.action,['type','cell'],true);
      if(!action||action.type!=='shot'||!cell(action.cell))fail('INVALID_ACTION');
      const fingerprint=JSON.stringify([session.uid,r.seq,action.cell]);
      const prior=journal.get(r.eventId);
      if(prior){
        if(prior.fingerprint!==fingerprint)fail('EVENT_CONFLICT');
        return prior.receipt;
      }
      if(result)fail('MATCH_TERMINAL');
      if(r.seq<=state.step)fail('STALE_SEQUENCE');
      if(r.seq!==state.step+1)fail('SEQUENCE_GAP');
      const actor=seats.indexOf(session.uid),opponent=1-actor;
      if(state.turn!==actor)fail('TURN_DENIED');
      if(state.shots[actor].includes(action.cell))fail('SHOT_REPEATED');
      const shots=[...state.shots[actor],action.cell];
      const hit=state.fleet[opponent].includes(action.cell);
      const terminal=state.fleet[opponent].every(p=>shots.includes(p));
      let next;
      try{next=engine.move(GAME,state,actor,2,{type:'shot',i:action.cell});}catch{fail('ILLEGAL_MOVE');}
      // Independently verify unchanged fleets, exact shot, turn and terminal.
      if(!next||next.step!==state.step+1||!Array.isArray(next.fleet)||next.fleet.length!==2
        ||!same(next.fleet[0],state.fleet[0])||!same(next.fleet[1],state.fleet[1])
        ||!Array.isArray(next.shots)||next.shots.length!==2||!same(next.shots[actor],shots)
        ||!same(next.shots[opponent],state.shots[opponent])
        ||next.turn!==(terminal?actor:opponent)||next.winner!==(terminal?actor:undefined))fail('STATE_INTEGRITY');
      const current=authenticate(gateway,r);
      if(current.uid!==session.uid||current.sessionId!==session.sessionId)fail('SESSION_DENIED');
      const outcome=terminal?Object.freeze({...scope,kind:'win',winnerUid:session.uid}):null;
      const receipt=Object.freeze({...scope,eventId:r.eventId,seq:r.seq,cell:action.cell,hit,result:outcome});
      gateway.audit({...scope,uid:session.uid,eventId:r.eventId,seq:r.seq,action:Object.freeze(action),receipt});
      state=next;result=outcome;journal.set(r.eventId,{fingerprint,uid:session.uid,receipt});
      return receipt;
    });
  }
  function reconnect(input){
    return exclusive(gateway=>{
      const r=record(input,[...SCOPE,'afterSeq'],true);
      if(!r||!Number.isSafeInteger(r.afterSeq)||r.afterSeq<0)fail('INVALID_REQUEST');
      const session=authenticate(gateway,r),actor=seats.indexOf(session.uid),opponent=1-actor;
      if(r.afterSeq>state.step)fail('SEQUENCE_GAP');
      const outgoing=state.shots[actor].map(cell=>({cell,hit:state.fleet[opponent].includes(cell)}));
      const incoming=state.shots[opponent].map(cell=>({cell,hit:state.fleet[actor].includes(cell)}));
      return {...scope,seq:state.step,turnUid:result?null:seats[state.turn],yourUid:session.uid,
        ownFleet:fleets[actor].map(ship=>[...ship]),outgoing,incoming,result,
        receipts:[...journal.values()].filter(x=>x.uid===session.uid&&x.receipt.seq>r.afterSeq).map(x=>x.receipt)};
    });
  }
  return Object.freeze({move,reconnect});
}
module.exports={createShipsDomain};
