'use strict';
const {randomInt,createHash}=require('node:crypto');
const games=['dragon','pharaoh','golden','double','mega'];
const MAX=1_000_000_000;
class Invalid extends Error{}
function check(ok,msg='Permintaan tidak valid.'){if(!ok)throw new Invalid(msg);}
function uid(s){return typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s)&&!/^__.*__$/.test(s);}
function amount(n){return Number.isSafeInteger(n)&&n>=0&&n<=MAX;}
function draw(){
 // 3 independent horizontal paylines. 0 wild, 4 scatter.
 return Array.from({length:15},()=>{
  const x=randomInt(100);
  return x<5?0:x<39?1:x<69?2:x<95?3:4;
 });
}
function score(symbols){
 let prize=0,lines=[];
 for(let i=0;i<3;i++){
  const row=symbols.slice(i*5,i*5+5),first=row.find(x=>x!==0);
  // A scatter ends the line but a leading run of Wild still pays.
  const target=first===4?0:(first??0);
  let n=0;
  while(n<5&&(row[n]===target||row[n]===0))n++;
  if(n>=3){lines.push(i);prize+=[0,0,0,10,25,60][n];}
 }
 const count=symbols.filter(x=>x===4).length;
 return {symbols,lines,prize:prize+(count>=4?20:0),freeAward:count>=3?3:0};
}
const hash=s=>createHash('sha256').update(s).digest('hex');
const schema={spin:['id','game'],grant:['id','uid','amount'],return:['id','amount'],
 reconcile:['id'],wallet:[],history:[],inspect:['uid'],control:['id','game','paused'],accounts:['after']};
function validate(ctx,q){
 check(uid(ctx.uid)&&uid(ctx.adminUid)&&q&&Object.getPrototypeOf(q)===Object.prototype);
 check(typeof q.kind==='string'&&Object.hasOwn(schema,q.kind));
 const fields=schema[q.kind];
 check(Object.keys(q).length===fields.length+1&&fields.every(k=>Object.hasOwn(q,k)));
 if(fields.includes('id'))check(typeof q.id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(q.id));
 if(fields.includes('uid'))check(ctx.admin===true&&ctx.uid===ctx.adminUid&&uid(q.uid)&&q.uid!==ctx.uid);
 if(fields.includes('amount'))check(amount(q.amount)&&q.amount>0);
 if(fields.includes('game'))check(games.includes(q.game));
 if(['control','accounts'].includes(q.kind))check(ctx.admin===true&&ctx.uid===ctx.adminUid);
 if(q.kind==='control')check(typeof q.paused==='boolean');
 if(q.kind==='accounts')check(q.after===''||uid(q.after));
 if(['spin','return'].includes(q.kind))check(ctx.uid!==ctx.adminUid);
}
const zero=()=>({balance:0,seq:0,free:{},distributed:0,returned:0});
function verifyWallet(w){
 check([w.balance,w.seq,w.distributed,w.returned].every(amount)&&w.free&&
  Object.entries(w.free).every(([g,n])=>games.includes(g)&&amount(n)),'Ledger harus diperiksa.');
}
async function execute(db,ctx,q){
 validate(ctx,q);
 const actor=ctx.uid,target=q.uid||actor,kind=q.kind;
 const wallet=db.collection('slotWallets155').doc(target);
 const entries=wallet.collection('entries');
 const settings=db.doc('slotControl155/current');
 if(kind==='accounts'){
  const {FieldPath}=require('firebase-admin/firestore');
  let page=db.collection('slotWallets155').orderBy(FieldPath.documentId());
  if(q.after)page=page.startAfter(q.after);
  const [rows,control]=await Promise.all([page.limit(26).get(),settings.get()]);
  return {accounts:rows.docs.slice(0,25).map(d=>({uid:d.id,balance:d.get('balance')})),
   after:rows.size>25?rows.docs[24].id:null,disabled:control.data()?.disabled||{}};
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
 const result=kind==='spin'?score(draw()):null;
 return db.runTransaction(async tx=>{
  const prior=(await tx.get(request)).data();
  if(prior){
   check(prior.actor===actor);
   if(prior.cancelled)return {cancelled:true};
   check(kind==='reconcile'||prior.fingerprint===fingerprint,'ID sudah digunakan.');
   if(prior.control)return {entry:prior.control};
   const entry=(await tx.get(db.collection('slotWallets155').doc(prior.uid).collection('entries').doc(id))).data();
   check(entry?.actor===actor&&entry.id===id);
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
  check(before>=cost&&!(kind==='return'&&before<q.amount),'Koin simulasi tidak cukup.');
  const delta=kind==='spin'?result.prize-cost:kind==='grant'?q.amount:-q.amount;
  w.balance+=delta;w.seq++;
  if(kind==='grant')w.distributed+=q.amount;
  if(kind==='return')w.returned+=q.amount;
  if(kind==='spin')w.free[q.game]=(w.free[q.game]||0)+result.freeAward-Number(free);
  verifyWallet(w);
  const entry={id,uid:target,actor,kind,amount:kind==='spin'?cost:q.amount,delta,before,after:w.balance,
   seq:w.seq,time,status:'confirmed',from:kind==='grant'?actor:target,
   to:kind==='grant'?target:kind==='return'?ctx.adminUid:'slot-engine',
   spin:kind==='spin'?{id,game:q.game,free,remaining:w.free[q.game],...result}:null};
  tx.create(request,{actor,uid:target,fingerprint});
  tx.create(entries.doc(id),entry);
  tx.set(wallet,w);
  return {entry};
 });
}
module.exports={execute,score,validate,Invalid};
