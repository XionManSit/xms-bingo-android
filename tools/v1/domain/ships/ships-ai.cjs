'use strict';
const {identifier,record,validProof}=require('../gateway/gateway-ports.cjs');
const LEVELS=['easy','normal','hard'];
const fail=code=>{throw Object.assign(new Error(code),{code});};
const cell=n=>Number.isInteger(n)&&n>=0&&n<49;
const all=Array.from({length:49},(_,i)=>i);
const row=i=>Math.floor(i/7),col=i=>i%7;
const adjacent=(a,b)=>Math.abs(row(a)-row(b))+Math.abs(col(a)-col(b))===1;

// Deliberately accept only public target-board observations. No own fleet,
// opponent fleet, game state, credentials or account fields reach the chooser.
function observations(input){
  const o=record(input,['outgoing','terminal'],true);
  if(!o||typeof o.terminal!=='boolean'||!Array.isArray(o.outgoing)||o.outgoing.length>49)fail('SHIPS_AI_OBSERVATION');
  const seen=new Map();
  for(const item of o.outgoing){
    const s=record(item,['cell','hit'],true);
    if(!s||!cell(s.cell)||typeof s.hit!=='boolean'||seen.has(s.cell))fail('SHIPS_AI_OBSERVATION');
    seen.set(s.cell,s.hit);
  }
  const hits=[...seen.values()].filter(Boolean).length;
  if(hits>10||(!o.terminal&&hits===10)||(seen.size===49&&hits!==10))fail('SHIPS_AI_OBSERVATION');
  return {seen,terminal:o.terminal};
}

// Hard scores compatible local segments, not complete fleet layouts or
// exact probabilities. No sunk-ship identity is available in M03-H.
function density(seen){
  const points=Array(49).fill(0);
  let considered=0;
  for(const length of [2,3]){
    for(const start of all){
      for(const stride of [1,7]){
        const cells=Array.from({length},(_,i)=>start+stride*i);
        if(!cells.every(p=>cell(p)&&(stride===7||row(p)===row(start))))continue;
        considered++;
        if(cells.some(p=>seen.get(p)===false))continue;
        const known=cells.filter(p=>seen.get(p)===true).length;
        const unknown=cells.filter(p=>!seen.has(p));
        if(!unknown.length)continue;
        // A segment compatible with observed hits is prioritized; scoring
        // remains a heuristic since overlapping ships are not enumerated.
        const value=1+known*known*12;
        for(const p of unknown)points[p]+=value;
      }
    }
  }
  return {points,considered};
}

function chooseShipsShot(input,difficulty){
  if(!LEVELS.includes(difficulty))fail('SHIPS_AI_DIFFICULTY');
  const {seen,terminal}=observations(input);
  if(terminal)return Object.freeze({action:null,placementsConsidered:0});
  const options=all.filter(p=>!seen.has(p));
  if(!options.length)fail('SHIPS_AI_NO_SHOT');
  let chosen=options[0],considered=0;
  if(difficulty==='normal'){
    const hits=[...seen].filter(([,hit])=>hit).map(([p])=>p);
    const priority=p=>100*hits.filter(h=>adjacent(p,h)).length+((row(p)+col(p))%2===0?1:0);
    for(const p of options)if(priority(p)>priority(chosen))chosen=p;
  }else if(difficulty==='hard'){
    const d=density(seen);considered=d.considered;
    for(const p of options)if(d.points[p]>d.points[chosen])chosen=p;
  }
  return Object.freeze({action:Object.freeze({type:'shot',cell:chosen}),placementsConsidered:considered});
}

// Trusted harness only. A player request cannot supply AI identity, policy
// or observations. The M03-H domain still commits and validates each shot.
function playShipsAiTurn(domain,input){
  const r=record(input,['roomId','matchId','sessionProof','aiUid','difficulty','expectedSeq','eventId'],true);
  if(!r||![r.roomId,r.matchId,r.aiUid,r.eventId].every(identifier)||!validProof(r.sessionProof)
    ||!Number.isInteger(r.expectedSeq)||r.expectedSeq<0||r.expectedSeq>98
    ||typeof domain?.reconnect!=='function'||typeof domain?.move!=='function')fail('SHIPS_AI_REQUEST');
  const scope={roomId:r.roomId,matchId:r.matchId,sessionProof:r.sessionProof};
  const s=domain.reconnect({...scope,afterSeq:0});
  if(s.roomId!==r.roomId||s.matchId!==r.matchId)fail('SCOPE_DENIED');
  if(s.yourUid!==r.aiUid)fail('SHIPS_AI_IDENTITY');
  if(s.seq!==r.expectedSeq)fail('SHIPS_AI_STALE');
  if(s.result)fail('MATCH_TERMINAL');
  if(s.turnUid!==r.aiUid)fail('TURN_DENIED');
  const choice=chooseShipsShot({outgoing:s.outgoing,terminal:false},r.difficulty);
  if(!choice.action)fail('SHIPS_AI_NO_SHOT');
  return domain.move({...scope,eventId:r.eventId,seq:r.expectedSeq+1,action:choice.action});
}
module.exports={chooseShipsShot,playShipsAiTurn};
