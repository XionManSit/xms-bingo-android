'use strict';
const engine = require('../../../../functions/board-core155.js');
const { createGatewayRequest, identifier, record, validProof } = require('../gateway/gateway-ports.cjs');

const GAME = 'kotak';
const SCOPE = ['roomId','matchId','sessionProof'];
const SESSION = ['project','roomId','matchId','uid','sessionId','active'];
const fail = code => { throw Object.assign(new Error(code), { code }); };
const validEdge = n => Number.isInteger(n) && n >= 0 && n < 24;

// Independent projection: horizontal edges 0–11, vertical edges 12–23.
function boundaries(box) {
  const r=Math.floor(box/3), c=box%3;
  return [r*3+c,(r+1)*3+c,12+r*4+c,12+r*4+c+1];
}
const score = (state, seats) => seats.map((_,i)=>state.boxes.filter(owner=>owner===i).length);
const equal = (a,b) => Array.isArray(a) && a.length===b.length && b.every((x,i)=>a[i]===x);

function verifyTransition(before, next, actor, edge, seats) {
  const edges=[...before.edges]; edges[edge]=actor;
  const boxes=[...before.boxes];
  const claimed=[];
  for (let i=0;i<boxes.length;i++) {
    if (boxes[i]===-1 && boundaries(i).every(e=>edges[e]>=0)) {
      boxes[i]=actor;
      claimed.push(i);
    }
  }
  const scores=score({boxes},seats);
  const terminal=boxes.every(x=>x>=0);
  const max=Math.max(...scores);
  const leaders=scores.map((p,i)=>p===max?i:-1).filter(i=>i>=0);
  const winner=terminal?(leaders.length===1?leaders[0]:-1):undefined;
  const turn=terminal||claimed.length?actor:(actor+1)%seats.length;
  if (!next || next.step!==before.step+1 || !equal(next.edges,edges)
    || !equal(next.boxes,boxes) || next.turn!==turn || next.winner!==winner) fail('STATE_INTEGRITY');
  return { claimed, scores, winner };
}

function createBoxesDomain(input, ports) {
  const config=record(input,['project','roomId','matchId','players'],true);
  if (!config || ![config.project,config.roomId,config.matchId].every(identifier)
    || !Array.isArray(config.players) || config.players.length<2 || config.players.length>4
    || !Array.from(config.players).every(identifier) || new Set(config.players).size!==config.players.length
    || typeof ports?.readSession!=='function' || typeof ports?.auditHook!=='function') fail('INVALID_FIXTURE');
  const seats=[...config.players], scope={roomId:config.roomId,matchId:config.matchId};
  let state=engine.init(GAME,seats), result=null, busy=false;
  const journal=new Map();

  function exclusive(fn) {
    if (busy) fail('BOXES_BUSY');
    busy=true;
    try { return fn(createGatewayRequest(ports)); } finally { busy=false; }
  }

  function authenticate(gateway,req) {
    if (req.roomId!==scope.roomId || req.matchId!==scope.matchId || !validProof(req.sessionProof)) fail('SCOPE_DENIED');
    const s=record(gateway.call('readSession',[req.sessionProof],'SESSION_DENIED'),SESSION);
    if (!s || s.active!==true || s.project!==config.project || s.roomId!==scope.roomId
      || s.matchId!==scope.matchId || !seats.includes(s.uid) || !identifier(s.sessionId)) fail('SESSION_DENIED');
    return s;
  }

  function move(input) {
    return exclusive(gateway=>{
      const req=record(input,[...SCOPE,'eventId','seq','action'],true);
      if (!req || !identifier(req.eventId) || !Number.isSafeInteger(req.seq) || req.seq<1) fail('INVALID_REQUEST');
      const session=authenticate(gateway,req);
      const action=record(req.action,['type','edge'],true);
      if (!action || action.type!=='edge' || !validEdge(action.edge)) fail('INVALID_ACTION');
      const fingerprint=JSON.stringify([session.uid,req.seq,action.edge]);
      const prior=journal.get(req.eventId);
      if (prior) {
        if (prior.fingerprint!==fingerprint) fail('EVENT_CONFLICT');
        return prior.receipt;
      }
      if (result) fail('MATCH_TERMINAL');
      if (req.seq<=state.step) fail('STALE_SEQUENCE');
      if (req.seq!==state.step+1) fail('SEQUENCE_GAP');
      const actor=seats.indexOf(session.uid);
      if (actor!==state.turn) fail('TURN_DENIED');
      if (state.edges[action.edge]!==-1) fail('EDGE_OCCUPIED');
      let next;
      try { next=engine.move(GAME,state,actor,seats.length,{type:'edge',i:action.edge}); }
      catch { fail('ILLEGAL_MOVE'); }
      const projection=verifyTransition(state,next,actor,action.edge,seats);
      const current=authenticate(gateway,req);
      if (current.uid!==session.uid || current.sessionId!==session.sessionId) fail('SESSION_DENIED');
      const scores=Object.freeze(projection.scores);
      const terminal=projection.winner!==undefined;
      const outcome=terminal?Object.freeze({...scope,kind:projection.winner===-1?'tie':'win',
        winnerUid:projection.winner===-1?null:seats[projection.winner],scores}):null;
      const receipt=Object.freeze({...scope,eventId:req.eventId,seq:req.seq,
        claimed:Object.freeze(projection.claimed),scores,result:outcome});
      gateway.audit({...scope,uid:session.uid,eventId:req.eventId,seq:req.seq,action:Object.freeze(action),receipt});
      state=next; result=outcome;
      journal.set(req.eventId,{fingerprint,receipt});
      return receipt;
    });
  }

  function reconnect(input) {
    return exclusive(gateway=>{
      const req=record(input,[...SCOPE,'afterSeq'],true);
      if (!req || !Number.isSafeInteger(req.afterSeq) || req.afterSeq<0) fail('INVALID_REQUEST');
      authenticate(gateway,req);
      if (req.afterSeq>state.step) fail('SEQUENCE_GAP');
      return {...scope,seq:state.step,players:[...seats],turnUid:result?null:seats[state.turn],
        edges:[...state.edges],boxes:[...state.boxes],scores:score(state,seats),result,
        receipts:[...journal.values()].map(x=>x.receipt).filter(x=>x.seq>req.afterSeq)};
    });
  }

  return Object.freeze({move,reconnect});
}
module.exports={createBoxesDomain};
