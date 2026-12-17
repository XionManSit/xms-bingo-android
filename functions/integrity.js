'use strict';
const {score}=require('./slots');
const assert=require('node:assert/strict');
// Check an ordered, complete wallet export, including the replay fences.
// Reports only invariant names. Do not send entry bodies to logs.
function audit(snapshot){
 const {wallet,entries,requests}=snapshot;
 let balance=0,distributed=0,deducted=0,returned=0,seq=0;
 const free={},latest={},ids=new Set();
 const verify=(valid,label)=>{if(!valid)throw Error('Integrity: '+label);};
 for(const item of entries){
  verify(item.uid===snapshot.uid&&item.status==='confirmed','owner');
  verify(/^[a-f0-9]{64}$/.test(item.id)&&!ids.has(item.id),'unique id');
  ids.add(item.id);
  const request=requests[item.id];
  verify(request?.uid===snapshot.uid&&request.actor===item.actor&&!!request.fingerprint&&!request.cancelled,'request');
  verify(item.seq===++seq&&item.before===balance,'continuity');
  verify(Number.isSafeInteger(item.amount)&&item.amount>=0,'amount');
  const s=item.spin;
  if(item.kind==='spin'){
   latest[s.game]=item.id;
   verify(s.id===item.id&&s.symbols.every(x=>Number.isInteger(x)&&x>=0&&x<10),'symbols');
   const award=score(s.symbols,s.phase===undefined?'dragon':s.game,s.phase),count=free[s.game]||0;
   assert.deepEqual(award.lines,s.lines);
   if(s.phase!==undefined)assert.deepEqual(award.hits,s.hits);
   verify(s.free===(count>0)&&item.amount===(s.free?0:10),'cost');
   verify(s.prize===award.prize&&s.freeAward===award.freeAward&&item.delta===award.prize-item.amount,'outcome');
   verify(item.actor===item.uid&&item.to==='slot-engine','spin actor');
   free[s.game]=count-Number(s.free)+award.freeAward;
   verify(s.remaining===free[s.game],'free');
  }else if(item.kind==='grant'){
   verify(item.actor!==item.uid&&item.from===item.actor&&item.to===item.uid&&item.delta===item.amount,'grant');
   distributed+=item.amount;
  }else if(item.kind==='deduct'){
   verify(item.actor!==item.uid&&item.from===item.uid&&item.to===item.actor&&item.delta===-item.amount,'deduct');
   deducted+=item.amount;
  }else{
   verify(item.kind==='return'&&item.actor===item.uid&&item.from===item.uid&&item.to!==item.uid&&item.delta===-item.amount,'return');
   returned+=item.amount;
  }
  balance+=item.delta;
  verify(balance>=0&&balance<=1e9&&balance===item.after,'balance');
 }
 for(const [k,v] of Object.entries({balance,distributed,returned,seq}))verify(wallet[k]===v,k);
 verify((wallet.deducted??0)===deducted,"deducted");
 assert.deepEqual(wallet.free,free);
 for(const [g,id] of Object.entries(wallet.lastByGame||{}))verify(latest[g]===id,'latest spin');
 return {seq,balance};
}
module.exports={audit};
