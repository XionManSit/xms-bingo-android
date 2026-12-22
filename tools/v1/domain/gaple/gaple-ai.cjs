'use strict';
const {identifier,record,validProof}=require('../gateway/gateway-ports.cjs');
const fail=code=>{throw Object.assign(new Error(code),{code});};
const pip=n=>Number.isInteger(n)&&n>=0&&n<=6;
const tile=t=>Number.isInteger(t)&&t>=0&&t<=48&&Math.floor(t/7)<=t%7;
const pips=t=>[Math.floor(t/7),t%7];
const code=(a,b)=>Math.min(a,b)*7+Math.max(a,b);
const all=Array.from({length:49},(_,i)=>i).filter(tile);
const ends=(chain,t)=>{
  if(!chain.length)return ['R'];
  const [a,b]=pips(t),l=chain[0][0],r=chain.at(-1)[1];
  return [...(a===l||b===l?['L']:[]),...(a===r||b===r?['R']:[])];
};
const OBS=['roomId','matchId','seq','players','yourUid','turnUid','ownHand','handCounts','chain','passes','legalTiles','result'];
function observe(snapshot){
  // Deliberately project away receipts; never use them in strategy.
  const s=record(snapshot,[...OBS,'receipts'],true);
  if(!s)fail('GAPLE_AI_STATE');
  return Object.fromEntries(OBS.map(k=>[k,s[k]]));
}
function validate(input){
  const s=record(input,OBS,true);
  if(!s||![s.roomId,s.matchId,s.yourUid].every(identifier)||!Number.isSafeInteger(s.seq)||s.seq<0||s.seq>112
    ||!Array.isArray(s.players)||s.players.length!==4||!Array.from(s.players).every(identifier)
    ||new Set(s.players).size!==4||!s.players.includes(s.yourUid)
    ||!Array.isArray(s.ownHand)||s.ownHand.length>7||!Array.from(s.ownHand).every(tile)
    ||!Array.isArray(s.handCounts)||s.handCounts.length!==4||!Array.from(s.handCounts).every(n=>Number.isInteger(n)&&n>=0&&n<=7)
    ||s.handCounts[s.players.indexOf(s.yourUid)]!==s.ownHand.length
    ||!Array.isArray(s.chain)||s.chain.length>28||!Array.from(s.chain).every(t=>Array.isArray(t)&&t.length===2&&Array.from(t).every(pip))
    ||s.chain.some((t,i)=>i>0&&s.chain[i-1][1]!==t[0])||s.handCounts.reduce((a,b)=>a+b,0)+s.chain.length!==28
    ||!Number.isInteger(s.passes)||s.passes<0||s.passes>4||!Array.isArray(s.legalTiles))fail('GAPLE_AI_STATE');
  const known=[...s.ownHand,...s.chain.map(t=>code(...t))];
  if(new Set(known).size!==known.length||s.seq<s.chain.length+s.passes)fail('GAPLE_AI_STATE');
  if(s.result!==null){
    const r=record(s.result,['roomId','matchId','kind','winnerUid'],true);
    if(!r||r.roomId!==s.roomId||r.matchId!==s.matchId||s.turnUid!==null||s.legalTiles.length
      ||!(r.kind==='draw'&&r.winnerUid===null&&s.passes===4||r.kind==='win'&&s.players.includes(r.winnerUid)
        &&(s.passes===4||s.handCounts[s.players.indexOf(r.winnerUid)]===0)))fail('GAPLE_AI_STATE');
    return {s,terminal:true};
  }
  if(s.turnUid!==s.yourUid||s.passes===4||s.handCounts.includes(0))fail('GAPLE_AI_STATE');
  const legal=s.ownHand.flatMap(t=>ends(s.chain,t).map(end=>({type:'tile',tile:t,end})));
  if(legal.length!==s.legalTiles.length||!legal.every((a,i)=>{
    const b=record(s.legalTiles[i],['type','tile','end'],true);
    return b&&b.type===a.type&&b.tile===a.tile&&b.end===a.end;
  }))fail('GAPLE_AI_STATE');
  return {s,legal,known,terminal:false};
}
function endpointPair(chain,t,end){
  const [a,b]=pips(t);
  if(!chain.length)return [a,b];
  const l=chain[0][0],r=chain.at(-1)[1];
  return end==='L'?[a===l?b:a,r]:[l,a===r?b:a];
}
function score(s,a,known,hard){
  const [x,y]=pips(a.tile);
  if(s.ownHand.length===1)return 100000;
  let value=10*(x+y)+(x===y?2:0);
  if(hard){
    const [l,r]=endpointPair(s.chain,a.tile,a.end),matches=t=>pips(t).some(v=>v===l||v===r);
    const own=s.ownHand.filter(t=>t!==a.tile&&matches(t)).length;
    const unknown=all.filter(t=>!known.includes(t)&&matches(t)).length;
    value+=16*own-4*unknown;
  }
  return value;
}
function chooseGapleAction(observation,difficulty){
  if(!['easy','normal','hard'].includes(difficulty))fail('GAPLE_AI_DIFFICULTY');
  const {s,legal,known,terminal}=validate(observation);
  if(terminal)return Object.freeze({action:null,candidatesEvaluated:0});
  if(!legal.length)return Object.freeze({action:Object.freeze({type:'pass'}),candidatesEvaluated:0});
  if(difficulty==='easy')return Object.freeze({action:Object.freeze(legal[0]),candidatesEvaluated:1});
  let selected=legal[0],best=-Infinity;
  for(const a of legal){const v=score(s,a,known,difficulty==='hard');if(v>best){best=v;selected=a;}}
  return Object.freeze({action:Object.freeze(selected),candidatesEvaluated:legal.length});
}
function playGapleAiTurn(domain,input){
  const r=record(input,['roomId','matchId','sessionProof','aiUid','expectedSeq','eventId','difficulty'],true);
  if(!r||![r.roomId,r.matchId,r.aiUid,r.eventId].every(identifier)||!validProof(r.sessionProof)
    ||!Number.isSafeInteger(r.expectedSeq)||r.expectedSeq<0||r.expectedSeq>112
    ||typeof domain?.reconnect!=='function'||typeof domain?.move!=='function')fail('GAPLE_AI_REQUEST');
  const scope={roomId:r.roomId,matchId:r.matchId,sessionProof:r.sessionProof},s=observe(domain.reconnect({...scope,afterSeq:r.expectedSeq}));
  if(s.roomId!==r.roomId||s.matchId!==r.matchId)fail('SCOPE_DENIED');
  if(s.seq!==r.expectedSeq)fail('GAPLE_AI_STALE');
  if(s.result)fail('MATCH_TERMINAL');
  if(s.yourUid!==r.aiUid||s.turnUid!==r.aiUid)fail('TURN_DENIED');
  const choice=chooseGapleAction(s,r.difficulty);
  return domain.move({...scope,eventId:r.eventId,seq:r.expectedSeq+1,action:choice.action});
}
module.exports={observe,chooseGapleAction,playGapleAiTurn};
