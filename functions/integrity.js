'use strict';
const {score,entryDigest}=require('./slots');
const {sizes}=require('./xms-spin155');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
// Check an ordered, complete wallet export, including the replay fences.
// Reports only invariant names. Do not send entry bodies to logs.
// For a mixed archive the operator supplies a verified historical cutoff separately.
// Never infer a legacy exemption from missing data in the snapshot itself.
function audit(snapshot,{legacyThrough=0}={}){
 const {wallet,entries,requests}=snapshot;
 let balance=0,distributed=0,deducted=0,returned=0,seq=0;
 const free={},latest={},checksums={},bonus={},ids=new Set();
 const verify=(valid,label)=>{if(!valid)throw Error('Integrity: '+label);};
 verify(Number.isSafeInteger(legacyThrough)&&legacyThrough>=0&&legacyThrough<=entries.length,'legacy boundary');
 for(const item of entries){
  verify(item.uid===snapshot.uid&&item.status==='confirmed','owner');
  verify(/^[a-f0-9]{64}$/.test(item.id)&&!ids.has(item.id),'unique id');
  ids.add(item.id);
  const request=requests[item.id];
  verify(request?.uid===snapshot.uid&&request.actor===item.actor&&!!request.fingerprint&&!request.cancelled,'request');
  verify(item.seq===++seq&&item.before===balance,'continuity');
  verify(Number.isSafeInteger(item.amount)&&item.amount>=0,'amount');
  const s=item.spin,spin=item.kind==='spin';
  verify(spin?!!s&&Object.hasOwn(sizes,s.game):s===null&&item.amount>0,'type');
  const data=[item.kind,item.uid,spin?null:item.amount,spin?s.game:null];
  verify(request.fingerprint===createHash('sha256').update(JSON.stringify(data)).digest('hex'),'request fingerprint');
  if(item.kind==='spin'){
   const indexed=seq>legacyThrough;
   if(indexed)latest[s.game]=item.id;
   verify(s.id===item.id&&s.symbols.every(x=>Number.isInteger(x)&&x>=0&&x<10),'symbols');
   const award=score(s.symbols,s.phase===undefined?'dragon':s.game,s.phase),count=free[s.game]||0;
   assert.deepEqual(award.lines,s.lines);
   if(indexed)verify(Number.isInteger(s.phase)&&s.tier===award.tier&&s.scatter===award.scatter,'presentation');
   if(s.phase!==undefined)assert.deepEqual(award.hits,s.hits);
   verify(s.free===(count>0)&&item.amount===(s.free?0:10),'cost');
   verify(s.prize===award.prize&&s.freeAward===award.freeAward&&item.delta===award.prize-item.amount,'outcome');
   verify(item.actor===item.uid&&item.from===item.uid&&item.to==='slot-engine','spin actor');
   free[s.game]=count-Number(s.free)+award.freeAward;
   verify(s.remaining===free[s.game],'free');
   if(indexed){
    const progress=s.free?bonus[s.game]||{count:0,prize:0,partial:true}:{count:0,prize:0};
    if(s.free){
     progress.count++;progress.prize+=award.prize;
     assert.deepEqual(s.summary,progress,'Integrity: bonus summary');
    }else verify(s.summary===undefined,'unexpected summary');
    if(s.remaining)bonus[s.game]=progress;
    else delete bonus[s.game];
   }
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
  if(seq>legacyThrough||request.digest!==undefined){
   verify(request.digest===entryDigest(item),'entry digest');
   if(spin)checksums[s.game]=request.digest;
  }
 }
 for(const [k,v] of Object.entries({balance,distributed,returned,seq}))verify(wallet[k]===v,k);
 verify((wallet.deducted??0)===deducted,"deducted");
 assert.deepEqual(wallet.free,free);
 for(const [id,r] of Object.entries(requests)){
  if(r.uid===snapshot.uid&&!r.control&&!r.cancelled)verify(ids.has(id),'orphan request');
 }
 if(!legacyThrough){
  assert.deepEqual(wallet.lastDigest??{},checksums,'Integrity: latest checksums');
  assert.deepEqual(wallet.lastByGame,latest,'Integrity: latest spins');
  assert.deepEqual(wallet.bonus??{},bonus,'Integrity: active bonuses');
 }else{
  for(const [game,id] of Object.entries(latest)){
   verify(wallet.lastByGame?.[game]===id&&wallet.lastDigest?.[game]===checksums[game],'latest spin');
   assert.deepEqual(wallet.bonus?.[game],bonus[game],'Integrity: active bonus');
  }
 }
 return {seq,balance};
}
module.exports={audit};
