'use strict';
const engine=require('../../../../functions/board-core155.js');
const {createGatewayRequest,identifier,record,validProof}=require('../gateway/gateway-ports.cjs');
const SCOPE=['roomId','matchId','sessionProof'],SESSION=['project','roomId','matchId','uid','sessionId','active'];
const fail=code=>{throw Object.assign(new Error(code),{code});};
const tile=t=>Number.isInteger(t)&&t>=0&&t<=48&&Math.floor(t/7)<=t%7;
const pips=t=>[Math.floor(t/7),t%7];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ends=(chain,t)=>{
  if(!chain.length)return ['R'];
  const [a,b]=pips(t),l=chain[0][0],r=chain.at(-1)[1];
  return [...(a===l||b===l?['L']:[]),...(a===r||b===r?['R']:[])];
};
function project(state,actor,action,n){
  const hands=state.hands.map(h=>[...h]),chain=state.chain.map(t=>[...t]),stock=[...state.stock];
  let passes=state.passes,turn=actor,winner,core;
  if(action.type==='tile'){
    const i=hands[actor].indexOf(action.tile);
    if(i<0||!ends(chain,action.tile).includes(action.end))fail('ILLEGAL_TILE');
    let [x,y]=pips(hands[actor].splice(i,1)[0]);
    if(!chain.length)chain.push([x,y]);
    else if(action.end==='L'){if(y!==chain[0][0])[x,y]=[y,x];chain.unshift([x,y]);}
    else {if(x!==chain.at(-1)[1])[x,y]=[y,x];chain.push([x,y]);}
    passes=0;
    if(!hands[actor].length)winner=actor;
    else turn=(actor+1)%n;
    core={type:'tile',i,end:action.end};
  }else if(action.type==='draw'){
    if(!stock.length||hands[actor].some(t=>ends(chain,t).length))fail('ILLEGAL_DRAW');
    hands[actor].push(stock.pop());core={type:'draw'};
  }else{
    if(stock.length||hands[actor].some(t=>ends(chain,t).length))fail('ILLEGAL_PASS');
    passes++;
    if(passes===n){
      const points=hands.map(h=>h.reduce((sum,t)=>sum+pips(t)[0]+pips(t)[1],0));
      const min=Math.min(...points);
      winner=points.filter(p=>p===min).length===1?points.indexOf(min):-1;
    }else turn=(actor+1)%n;
    core={type:'pass'};
  }
  return {hands,chain,stock,passes,turn,winner,core};
}
function createDomain(input,ports,human){
  const c=record(input,['project','roomId','matchId','players','deck',...(human?['capacity']:[])],true);
  const n=c?.players?.length;
  if(!c||![c.project,c.roomId,c.matchId].every(identifier)||!Array.isArray(c.players)||(human?![2,3,4].includes(n)||c.capacity!==n:n!==4)
    ||!Array.from(c.players).every(identifier)||new Set(c.players).size!==n||!Array.isArray(c.deck)
    ||c.deck.length!==28||!Array.from(c.deck).every(tile)||new Set(c.deck).size!==28
    ||typeof ports?.readSession!=='function'||typeof ports?.auditHook!=='function')fail('INVALID_FIXTURE');
  const seats=[...c.players],scope={roomId:c.roomId,matchId:c.matchId};
  let state={v:1,step:0,log:'',turn:0,hands:seats.map((_,i)=>c.deck.slice(i*7,i*7+7)),stock:c.deck.slice(n*7),chain:[],passes:0};
  let result=null,busy=false;
  const journal=new Map();
  function exclusive(fn){
    if(busy)fail('GAPLE_BUSY');busy=true;
    try{return fn(createGatewayRequest(ports));}finally{busy=false;}
  }
  function authenticate(g,r){
    if(r.roomId!==scope.roomId||r.matchId!==scope.matchId||!validProof(r.sessionProof))fail('SCOPE_DENIED');
    const s=record(g.call('readSession',[r.sessionProof],'SESSION_DENIED'),SESSION);
    if(!s||s.active!==true||s.project!==c.project||s.roomId!==scope.roomId||s.matchId!==scope.matchId
      ||!seats.includes(s.uid)||!identifier(s.sessionId))fail('SESSION_DENIED');
    return s;
  }
  function actionOf(raw){
    const p=record(raw,['type'],true);if(p?.type==='pass'||human&&p?.type==='draw')return p;
    const t=record(raw,['type','tile','end'],true);
    if(t?.type==='tile'&&tile(t.tile)&&['L','R'].includes(t.end))return t;
    fail('INVALID_ACTION');
  }
  function move(input){
    return exclusive(g=>{
      const r=record(input,[...SCOPE,'eventId','seq','action'],true);
      if(!r||!identifier(r.eventId)||!Number.isSafeInteger(r.seq)||r.seq<1)fail('INVALID_REQUEST');
      const s=authenticate(g,r),action=actionOf(r.action),actor=seats.indexOf(s.uid);
      const fingerprint=JSON.stringify([s.uid,r.seq,action.type,action.tile,action.end]),prior=journal.get(r.eventId);
      if(prior){if(prior.fingerprint!==fingerprint)fail('EVENT_CONFLICT');return prior.receipt;}
      if(result)fail('MATCH_TERMINAL');
      if(r.seq<=state.step)fail('STALE_SEQUENCE');
      if(r.seq!==state.step+1)fail('SEQUENCE_GAP');
      if(journal.size>=112)fail('JOURNAL_FULL');
      if(actor!==state.turn)fail('TURN_DENIED');
      const p=project(state,actor,action,n);
      let next;
      try{next=engine.move('gaple',state,actor,n,p.core);}catch{fail('ILLEGAL_MOVE');}
      if(next.step!==state.step+1||next.turn!==p.turn||next.winner!==p.winner||next.passes!==p.passes
        ||!equal(next.hands,p.hands)||!equal(next.chain,p.chain)||!equal(next.stock,p.stock))fail('STATE_INTEGRITY');
      const current=authenticate(g,r);
      if(current.uid!==s.uid||current.sessionId!==s.sessionId)fail('SESSION_DENIED');
      const outcome=p.winner===undefined?null:Object.freeze({...scope,kind:p.winner===-1?'draw':'win',winnerUid:p.winner===-1?null:seats[p.winner]});
      const receipt=Object.freeze({...scope,eventId:r.eventId,seq:r.seq,action:Object.freeze(action),result:outcome});
      g.audit({...scope,uid:s.uid,eventId:r.eventId,seq:r.seq,receipt});
      state=next;result=outcome;journal.set(r.eventId,{fingerprint,uid:s.uid,receipt});
      return receipt;
    });
  }
  function reconnect(input){
    return exclusive(g=>{
      const r=record(input,[...SCOPE,'afterSeq'],true);
      if(!r||!Number.isSafeInteger(r.afterSeq)||r.afterSeq<0)fail('INVALID_REQUEST');
      const s=authenticate(g,r),actor=seats.indexOf(s.uid);
      if(r.afterSeq>state.step)fail('SEQUENCE_GAP');
      const ownHand=[...state.hands[actor]];
      const legalTiles=result||state.turn!==actor?[]:ownHand.flatMap(t=>ends(state.chain,t).map(end=>({type:'tile',tile:t,end})));
      const yourTurn=!result&&state.turn===actor;
      return {...scope,seq:state.step,players:[...seats],yourUid:s.uid,turnUid:result?null:seats[state.turn],
        ownHand,handCounts:state.hands.map(h=>h.length),chain:state.chain.map(t=>[...t]),passes:state.passes,
        legalTiles,...(human?{capacity:n,mode:'human',stockCount:state.stock.length,
          canDraw:yourTurn&&!legalTiles.length&&state.stock.length>0,
          canPass:yourTurn&&!legalTiles.length&&state.stock.length===0}:{}),
        result,receipts:[...journal.values()].filter(x=>x.uid===s.uid&&x.receipt.seq>r.afterSeq).map(x=>x.receipt)};
    });
  }
  return Object.freeze({move,reconnect});
}
// Keep the original four-seat AI fixture contract and reject human room fields.
function createGapleDomain(input,ports){return createDomain(input,ports,false);}
// Called only by trusted room adapter once capacity and roster are locked.
function createHumanGapleDomain(input,ports){return createDomain(input,ports,true);}
module.exports={createGapleDomain,createHumanGapleDomain};
