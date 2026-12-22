'use strict';
const engine=require('../../../../functions/board-core155.js');
const {identifier,record,validProof}=require('../gateway/gateway-ports.cjs');
const POLICIES=Object.freeze({
  easy:Object.freeze({depth:1,nodes:64}),
  normal:Object.freeze({depth:2,nodes:700}),
  hard:Object.freeze({depth:5,nodes:3500}),
});
const EXHAUSTED=Symbol('node-budget');
const fail=code=>{throw Object.assign(new Error(code),{code});};
function boundaries(i){const r=Math.floor(i/3),c=i%3;return [r*3+c,(r+1)*3+c,12+r*4+c,12+r*4+c+1];}
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((x,i)=>a[i]===x);
const scores=(boxes,n)=>Array.from({length:n},(_,i)=>boxes.filter(x=>x===i).length);
const isOwner=(x,n)=>Number.isInteger(x)&&x>=-1&&x<n;
const openEdges=s=>s.edges.map((x,i)=>x===-1?i:-1).filter(i=>i>=0);

function validate(snapshot){
  const s=record(snapshot,['roomId','matchId','seq','players','turnUid','edges','boxes','scores','result','receipts'],true);
  if(!s||![s.roomId,s.matchId].every(identifier)||!Array.isArray(s.players)||s.players.length<2||s.players.length>4
    ||!Array.from(s.players).every(identifier)||new Set(s.players).size!==s.players.length
    ||!Number.isInteger(s.seq)||s.seq<0||s.seq>24||!Array.isArray(s.edges)||s.edges.length!==24
    ||!Array.isArray(s.boxes)||s.boxes.length!==9||!Array.from(s.edges).every(x=>isOwner(x,s.players.length))
    ||!Array.from(s.boxes).every(x=>isOwner(x,s.players.length)))fail('BOXES_AI_STATE');
  if(s.edges.filter(x=>x>=0).length!==s.seq||!same(s.scores,scores(s.boxes,s.players.length)))fail('BOXES_AI_STATE');
  for(let i=0;i<9;i++){
    const sides=boundaries(i);
    if((s.boxes[i]>=0)!==sides.every(e=>s.edges[e]>=0))fail('BOXES_AI_STATE');
    if(s.boxes[i]>=0&&!sides.some(e=>s.edges[e]===s.boxes[i]))fail('BOXES_AI_STATE');
  }
  const terminal=s.seq===24;
  let winner;
  if(terminal){
    const max=Math.max(...s.scores),leaders=s.scores.map((v,i)=>v===max?i:-1).filter(i=>i>=0);
    winner=leaders.length===1?leaders[0]:-1;
    const result=record(s.result,['roomId','matchId','kind','winnerUid','scores'],true);
    if(s.turnUid!==null||!result||result.roomId!==s.roomId||result.matchId!==s.matchId
      ||result.kind!==(winner===-1?'tie':'win')||result.winnerUid!==(winner===-1?null:s.players[winner])
      ||!same(result.scores,s.scores))fail('BOXES_AI_STATE');
  }else if(s.result!==null||!s.players.includes(s.turnUid))fail('BOXES_AI_STATE');
  const state={...engine.init('kotak',s.players),step:s.seq,turn:terminal?0:s.players.indexOf(s.turnUid),
    edges:[...s.edges],boxes:[...s.boxes]};
  if(terminal)state.winner=winner;
  return {state,n:s.players.length};
}

function evaluation(s,n,strategic){
  const points=scores(s.boxes,n).map(v=>100*v);
  if(s.winner!==undefined){
    if(s.winner>=0)points[s.winner]+=10000;
    return points;
  }
  if(strategic){
    // A three-sided unclaimed box is available to the current mover.
    const free=s.boxes.filter((owner,i)=>owner===-1&&boundaries(i).filter(e=>s.edges[e]>=0).length===3).length;
    points[s.turn]+=20*free;
  }
  return points;
}
const utility=(v,actor)=>v[actor]-Math.max(...v.filter((_,i)=>i!==actor));

