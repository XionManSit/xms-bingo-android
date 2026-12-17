'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {execute,score,Invalid}=require('../functions/slots');
const serverRequire=require('node:module').createRequire(require.resolve('../functions/slots'));
const {initializeApp}=serverRequire('firebase-admin/app');
const {getFirestore}=serverRequire('firebase-admin/firestore');
const host=process.env.FIRESTORE_EMULATOR_HOST;
assert.match(host||'',/^127\.0\.0\.1:\d+$/);
const projectId='demo-xms-v155',db=getFirestore(initializeApp({projectId}));
const player={uid:'p'+randomUUID(),adminUid:'owner'},admin={uid:'owner',adminUid:'owner',admin:true};
const spin=()=>({kind:'spin',game:'dragon',id:randomUUID()});
const grant=amount=>({id:randomUUID(),kind:'grant',uid:player.uid,amount});
const back=amount=>({id:randomUUID(),kind:'return',amount});
const send=(q,ctx=player)=>execute(db,ctx,q);
const wallet=async()=> (await send({kind:'wallet'})).wallet;
const denied=(q,ctx)=>assert.rejects(send(q,ctx),Invalid);
(async()=>{
 const test=score([0,1,1,3,2, 4,4,4,4,1, 3,0,3,0,3]);
 assert.deepEqual(test.lines,[0,2]);assert.equal(test.freeAward,3);assert.equal(test.prize,90);
 assert.equal((await wallet()).balance,0);
 await denied(spin());await denied(back(1));await denied(grant(1));await denied({...back(2),uid:'other'});
 await denied({...spin(),result:5});await denied(grant(-1),admin);await denied(grant(2**53),admin);
 await denied({kind:'inspect',uid:'other'});
 const q=grant(100);
 const results=await Promise.all([send(q,admin),send(q,admin)]);
 assert.deepEqual(results[0],results[1]);
 await denied({...q,amount:50},admin);
 await denied(grant(1_000_000_000),admin);
 const refund=await send(back(10));assert.equal(refund.entry.to,'owner');
 assert.equal((await wallet()).balance,90);
 const s=spin(),plays=await Promise.all([send(s),send(s)]);
 assert.deepEqual(plays[0],plays[1]);
 assert.deepEqual(await send({kind:'reconcile',id:s.id}),plays[0]);
 const late=spin();await send({kind:'reconcile',id:late.id});assert((await send(late)).cancelled);
 const w=await wallet();assert.equal(w.seq,3);assert.equal(w.balance,80+plays[0].entry.spin.prize);
 const races=await Promise.allSettled([send(back(w.balance)),send(back(w.balance))]);
 assert.equal(races.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await wallet()).balance,0);
 const list=(await send({kind:'history'})).entries.reverse();
 assert.equal(list.length,4);
 let total=0;
 for(const [i,x] of list.entries()){
  assert.equal(x.seq,i+1);assert.equal(x.before,total);total+=x.delta;assert.equal(x.after,total);
 }
 assert.equal(total,0);
 assert.deepEqual(list,(await send({kind:'inspect',uid:player.uid},admin)).entries.reverse());
 const {audit}=require('../functions/integrity');
 const requests={};
 for(const entry of list)requests[entry.id]=(await db.collection('slotRequests155').doc(entry.id).get()).data();
 const snapshot=JSON.parse(JSON.stringify({uid:player.uid,entries:list,wallet:await wallet(),requests}));
 assert.deepEqual(audit(snapshot),{seq:4,balance:0});
 const copy=db.collection('restoreTest155').doc(player.uid),batch=db.batch();
 batch.create(copy,snapshot.wallet);
 for(const r of snapshot.entries){
  batch.create(copy.collection('entries').doc(r.id),r);
  batch.create(copy.collection('requests').doc(r.id),snapshot.requests[r.id]);
 }
 await batch.commit();
 const restored={uid:player.uid,wallet:(await copy.get()).data(),
  entries:(await copy.collection('entries').orderBy('seq').get()).docs.map(d=>d.data()),
  requests:Object.fromEntries((await copy.collection('requests').get()).docs.map(d=>[d.id,d.data()]))};
 assert.deepEqual(restored,snapshot);audit(restored);
 restored.entries[1].after++;
 assert.throws(()=>audit(restored),/balance/);
 console.log('PASS synthetic wallet restore + detection of inconsistent balance');
 const deduct={kind:'deduct',uid:player.uid,amount:45,id:randomUUID()};
 await denied(deduct);await denied(deduct,admin);
 await send(grant(70),admin);
 const [d1,d2]=await Promise.all([send(deduct,admin),send(deduct,admin)]);
 assert.deepEqual(d1,d2);assert.equal(d1.entry.after,25);
 await denied({...deduct,id:randomUUID()},admin);
 const final=(await send({kind:'history'})).entries.reverse();
 for(const e of final.slice(-2))requests[e.id]=(await db.collection('slotRequests155').doc(e.id).get()).data();
 assert.deepEqual(audit({uid:player.uid,entries:final,wallet:await wallet(),requests}),{seq:6,balance:25});
 console.log('PASS admin deduction, concurrent replay, overdraw and reconciliation');
 await denied({kind:'monitor'});
 const {stats}=await send({kind:'monitor'},admin);
 assert.equal(stats.net,25);assert.equal(stats.dragon.rounds,1);
 assert.equal(stats.dragon.spent,10);assert.equal(stats.dragon.awards,plays[0].entry.spin.prize);
 console.log('PASS admin-only actual return counters, idempotent, balance delta +25');
 const t={uid:'t'+randomUUID(),adminUid:'owner'};
 const book=db.collection('slotWallets155').doc(t.uid);
 await book.set({balance:0,seq:0,free:{dragon:2},distributed:0,returned:0,bonus:{dragon:{count:1,prize:25}}});
 const turn=spin(),a=await send(turn,t),recovered=await send({kind:'reconcile',id:turn.id},t);
 assert.deepEqual(a,recovered);assert.equal(a.entry.amount,0);
 const b=(await send({kind:'wallet'},t)).wallet;
 assert.equal(b.free.dragon,1+a.entry.spin.freeAward);
 assert.deepEqual(b.bonus.dragon,{count:2,prize:25+a.entry.spin.prize});
 assert.deepEqual(b.bonus.dragon,recovered.entry.spin.summary);
 assert.equal((await send({kind:'monitor'},admin)).stats.dragon.free,1);
 console.log('PASS server bonus progress after reconnect, no replay, one free round recorded');
 const endpoint='http://'+host+'/v1/projects/'+projectId+'/databases/(default)/documents/slotWallets155/'+player.uid;
 for(const method of ['GET','PATCH']){
  const r=await fetch(endpoint,{method,...(method==='PATCH'?{body:'{"fields":{}}',headers:{'content-type':'application/json'}}:{})});
  assert.equal(r.status,403);
 }
 console.log('PASS Firestore emulator: score, roles, zero, grant, return, spin, idempotency, recovery, concurrency, ledger, client denied');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.terminate());
