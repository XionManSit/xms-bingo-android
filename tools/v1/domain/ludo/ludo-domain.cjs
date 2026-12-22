'use strict';
const engine=require('../../../../functions/board-core155.js');
const {createGatewayRequest,identifier,record,validProof}=require('../gateway/gateway-ports.cjs');

const GAME='ludo',SCOPE=['roomId','matchId','sessionProof'];
const SESSION=['project','roomId','matchId','uid','sessionId','active'];
const MAX_EVENTS=4096, SAFE=new Set([0,8,13,21,26,34,39,47]);
const fail=code=>{throw Object.assign(new Error(code),{code});};
const equals=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((x,i)=>a[i]===x);
const sameBoard=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((p,i)=>equals(a[i],p));
const location=(p,seat)=>(p+seat*13)%52;
function legal(s){
  if(!s.die)return [];
  return s.p[s.turn].map((p,i)=>p===-1?s.die===6?i:-1:p+s.die<=57?i:-1).filter(i=>i>=0);
}
function rollTransition(s,n,value){
  const next={...s,p:s.p.map(p=>[...p]),step:s.step+1,die:value,sixes:value===6?s.sixes+1:0};
  if(next.sixes===3||!legal(next).length){next.die=0;next.sixes=0;next.turn=(s.turn+1)%n;}
  return next;
}
function pieceProjection(s,n,actor,index){
  const p=s.p.map(row=>[...row]),from=p[actor][index],to=from<0?0:from+s.die;
  p[actor][index]=to;
  const captured=[];
  if(to<52&&!SAFE.has(location(to,actor))){
    for(let j=0;j<n;j++){
      if(j===actor)continue;
      for(let h=0;h<4;h++)if(p[j][h]>=0&&p[j][h]<52&&location(p[j][h],j)===location(to,actor)){
        p[j][h]=-1;captured.push({seat:j,piece:h});
      }
    }
  }
  const winner=p[actor].every(x=>x===57)?actor:undefined;
  const pass=winner===undefined&&s.die!==6&&!captured.length&&to!==57;
  return {p,from,to,captured,winner,turn:pass?(actor+1)%n:actor,sixes:pass?0:s.sixes};
}