function chooseBoxesAction(snapshot,difficulty){
  if(typeof difficulty!=='string'||!Object.hasOwn(POLICIES,difficulty))fail('BOXES_AI_DIFFICULTY');
  const {state,n}=validate(snapshot),policy=POLICIES[difficulty];
  if(state.winner!==undefined)return Object.freeze({action:null,nodes:0,completedDepth:0});
  const moves=openEdges(state);
  const strategic=difficulty!=='easy';
  let nodes=0,completedDepth=0,selected=moves[0];
  function search(s,depth){
    if(nodes>=policy.nodes)throw EXHAUSTED;
    nodes++;
    if(depth===0||s.winner!==undefined)return evaluation(s,n,strategic);
    let best=null,value=-Infinity;
    for(const edge of openEdges(s)){
      const next=engine.move('kotak',s,s.turn,n,{type:'edge',i:edge});
      const v=search(next,depth-1),u=utility(v,s.turn);
      if(u>value){value=u;best=v;}
    }
    return best;
  }
  // For two players use alpha-beta with the actual turn after each edge;
  // claiming a box keeps the same maximizing/minimizing actor.
  function searchTwo(s,depth,alpha,beta){
    if(nodes>=policy.nodes)throw EXHAUSTED;
    nodes++;
    if(depth===0||s.winner!==undefined)return utility(evaluation(s,n,strategic),state.turn);
    const maximize=s.turn===state.turn;
    let best=maximize?-Infinity:Infinity;
    for(const edge of openEdges(s)){
      const next=engine.move('kotak',s,s.turn,n,{type:'edge',i:edge});
      const v=searchTwo(next,depth-1,alpha,beta);
      if(maximize){best=Math.max(best,v);alpha=Math.max(alpha,best);}
      else{best=Math.min(best,v);beta=Math.min(beta,best);}
      if(alpha>=beta)break;
    }
    return best;
  }
  for(let depth=1;depth<=Math.min(policy.depth,moves.length);depth++){
    try{
      let best=-Infinity,choice=moves[0];
      for(const edge of moves){
        const next=engine.move('kotak',state,state.turn,n,{type:'edge',i:edge});
        const u=n===2?searchTwo(next,depth-1,best,Infinity):utility(search(next,depth-1),state.turn);
        if(u>best){best=u;choice=edge;}
      }
      selected=choice;completedDepth=depth;
    }catch(e){if(e!==EXHAUSTED)throw e;break;}
  }
  return Object.freeze({action:Object.freeze({type:'edge',edge:selected}),nodes,completedDepth});
}

// Local trusted harness only: no new player API or issuer of AI credentials.
function playBoxesAiTurn(domain,input){
  const r=record(input,['roomId','matchId','sessionProof','aiUid','difficulty','expectedSeq','eventId'],true);
  if(!r||![r.roomId,r.matchId,r.aiUid,r.eventId].every(identifier)||!validProof(r.sessionProof)
    ||!Number.isInteger(r.expectedSeq)||r.expectedSeq<0||r.expectedSeq>24
    ||typeof domain?.reconnect!=='function'||typeof domain?.move!=='function')fail('BOXES_AI_REQUEST');
  const scope={roomId:r.roomId,matchId:r.matchId,sessionProof:r.sessionProof};
  const s=domain.reconnect({...scope,afterSeq:0});
  if(s.roomId!==r.roomId||s.matchId!==r.matchId)fail('SCOPE_DENIED');
  if(s.seq!==r.expectedSeq)fail('BOXES_AI_STALE');
  if(s.result)fail('MATCH_TERMINAL');
  if(s.turnUid!==r.aiUid)fail('TURN_DENIED');
  const choice=chooseBoxesAction(s,r.difficulty);
  if(!choice.action)fail('BOXES_AI_NO_MOVE');
  return domain.move({...scope,eventId:r.eventId,seq:r.expectedSeq+1,action:choice.action});
}
module.exports={chooseBoxesAction,playBoxesAiTurn};
