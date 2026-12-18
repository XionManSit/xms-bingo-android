// Controlled synthetic transactions on a fresh Firestore emulator. No external traffic.
'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {execute}=require('../functions/slots'),{audit}=require('../functions/integrity');
const sdk=require('node:module').createRequire(require.resolve('../functions/slots'));
const projectId='demo-xms-v155';
assert.equal(process.env.GCLOUD_PROJECT,projectId);
assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^127\.0\.0\.1:\d+$/);
const app=sdk('firebase-admin/app').initializeApp({projectId});
const store=sdk('firebase-admin/firestore').getFirestore(app);
const games=['dragon','pharaoh','golden','double','mega'];
const admin={uid:'loadOwner',adminUid:'loadOwner',admin:true};
const actors=Array.from({length:10},(_,i)=>({uid:'loadPlayer'+i,adminUid:admin.uid}));
const sample={invocations:0,attempts:0,reads:0,stagedWrites:0,committedWrites:0,bytes:0,acknowledgedReplays:0};
const latencies=[];
const measured={
 doc:path=>store.doc(path),collection:path=>store.collection(path),
 async runTransaction(fn){
  let writes=0;
  const response=await store.runTransaction(tx=>{
   sample.attempts++;writes=0;
   const wrapper={get(ref){sample.reads++;return tx.get(ref);}};
   for(const method of ['create','set','update','delete']){
    wrapper[method]=(...args)=>{sample.stagedWrites++;writes++;tx[method](...args);return wrapper;};
   }
   return fn(wrapper);
  });
  sample.committedWrites+=writes;
  return response;
 }
};
async function invoke(user,q){
 const t=performance.now();
 sample.invocations++;
 const response=await execute(measured,user,q);
 latencies.push(performance.now()-t);
 sample.bytes+=Buffer.byteLength(JSON.stringify(q))+Buffer.byteLength(JSON.stringify(response));
 return response;
}
(async()=>{
 assert.equal((await store.listCollections()).length,0);
 const started=performance.now();
 const sums=Object.fromEntries(games.map(g=>[g,{rounds:0,spent:0,awards:0,free:0}]));
 let net=0;
 await Promise.all(actors.map(async(player,k)=>{
  const {uid}=player;
  await invoke(admin,{id:randomUUID(),kind:'grant',uid,amount:400});
  for(let i=0;i<25;i++){
   const game=games[(i+k)%5],q={id:randomUUID(),kind:'spin',game};
   const result=await invoke(player,q);
   if(i%5===0){
    assert.deepEqual(await invoke(player,q),result);sample.acknowledgedReplays++;
   }
   if(i<24)await new Promise(r=>setTimeout(r,800));
  }
  await invoke(player,{id:randomUUID(),kind:'return',amount:20});
 }));
 const elapsedMs=Math.round(performance.now()-started);
 const requests=await store.collection('slotRequests155').get();
 assert.equal(requests.size,270);
 for(const player of actors){
  const ref=store.collection('slotWallets155').doc(player.uid);
  const wallet=(await ref.get()).data();
  const entries=(await ref.collection('entries').orderBy('seq').get()).docs.map(d=>d.data());
  const reqs=Object.fromEntries(requests.docs.filter(d=>d.data().uid===player.uid).map(d=>[d.id,d.data()]));
  const result=audit({uid:player.uid,wallet,entries,requests:reqs});
  assert.equal(result.seq,27);assert(result.balance>=0);net+=result.balance;
  for(const entry of entries.filter(e=>e.spin)){
   const t=sums[entry.spin.game];t.rounds++;t.spent+=entry.amount;
   t.awards+=entry.spin.prize;t.free+=Number(entry.spin.free);
  }
 }
 for(const t of Object.values(sums))assert.equal(t.rounds,50);
 const totals=(await store.doc('slotMetrics155/current').get()).data();
 assert.deepEqual(totals,{net,...sums});
 assert.equal(sample.invocations,320);
 assert.equal(sample.committedWrites,270*4);
 latencies.sort((a,b)=>a-b);
 const ms=p=>Math.round(latencies[Math.ceil(latencies.length*p)-1]);
 console.log('PASS ledger load 10 users, 250 spins, 50 replay acknowledgements, 270 entries, all wallet and aggregate audits');
 console.log(JSON.stringify({...sample,elapsedMs,p50ms:ms(.5),p95ms:ms(.95),maxms:ms(1),peakRssKiB:process.resourceUsage().maxRSS}));
 await sdk('firebase-admin/app').deleteApp(app);
})().catch(e=>{console.error(e.name,e.stack.split('\n').filter(s=>s.includes('v155-load.cjs')).slice(0,2));process.exit(1);});
