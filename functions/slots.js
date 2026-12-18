'use strict';
const {randomInt,createHash}=require('node:crypto');
const games=['dragon','pharaoh','golden','double','mega'];
const MAX=1_000_000_000;
class Invalid extends Error{}
function check(ok,msg='Permintaan tidak valid.'){if(!ok)throw new Invalid(msg);}
function uid(s){return typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s)&&!/^__.*__$/.test(s);}
function amount(n){return Number.isSafeInteger(n)&&n>=0&&n<=MAX;}
const {draw,score}=require('./xms-spin155');
const hash=s=>createHash('sha256').update(s).digest('hex');
// Firestore map keys may be read back in a different order. This checksum
// detects inconsistent copies, not changes by a privileged operator to both.
function entryDigest(entry){
 return hash(JSON.stringify(entry,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v));
}
const schema={spin:['id','game'],grant:['id','uid','amount'],deduct:['id','uid','amount'],return:['id','amount'],
 reconcile:['id'],revoke:['id','uid'],audit:[],monitor:[],wallet:[],resume:['game'],history:[],inspect:['uid'],control:['id','game','paused'],accounts:['after'],directory:['term','after']};
function validate(ctx,q){
 check(uid(ctx.uid)&&uid(ctx.adminUid)&&q&&Object.getPrototypeOf(q)===Object.prototype);
 check(typeof q.kind==='string'&&Object.hasOwn(schema,q.kind));
 const fields=schema[q.kind];
 check(Object.keys(q).length===fields.length+1&&fields.every(k=>Object.hasOwn(q,k)));
 if(fields.includes('id'))check(typeof q.id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(q.id));
 if(fields.includes('uid'))check(ctx.admin===true&&ctx.uid===ctx.adminUid&&uid(q.uid)&&q.uid!==ctx.uid);
 if(fields.includes('amount'))check(amount(q.amount)&&q.amount>0);
 if(fields.includes('game'))check(games.includes(q.game));
 if(['control','accounts','directory','monitor','audit','revoke'].includes(q.kind))check(ctx.admin===true&&ctx.uid===ctx.adminUid);
 if(q.kind==='control')check(typeof q.paused==='boolean');
 if(q.kind==='directory'){
  check(typeof q.term==='string'&&q.term.length<=160&&(!q.term||/^[a-zA-Z0-9_-]{1,40}$/.test(q.term)||/^[^ @/]+@[^ @/]+$/.test(q.term)));
  check(q.after===''||/^[A-Za-z0-9_-]{1,40}$/.test(q.after)&&typeof q.after==='string');
 }
 if(q.kind==='accounts')check(q.after===''||uid(q.after));
 if(['spin','return'].includes(q.kind))check(ctx.uid!==ctx.adminUid);
}
const zero=()=>({balance:0,seq:0,free:{},distributed:0,returned:0,lastByGame:{}});
function verifyWallet(w){
 check([w.balance,w.seq,w.distributed,w.returned,w.deducted??0].every(amount)&&w.free&&
  Object.entries(w.free).every(([g,n])=>games.includes(g)&&amount(n)),'Ledger harus diperiksa.');
}
async function execute(db,ctx,q){
 validate(ctx,q);
 const actor=ctx.uid,target=q.uid||actor,kind=q.kind;
 const wallet=db.collection('slotWallets155').doc(target);
 const entries=wallet.collection('entries');
 const settings=db.doc('slotControl155/current');
 const monitor=db.doc('slotMetrics155/current');
 if(kind==='audit'){
  const page=await db.collection('slotAudit155').orderBy('time','desc').limit(30).get();
  return {events:page.docs.map(d=>d.data())};
 }
 if(kind==='monitor')return {stats:(await monitor.get()).data()||{}};
 if(kind==='accounts'){
  const {FieldPath}=require('firebase-admin/firestore');
  let page=db.collection('slotWallets155').orderBy(FieldPath.documentId());
  if(q.after)page=page.startAfter(q.after);
  const [rows,control]=await Promise.all([page.limit(26).get(),settings.get()]);
  return {accounts:rows.docs.slice(0,25).map(d=>({uid:d.id,balance:d.get('balance')})),
   after:rows.size>25?rows.docs[24].id:null,disabled:control.data()?.disabled||{}};
 }
 // A spin writes its immutable entry and the per-game pointer atomically.
 // Reading that exact ID keeps recovery independent of the 30-row history page.
 if(kind==='resume'){
  const w=(await wallet.get()).data()||zero();
  verifyWallet(w);
  const key=w.lastByGame?.[q.game];
  const digest=w.lastDigest?.[q.game];
  if(digest!==undefined)check(typeof key==='string'&&typeof digest==='string','Periksa referensi putaran.');
  const response={wallet:{balance:w.balance,seq:w.seq,free:w.free,bonus:w.bonus||{}},entries:[]};
  if(key!==undefined){
   check(typeof key==='string'&&/^[a-f0-9]{64}$/.test(key),'Periksa referensi putaran.');
   const row=(await entries.doc(key).get()).data();
   check(row?.id===key&&row.seq<=w.seq&&row.uid===actor&&row.actor===actor&&
    row.kind==='spin'&&row.spin?.id===key&&row.spin.game===q.game&&row.status==='confirmed'&&
    row.spin.remaining===(w.free[q.game]||0),'Periksa hasil terakhir.');
   if(digest!==undefined){
    check(entryDigest(row)===digest,'Periksa salinan hasil.');
    const expected=row.spin.remaining?(row.spin.summary||{count:0,prize:0}):undefined;
    const bonus=w.bonus?.[q.game];
    check(expected===undefined?bonus===undefined:!!bonus&&entryDigest(bonus)===entryDigest(expected),'Periksa ringkasan bonus.');
   }
   response.entries.push({spin:row.spin});
  }else if(!w.lastByGame&&w.seq){
   // Older snapshots can predate the per-game index. Do not invent a result.
   const legacy=await entries.orderBy('seq','desc').limit(30).get();
   const last=legacy.docs.map(x=>x.data()).find(r=>r.seq<=w.seq&&r.uid===actor&&r.spin?.game===q.game);
   if(last)response.entries.push({spin:last.spin});
  }
  return response;
 }
 if(['wallet','history','inspect'].includes(kind)){
  const w=(await wallet.get()).data()||zero();verifyWallet(w);
  const list=kind==='wallet'?[]:(await entries.orderBy('seq','desc').limit(30).get()).docs.map(x=>x.data());
  return {wallet:w,entries:list};
 }
 const id=hash(actor+'|'+q.id);
 const request=db.collection('slotRequests155').doc(id);
 const data=[kind,target,q.amount??null,q.game??null];
 if(kind==='control')data.push(q.paused);
 const fingerprint=hash(JSON.stringify(data));
 // Generate once per invocation. A Firestore retry cannot change a committed result.
 if(kind==='revoke'){
  check(typeof ctx.revoke==='function');
  const audit=db.collection('slotAudit155').doc(id);
  // Firebase Auth is a separate service. Record the intent first, issue the
  // revocation once and never replay an ambiguous external side effect.
  const reservation=await db.runTransaction(async tx=>{
   const prior=(await tx.get(request)).data();
   if(prior){
    if(prior.cancelled)return {cancelled:true};
    check(prior.actor===actor&&prior.fingerprint===fingerprint&&prior.control?.kind===kind,'ID sudah digunakan.');
    return {entry:prior.control};
   }
   const entry={kind,id,actor,uid:target,time:Date.now(),status:'pending'};
   tx.create(request,{actor,fingerprint,control:entry});
   tx.create(audit,entry);
   return {reserved:entry};
  });
  if(!reservation.reserved)return reservation;
  const entry=reservation.reserved;
  try{
   await ctx.revoke(target);
   entry.status='confirmed';
  }catch{entry.status='review';}
  const batch=db.batch();
  batch.update(request,{control:entry});
  batch.update(audit,{status:entry.status});
  await batch.commit();
  return {entry};
 }
 const result=kind==='spin'?draw(q.game,randomInt):null;
 return db.runTransaction(async tx=>{
  const prior=(await tx.get(request)).data();
  if(prior){
   check(prior.actor===actor);
   if(prior.cancelled)return {cancelled:true};
   check(kind==='reconcile'||prior.fingerprint===fingerprint,'ID sudah digunakan.');
   if(prior.control)return {entry:prior.control};
   const entry=(await tx.get(db.collection('slotWallets155').doc(prior.uid).collection('entries').doc(id))).data();
   check(entry?.actor===actor&&entry.id===id&&entry.uid===prior.uid);
   if(prior.digest!==undefined)check(prior.digest===entryDigest(entry),'Periksa salinan transaksi.');
   return {entry};
  }
  // Atomically fence a late request, so recovery cannot race a delayed spin.
  if(kind==='reconcile'){
   tx.create(request,{actor,cancelled:true,time:Date.now()});
   return {cancelled:true};
  }
  if(kind==='control'){
   const entry={kind,id,actor,time:Date.now(),game:q.game,paused:q.paused,status:'confirmed'};
   tx.set(settings,{disabled:{[q.game]:q.paused}},{merge:true});
   tx.create(request,{actor,fingerprint,control:entry});
   tx.create(db.collection('slotAudit155').doc(id),entry);
   return {entry};
  }
  const w=(await tx.get(wallet)).data()||zero();
  verifyWallet(w);
  const cfg=(await tx.get(settings)).data()||{};
  const time=Date.now();
  if(kind==='spin'){
   check(!ctx.paused&&!cfg.pause&&!cfg.disabled?.[q.game],'Slot dalam pemeliharaan.');
   check(time-(w.lastSpin||0)>=750,'Tunggu putaran sebelumnya.');
   w.lastSpin=time;
  }
  const before=w.balance,free=kind==='spin'&&(w.free[q.game]||0)>0;
  const cost=kind==='spin'&&!free?10:0;
  check(before>=cost&&!(['return','deduct'].includes(kind)&&before<q.amount),'Koin simulasi tidak cukup.');
  const delta=kind==='spin'?result.prize-cost:kind==='grant'?q.amount:-q.amount;
  w.balance+=delta;w.seq++;
  if(kind==='grant')w.distributed+=q.amount;
  if(kind==='deduct')w.deducted=(w.deducted||0)+q.amount;
  if(kind==='return')w.returned+=q.amount;
  if(kind==='spin')w.free[q.game]=(w.free[q.game]||0)+result.freeAward-Number(free);
  verifyWallet(w);
  const entry={id,uid:target,actor,kind,amount:kind==='spin'?cost:q.amount,delta,before,after:w.balance,
   seq:w.seq,time,status:'confirmed',from:kind==='grant'?actor:target,
   to:kind==='grant'?target:['return','deduct'].includes(kind)?ctx.adminUid:'slot-engine',
   spin:kind==='spin'?{id,game:q.game,free,remaining:w.free[q.game],...result}:null};
  if(kind==='spin'){
   w.lastByGame??={};w.lastByGame[q.game]=id;
   w.bonus??={};
   const progress=free?w.bonus[q.game]||{count:0,prize:0,partial:true}:{count:0,prize:0};
   if(free){progress.count++;progress.prize+=result.prize;}
   check(amount(progress.count)&&amount(progress.prize));
   if(entry.spin.remaining)w.bonus[q.game]=progress;
   else delete w.bonus[q.game];
   if(free)entry.spin.summary={...progress};
  }
  // Same atomic commit as the ledger. Retries and rejected requests never increment.
  const {FieldValue}=require('firebase-admin/firestore'),inc=n=>FieldValue.increment(n);
  const counters={net:inc(delta)};
  if(kind==='spin')counters[q.game]={rounds:inc(1),spent:inc(cost),awards:inc(result.prize),free:inc(Number(free))};
  tx.set(monitor,counters,{merge:true});
  const digest=entryDigest(entry);
  if(kind==='spin'){w.lastDigest??={};w.lastDigest[q.game]=digest;}
  tx.create(request,{actor,uid:target,fingerprint,digest});
  tx.create(entries.doc(id),entry);
  tx.set(wallet,w);
  return {entry};
 });
}
module.exports={execute,score,validate,Invalid,entryDigest};
