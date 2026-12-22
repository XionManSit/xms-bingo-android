'use strict';
const engine=require('../../../../functions/board-core155.js');
const {identifier,record,validProof}=require('../gateway/gateway-ports.cjs');
const LEVELS=['easy','normal','hard'],SAFE=new Set([0,8,13,21,26,34,39,47]);
const fail=code=>{throw Object.assign(new Error(code),{code});};
const equals=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((v,i)=>a[i]===v);
const location=(p,seat)=>(p+seat*13)%52;
const progress=p=>Number.isInteger(p)&&p>=-1&&p<=57;

function validate(snapshot){
  const s=record(snapshot,['roomId','matchId','seq','players','turnUid','pieces','die','sixes','legalPieces','result','receipts'],true);
  if(!s||![s.roomId,s.matchId].every(identifier)||!Array.isArray(s.players)||![2,4].includes(s.players.length)
    ||!Array.from(s.players).every(identifier)||new Set(s.players).size!==s.players.length
    ||!Number.isInteger(s.seq)||s.seq<0||s.seq>4096||!Number.isInteger(s.die)||s.die<0||s.die>6
    ||!Number.isInteger(s.sixes)||s.sixes<0||s.sixes>2
    ||!Array.isArray(s.pieces)||s.pieces.length!==s.players.length
    ||!Array.from(s.pieces).every(p=>Array.isArray(p)&&p.length===4&&Array.from(p).every(progress)))fail('LUDO_AI_STATE');
  const winners=s.pieces.map((p,i)=>p.every(x=>x===57)?i:-1).filter(i=>i>=0);
  if(s.result!==null){
    const r=record(s.result,['roomId','matchId','kind','winnerUid'],true);
    if(!r||r.roomId!==s.roomId||r.matchId!==s.matchId||r.kind!=='win'||winners.length!==1
      ||r.winnerUid!==s.players[winners[0]]||s.turnUid!==null||s.die!==0||!equals(s.legalPieces,[]))fail('LUDO_AI_STATE');
    return {terminal:true};
  }
  const actor=s.players.indexOf(s.turnUid);
  if(actor<0||winners.length||s.die===6&&s.sixes===0||s.die>0&&s.die<6&&s.sixes!==0)fail('LUDO_AI_STATE');
  const legal=s.die?s.pieces[actor].map((p,i)=>p===-1?s.die===6?i:-1:p+s.die<=57?i:-1).filter(i=>i>=0):[];
  if(!equals(s.legalPieces,legal)||s.die&&!legal.length)fail('LUDO_AI_STATE');
  const state={...engine.init('ludo',s.players),step:s.seq,turn:actor,p:s.pieces.map(p=>[...p]),die:s.die,sixes:s.sixes};
  return {terminal:false,state,legal,n:s.players.length,actor};
}

// Estimate observable capture exposure from all six POSSIBLE enemy rolls.
// This is not a prediction of the actual next die or a probability model.
function exposure(board,actor){
  let risk=0;
  for(const own of board[actor]){
    if(own<0||own>=52||SAFE.has(location(own,actor)))continue;
    const at=location(own,actor);
    for(let j=0;j<board.length;j++){
      if(j===actor)continue;
      for(const p of board[j]){
        if(p<0||p>=52)continue;
        for(let die=1;die<=6;die++)if(p+die<52&&location(p+die,j)===at)risk++;
      }
    }
  }
  return risk;
}
function score(before,next,actor,index,hard){
  if(next.winner===actor)return 100000;
  const from=before.p[actor][index],to=next.p[actor][index];
  let captured=0;
  for(let j=0;j<before.p.length;j++)if(j!==actor)
    for(let h=0;h<4;h++)if(before.p[j][h]>=0&&next.p[j][h]===-1)captured++;
  let value=3*(to-Math.max(from,0))+(from===-1?18:0)+(to===57?100:0)+80*captured;
  if(hard){
    value+=20*(exposure(before.p,actor)-exposure(next.p,actor));
    if(to>=52||SAFE.has(location(to,actor)))value+=10;
    if(next.turn===actor)value+=8;
  }
  return value;
}

// Only a committed die in the authoritative snapshot may inform choice.
// A roll proposal contains no die value; it does not sample the dice port.
function chooseLudoAction(snapshot,difficulty){
  if(!LEVELS.includes(difficulty))fail('LUDO_AI_DIFFICULTY');
  const v=validate(snapshot);
  if(v.terminal)return Object.freeze({action:null,candidatesEvaluated:0});
  const {state,legal,n,actor}=v;
  if(!state.die)return Object.freeze({action:Object.freeze({type:'roll'}),candidatesEvaluated:0});
  if(difficulty==='easy')return Object.freeze({action:Object.freeze({type:'piece',piece:legal[0]}),candidatesEvaluated:1});
  let selected=legal[0],best=-Infinity;
  for(const index of legal){
    const next=engine.move('ludo',state,actor,n,{type:'piece',i:index});
    const value=score(state,next,actor,index,difficulty==='hard');
    if(value>best){best=value;selected=index;}
  }
  return Object.freeze({action:Object.freeze({type:'piece',piece:selected}),candidatesEvaluated:legal.length});
}

// Harness-only. Trust boundary remains M03-K; no AI credential issuer, no
// future die access, no autonomous retry on failed or uncertain commit.
function playLudoAiAction(domain,input){
  const r=record(input,['roomId','matchId','sessionProof','aiUid','difficulty','expectedSeq','eventId'],true);
  if(!r||![r.roomId,r.matchId,r.aiUid,r.eventId].every(identifier)||!validProof(r.sessionProof)
    ||!Number.isInteger(r.expectedSeq)||r.expectedSeq<0||r.expectedSeq>4096
    ||typeof domain?.reconnect!=='function'||typeof domain?.move!=='function')fail('LUDO_AI_REQUEST');
  const scope={roomId:r.roomId,matchId:r.matchId,sessionProof:r.sessionProof};
  const s=domain.reconnect({...scope,afterSeq:0});
  if(s.roomId!==r.roomId||s.matchId!==r.matchId)fail('SCOPE_DENIED');
  if(s.seq!==r.expectedSeq)fail('LUDO_AI_STALE');
  if(s.result)fail('MATCH_TERMINAL');
  if(s.turnUid!==r.aiUid)fail('TURN_DENIED');
  const choice=chooseLudoAction(s,r.difficulty);
  if(!choice.action)fail('LUDO_AI_NO_ACTION');
  return domain.move({...scope,eventId:r.eventId,seq:r.expectedSeq+1,action:choice.action});
}
module.exports={chooseLudoAction,playLudoAiAction};