function createLudoDomain(input,ports){
  const c=record(input,['project','roomId','matchId','players'],true);
  if(!c||![c.project,c.roomId,c.matchId].every(identifier)||!Array.isArray(c.players)
    ||![2,4].includes(c.players.length)||!Array.from(c.players).every(identifier)
    ||new Set(c.players).size!==c.players.length||typeof ports?.readSession!=='function'
    ||typeof ports?.auditHook!=='function'||typeof ports?.readDie!=='function')fail('INVALID_FIXTURE');
  const seats=[...c.players],scope={roomId:c.roomId,matchId:c.matchId};
  let state=engine.init(GAME,seats),result=null,busy=false,pendingRoll=null;
  const journal=new Map();

  function exclusive(fn){
    if(busy)fail('LUDO_BUSY');busy=true;
    try{return fn(createGatewayRequest(ports));}finally{busy=false;}
  }
  function authenticate(gateway,r){
    if(r.roomId!==scope.roomId||r.matchId!==scope.matchId||!validProof(r.sessionProof))fail('SCOPE_DENIED');
    const s=record(gateway.call('readSession',[r.sessionProof],'SESSION_DENIED'),SESSION);
    if(!s||s.active!==true||s.project!==c.project||s.roomId!==scope.roomId||s.matchId!==scope.matchId
      ||!seats.includes(s.uid)||!identifier(s.sessionId))fail('SESSION_DENIED');
    return s;
  }
  function actionOf(raw){
    const roll=record(raw,['type'],true);
    if(roll?.type==='roll')return roll;
    const piece=record(raw,['type','piece'],true);
    if(piece?.type==='piece'&&Number.isInteger(piece.piece)&&piece.piece>=0&&piece.piece<4)return piece;
    fail('INVALID_ACTION');
  }

  function move(input){
    return exclusive(gateway=>{
      const r=record(input,[...SCOPE,'eventId','seq','action'],true);
      if(!r||!identifier(r.eventId)||!Number.isSafeInteger(r.seq)||r.seq<1)fail('INVALID_REQUEST');
      const session=authenticate(gateway,r),action=actionOf(r.action);
      const fingerprint=JSON.stringify([session.uid,r.seq,action.type,action.piece]);
      const prior=journal.get(r.eventId);
      if(prior){
        if(prior.fingerprint!==fingerprint)fail('EVENT_CONFLICT');
        return prior.receipt;
      }
      if(result)fail('MATCH_TERMINAL');
      if(r.seq<=state.step)fail('STALE_SEQUENCE');
      if(r.seq!==state.step+1)fail('SEQUENCE_GAP');
      if(journal.size>=MAX_EVENTS)fail('JOURNAL_FULL');
      const actor=seats.indexOf(session.uid);
      if(state.turn!==actor)fail('TURN_DENIED');
      let next,rolled=null,from=null,to=null,captured=[],winner;
      if(action.type==='roll'){
        if(state.die!==0)fail('PIECE_REQUIRED');
        // Bind a valid draw to this seq/UID, independent of eventId or
        // renewed session. A failed audit cannot cause a new draw in-instance.
        if(!pendingRoll){
          const value=gateway.call('readDie',[Object.freeze({...scope,project:c.project,uid:session.uid,seq:r.seq})],'DICE_UNAVAILABLE');
          if(!Number.isInteger(value)||value<1||value>6)fail('DICE_INVALID');
          pendingRoll={uid:session.uid,seq:r.seq,value};
        }
        if(pendingRoll.uid!==session.uid||pendingRoll.seq!==r.seq)fail('STATE_INTEGRITY');
        rolled=pendingRoll.value;
        next=rollTransition(state,seats.length,rolled);
      }else{
        if(!state.die)fail('ROLL_REQUIRED');
        if(!legal(state).includes(action.piece))fail('ILLEGAL_PIECE');
        const projection=pieceProjection(state,seats.length,actor,action.piece);
        try{next=engine.move(GAME,state,actor,seats.length,{type:'piece',i:action.piece});}catch{fail('ILLEGAL_PIECE');}
        if(!next||next.step!==state.step+1||next.die!==0||!sameBoard(next.p,projection.p)
          ||next.turn!==projection.turn||next.sixes!==projection.sixes||next.winner!==projection.winner)fail('STATE_INTEGRITY');
        ({from,to,captured,winner}=projection);
      }
      const current=authenticate(gateway,r);
      if(current.uid!==session.uid||current.sessionId!==session.sessionId)fail('SESSION_DENIED');
      const outcome=winner===undefined?null:Object.freeze({...scope,kind:'win',winnerUid:seats[winner]});
      const receipt=Object.freeze({...scope,eventId:r.eventId,seq:r.seq,rolled,from,to,
        captured:Object.freeze(captured.map(x=>Object.freeze({uid:seats[x.seat],piece:x.piece}))),result:outcome});
      gateway.audit({...scope,uid:session.uid,eventId:r.eventId,seq:r.seq,action:Object.freeze(action),receipt});
      state=next;result=outcome;
      if(action.type==='roll')pendingRoll=null;
      journal.set(r.eventId,{fingerprint,receipt});
      return receipt;
    });
  }
  function reconnect(input){
    return exclusive(gateway=>{
      const r=record(input,[...SCOPE,'afterSeq'],true);
      if(!r||!Number.isSafeInteger(r.afterSeq)||r.afterSeq<0)fail('INVALID_REQUEST');
      authenticate(gateway,r);
      if(r.afterSeq>state.step)fail('SEQUENCE_GAP');
      return {...scope,seq:state.step,players:[...seats],turnUid:result?null:seats[state.turn],
        pieces:state.p.map(p=>[...p]),die:state.die,sixes:state.sixes,legalPieces:result?[]:legal(state),
        result,receipts:[...journal.values()].map(x=>x.receipt).filter(x=>x.seq>r.afterSeq)};
    });
  }
  return Object.freeze({move,reconnect});
}
module.exports={createLudoDomain};
