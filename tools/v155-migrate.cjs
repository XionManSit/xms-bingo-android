// Load the verified V154 asset set, then reload the same origin and IndexedDB on V155.
// No client auth mocking and no ability to connect to production.
'use strict';
const assert=require('node:assert/strict');
module.exports=async({p,shot,name,email,upgrade,identity,project})=>{
 const sdk=require('node:module').createRequire(require.resolve('../functions/slots'));
 assert.equal(project,'demo-xms-v155');
 for(const key of ['FIREBASE_AUTH_EMULATOR_HOST','FIREBASE_DATABASE_EMULATOR_HOST','FIRESTORE_EMULATOR_HOST']){
  assert.match(process.env[key]||'',/^127\.0\.0\.1:\d+$/);
 }
 const app=sdk('firebase-admin/app').initializeApp({projectId:project,databaseURL:'https://'+project+'-default-rtdb.firebaseio.com'});
 const auth=sdk('firebase-admin/auth').getAuth(app),db=sdk('firebase-admin/database').getDatabase(app);
 const store=sdk('firebase-admin/firestore').getFirestore(app),{execute}=require('../functions/slots');
 try{
  await p.waitForFunction(()=>!window.XMSOnline&&xmsUid()&&getAuthUser()?.username);
  const user=await auth.getUserByEmail(email);
  const uid=await p.evaluate(()=>xmsUid());
  assert(uid===user.uid);
  const old=await db.ref('config/users/'+name).get();
  assert.equal(old.val()?.authUid,uid);
  const points={crown:true,dragon:true},stats={main:16,menang:9,game:{ttt:{main:5,menang:3}}};
  const paths=['xms138/wallet/'+uid,'statistik/'+name];
  await db.ref().update({[paths[0]]:points,[paths[1]]:stats});
  const readLegacy=()=>p.evaluate(paths=>Promise.all(paths.map(path=>xmsApi('GET','/'+path+'.json'))),paths);
  assert.deepEqual(await readLegacy(),[points,stats]);
  await p.evaluate(()=>{if(xmsSuaraAktif())xmsSuaraToggle();});
  assert.equal(await p.evaluate(()=>xmsSuaraAktif()),false);
  await shot('v154-profile');
  const prior=await p.evaluate(()=>getDeviceId());
  assert(prior);
  upgrade();
  await p.reload();await p.locator('#splash').waitFor({state:'hidden',timeout:15500});
  assert.equal(await identity(p),uid);
  assert.equal(await p.evaluate(()=>getDeviceId()),prior);
  assert.equal(await p.evaluate(()=>xmsSuaraAktif()),false);
  assert.deepEqual(await readLegacy(),[points,stats]);
  assert.equal((await db.ref('config/users/'+name).get()).val().authUid,user.uid);
  const context={uid,adminUid:'demoOwner'};
  const wallet=async()=>(await execute(store,context,{kind:'wallet'})).wallet;
  assert.equal((await wallet()).balance,0);
  const q={kind:'grant',id:require('node:crypto').randomUUID(),uid,amount:25};
  const owner={...context,admin:true,uid:context.adminUid};
  await execute(store,owner,q);await execute(store,owner,q);
  assert.equal((await wallet()).balance,25);
  assert.deepEqual(await readLegacy(),[points,stats]);
  await shot('v155-migrated');
  await p.reload();await p.locator('#splash').waitFor({state:'hidden',timeout:15500});
  assert.equal(await identity(p),uid);
  assert.deepEqual(await readLegacy(),[points,stats]);
  assert.equal((await wallet()).seq,1);
  assert.equal((await wallet()).balance,25);
  console.log('PASS V154 registration to V155 reload twice, Firebase UID, profile, role, device ID, mute, statistics and inventory, separate slot 0 -> 25, replay once');
 }finally{await sdk('firebase-admin/app').deleteApp(app);}
};
