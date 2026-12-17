// Only runs inside local Firebase Emulator Suite. Never exports IDs or tokens to stdout.
'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {execute}=require('../functions/slots'),{audit}=require('../functions/integrity');
const lib=require('node:module').createRequire(require.resolve('../functions/slots'));
const projectId='demo-xms-v155';
assert.equal(process.env.GCLOUD_PROJECT,projectId);
for(const env of ['FIRESTORE_EMULATOR_HOST','FIREBASE_DATABASE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST']){
 assert.match(process.env[env]||'',/^127\.0\.0\.1:\d+$/);
}
const app=lib('firebase-admin/app').initializeApp({projectId,databaseURL:'https://'+projectId+'-default-rtdb.firebaseio.com'});
const auth=lib('firebase-admin/auth').getAuth(app),rtdb=lib('firebase-admin/database').getDatabase(app);
const store=lib('firebase-admin/firestore').getFirestore(app);
const player={uid:'restorePlayer',adminUid:'restoreAdmin'},admin={uid:player.adminUid,adminUid:player.adminUid,admin:true};
const ref=rtdb.ref('xms138/wallet/'+player.uid);
const points={crown:32,dragon:18,diamond:70,rocket:3},email='restore@example.invalid';
const send=(q,ctx=player)=>execute(store,ctx,q);
const fixed=n=>'413f421b-ba3c-46e5-abb3-dd222cc2ba5'+n;
const grant={kind:'grant',amount:200,id:fixed(1),uid:player.uid};
const spin={kind:'spin',game:'dragon',id:fixed(2)};
const refund={kind:'return',amount:10,id:fixed(3)};
const late={kind:'spin',game:'dragon',id:fixed(4)};
async function check(){
 const user=await auth.getUserByEmail(email);
 assert.equal(user.uid,player.uid);
 assert.equal((await auth.getUser(admin.uid)).email,'operator@example.invalid');
 assert.equal((await rtdb.ref('config/users/restore/authUid').get()).val(),user.uid);
 assert.deepEqual((await ref.get()).val(),points);
 const w=store.collection('slotWallets155').doc(user.uid);
 const entries=(await w.collection('entries').orderBy('seq').get()).docs.map(d=>d.data());
 const wallet=(await w.get()).data();
 const requests=Object.fromEntries((await store.collection('slotRequests155').get()).docs.map(d=>[d.id,d.data()]));
 assert.equal(Object.keys(requests).length,4);
 assert.equal(Object.values(requests).filter(r=>r.cancelled).length,1);
 assert.deepEqual(entries.map(e=>e.kind),['grant','spin','return']);
 assert.equal(entries[0].from,admin.uid);assert.equal(entries[2].to,admin.uid);
 assert.deepEqual(audit({uid:user.uid,wallet,entries,requests}),{seq:3,balance:180+entries[1].spin.prize});
 return entries;
}
(async()=>{
 const start=Date.now();
 if(process.argv[2]==='seed'){
  assert.equal((await auth.listUsers(5)).users.length,0);
  assert.equal((await rtdb.ref().get()).exists(),false);
  assert.equal((await store.listCollections()).length,0);
  await auth.createUser({uid:player.uid,email,password:randomUUID()});
  await auth.createUser({uid:admin.uid,email:'operator@example.invalid',emailVerified:true});
  await ref.set(points);
  await rtdb.ref('config/users/restore').set({authUid:player.uid,email});
  await send(grant,admin);await send(spin);await send(refund);
  await send({kind:'reconcile',id:late.id});
  await check();
  console.log('PASS seed two Auth UIDs, RTDB profile and points, three Firestore entries, one cancellation',Date.now()-start,'ms');
 }else{
  assert.equal(process.argv[2],'verify');
  const entries=await check();
  for(const [i,q] of [grant,spin,refund].entries()){
   assert.deepEqual((await send(q,i?player:admin)).entry,entries[i]);
  }
  assert.deepEqual(await send(late),{cancelled:true});
  assert.deepEqual(await check(),entries);
  assert.equal((await send({...refund,id:randomUUID()})).entry.seq,4);
  assert.deepEqual((await ref.get()).val(),points);
  console.log('PASS restore Auth, RTDB, Firestore, replay, late cancellation, next return and isolation',Date.now()-start,'ms');
 }
 await lib('firebase-admin/app').deleteApp(app);process.exit(0);
})().catch(err=>{console.error(err.name,err.stack.split('\n').filter(x=>x.includes('v155-restore.cjs')).slice(0,2));process.exit(1);});
