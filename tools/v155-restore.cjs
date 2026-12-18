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
const {ranked}=require('../functions/ranked');
const policy={minCode:15501,id:fixed(5),seq:1,time:1234567890000};
const auditRow={...policy,actor:admin.uid};
const one={uid:player.uid,name:'restore'},two={uid:'secondPlayer',name:'second'};
const create={op:'create',request:fixed(6),game:'ttt'};
async function match(seed){
 const {id,room}=await ranked(store,one,create);
 if(seed){
  await ranked(store,two,{op:'join',id});
  for(const [version,i] of [0,3,1,4,2].entries()){
   await ranked(store,version%2?two:one,{op:'move',version,i,id});
  }
 }else{
  assert.equal(room.status,'done');
  assert.equal((await auth.getUser(two.uid)).email,'second@example.invalid');
  assert.deepEqual(room.moves,[0,3,1,4,2]);
  await ranked(store,one,{op:'move',version:4,i:2,id});
  const {rows}=await ranked(store,two,{op:'top',game:'ttt'});
  assert.equal(rows.length,2);assert.equal(rows[0].name,one.name);
  assert.equal(rows[0].wins,1);assert(rows.every(r=>r.played===1));
  const results=await store.collection('verifiedResults155').get();
  assert.equal(results.size,1);assert.equal(results.docs[0].id,id);
  assert.equal(results.docs[0].data().winner,'X');
  console.log('PASS restore verified match, create ID, final move replay, unique result and standings');
 }
}
async function check(){
 assert.deepEqual((await rtdb.ref('xms155/update').get()).val(),policy);
 assert.deepEqual((await rtdb.ref('xms155/updateAudit/'+policy.id).get()).val(),auditRow);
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
  await auth.createUser({uid:two.uid,email:'second@example.invalid'});
  await rtdb.ref().update({'xms155/update':policy,['xms155/updateAudit/'+policy.id]:auditRow});
  await match(true);
  await ref.set(points);
  await rtdb.ref('config/users/restore').set({authUid:player.uid,email});
  await send(grant,admin);await send(spin);await send(refund);
  await send({kind:'reconcile',id:late.id});
  await check();
  console.log('PASS seed three Auth UIDs, update policy and audit, verified match, RTDB profile and points, three Firestore entries, one cancellation',Date.now()-start,'ms');
 }else{
  assert.equal(process.argv[2],'verify');
  const entries=await check();await match(false);
  for(const [i,q] of [grant,spin,refund].entries()){
   assert.deepEqual((await send(q,i?player:admin)).entry,entries[i]);
  }
  assert.deepEqual(await send(late),{cancelled:true});
  assert.deepEqual(await check(),entries);
  assert.equal((await send({...refund,id:randomUUID()})).entry.seq,4);
  assert.deepEqual((await ref.get()).val(),points);
  console.log('PASS restore policy and audit, Auth, RTDB, Firestore, replay, late cancellation, next return and isolation',Date.now()-start,'ms');
 }
 await lib('firebase-admin/app').deleteApp(app);process.exit(0);
})().catch(err=>{console.error(err.name,err.stack.split('\n').filter(x=>x.includes('v155-restore.cjs')).slice(0,2));process.exit(1);});
