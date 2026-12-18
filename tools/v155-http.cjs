// Only local demo emulators. Run tests serially after the older RTDB suite.
'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const projectId='demo-xms-v155';
for(const name of ['FIREBASE_AUTH_EMULATOR_HOST','FIREBASE_DATABASE_EMULATOR_HOST','FIRESTORE_EMULATOR_HOST']){
 assert.match(process.env[name]||'',/^127\.0\.0\.1:\d+$/);
}
assert.equal(process.env.GCLOUD_PROJECT,projectId);
process.env.FIREBASE_CONFIG=JSON.stringify({projectId,databaseURL:'https://'+projectId+'.firebaseio.com'});
const serverRequire=require('node:module').createRequire(require.resolve('../functions/slots'));
const {slot155}=require('../functions');
const express=serverRequire('express'),app=express();
const {getAuth}=serverRequire('firebase-admin/auth'),{getDatabase}=serverRequire('firebase-admin/database');
const {getFirestore}=serverRequire('firebase-admin/firestore');
app.use(express.json({verify(req,res,buf){req.rawBody=buf;}}));
app.post('/slot155',slot155);
app.post('/xms138Ranked',require('../functions').xms138Ranked);
async function login(email,password){
 const response=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})
 });
 const {idToken}=await response.json();assert.ok(idToken);
 return idToken;
}
async function fixture(name){
 const email=name+'@example.invalid',password=randomUUID();
 const user=await getAuth().createUser({email,password,emailVerified:true});
 const idToken=await login(email,password);
 const uid=user.uid;
 await getDatabase().ref('config').update({
  ['users/'+name]:{authUid:uid,email},
  ['emailIndex/'+name+'_at_example,invalid']:{username:name,uid}
 });
 return {uid,token:idToken,email,renew:async()=>({uid,token:await login(email,password)})};
}
const listener=app.listen(0,'127.0.0.1',async()=>{
 try{
  const admin=await fixture('owner'),p=await fixture('player'),other=await fixture('other');
  await getDatabase().ref('config/admin/email').set(admin.email);
  const url='http://127.0.0.1:'+listener.address().port+'/slot155';
  let calls=0,bytes=0;const latencies=[];
  async function send(actor,q,status=200){
   const start=performance.now(),body=JSON.stringify(q);
   const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(actor?{Authorization:'Bearer '+actor.token}:{})},body});
   const answer=await r.text();
   calls++;bytes+=Buffer.byteLength(answer)+Buffer.byteLength(body);latencies.push(performance.now()-start);
   assert.equal(r.status,status,'Unexpected '+q.kind+' HTTP '+r.status);
   if(status===200)return JSON.parse(answer);
  }
  if(process.argv.includes('--update')){
   const gate=getDatabase().ref('xms155/update');
   const check=async(route,code,status)=>{
    const r=await fetch(url.replace('slot155',route),{method:'POST',headers:{'Content-Type':'application/json',
     Authorization:'Bearer '+p.token,...(code?{'X-XMS-Version':code}:{})},body:JSON.stringify({kind:'wallet'})});
    assert.equal(r.status,status);
   };
   await gate.set({minCode:15502});
   for(const route of ['slot155','xms138Ranked'])for(const code of ['15501','15502','999999'])await check(route,code,426);
   await gate.set({minCode:15501});
   await check('slot155',null,426);await check('slot155','15401',426);await check('slot155','15501',200);
   await gate.set({minCode:-1});await check('slot155','15501',503);
   await gate.set({minCode:0});await check('slot155',null,200);
   console.log('PASS HTTP 426 for outdated builds or unsupported version, current version, malformed config and rollback');
   return;
  }
  if(process.argv.includes('--sessions')){
   await require('./v155-sessions.cjs')({url,admin,first:p,other,send,store:getFirestore()});
   return;
  }
  if(process.argv.includes('--ranked'))await require('./v155-ranked.cjs')({
   url:url.replace('slot155','xms138Ranked'),a:p,b:other,admin,fixture,db:getDatabase(),store:getFirestore()
  });
  const wallet={kind:'wallet'},grant={kind:'grant',id:randomUUID(),uid:p.uid,amount:100};
  await send(null,wallet,401);await send({token:'invalid'},wallet,401);
  assert.equal((await send(p,wallet)).wallet.balance,0);
  const search={kind:'directory',term:'pla',after:''};
  await send(p,search,400);
  const list=(await send(admin,search)).accounts;
  assert.deepEqual(list,[{uid:p.uid,username:'player',balance:0,disabled:false}]);
  assert.deepEqual((await send(admin,{...search,term:p.email})).accounts,list);
  await send(admin,{...search,term:'../'},400);
  for(let i=0;i<13;i++)await getDatabase().ref('config/users/test'+(10+i)).set({authUid:'fake'+i});
  const pg=await send(admin,{...search,term:'test'});
  assert.equal(pg.accounts.length,12);
  const pg2=await send(admin,{...search,term:'test',after:pg.after});
  assert.equal(pg2.accounts.length,1);assert(!pg.accounts.some(x=>x.uid===pg2.accounts[0].uid));
  await send(p,grant,400);
  await send(admin,grant);await send(admin,grant);
  assert.equal((await send(p,wallet)).wallet.balance,100);
  await send(other,{kind:'inspect',uid:p.uid},400);
  const ret={kind:'return',id:randomUUID(),amount:20};
  await send(p,{...ret,uid:other.uid},400);
  assert.equal((await send(p,ret)).entry.to,admin.uid);
  await getDatabase().ref('xms155/config/pause').set(true);
  const spin={kind:'spin',game:'mega',id:randomUUID()};
  await send(p,spin,400);
  await getDatabase().ref('xms155/config/pause').set(false);
  const control={kind:'control',id:randomUUID(),game:'mega',paused:true};
  await send(p,control,400);
  await send(p,{kind:'accounts',after:''},400);
  await send(admin,control);
  await send(p,spin,400);
  const page=await send(admin,{kind:'accounts',after:''});
  assert.equal(page.disabled.mega,true);
  assert.equal(page.accounts.find(a=>a.uid===p.uid).balance,80);
  await send(admin,{...control,id:randomUUID(),paused:false});
  await send(admin,control); // An old acknowledgement cannot reactivate a pause.
  const result=await send(p,spin);
  assert.equal(result.entry.spin.symbols.length,30);
  assert.deepEqual(await send(p,{kind:'reconcile',id:spin.id}),result);
  assert.equal((await send(admin,{kind:'inspect',uid:p.uid})).entries.length,3);
  await getFirestore().collection('slotRates155').doc(p.uid).set({start:Date.now(),count:90});
  await send(p,wallet,400);
  await send(p,wallet,400);
  const alerts=(await send(admin,{kind:'audit'})).events.filter(e=>e.kind==='rate'&&e.actor===p.uid);
  assert.equal(alerts.length,1);
  const victim=await fixture('sessiontest');
  const revoke={kind:'revoke',uid:victim.uid,id:randomUUID()};
  await send(victim,revoke,400);
  await send(victim,{kind:'audit'},400);
  await send(admin,{...revoke,uid:admin.uid},400);
  await send(victim,wallet);
  await new Promise(resolve=>setTimeout(resolve,1200));
  const dropped=await send(admin,revoke);
  assert.equal(dropped.entry.status,'confirmed');
  assert.deepEqual(await send(admin,revoke),dropped);
  assert.deepEqual(await send(admin,{kind:'reconcile',id:revoke.id}),dropped);
  assert.equal((await send(admin,{kind:'audit'})).events.filter(e=>e.id===dropped.entry.id).length,1);
  await send(victim,wallet,401);
  console.log('PASS admin-only revoke, old auth token denied, single audit, rate alert without automatic block');
  await getAuth().updateUser(other.uid,{disabled:true});
  await send(other,wallet,401);
  if(process.argv.includes('--browser'))await require('./v155-wallet-browser.cjs')({url,fixture,admin,send});
  latencies.sort((a,b)=>a-b);
  console.log('PASS localhost Auth, HTTP handler, roles, pause, rate limit, disabled. Requests',calls,'body bytes',bytes,'median ms',Math.round(latencies[Math.floor(calls/2)]));
 }catch(e){console.error(e.name,e.message.slice(0,160));process.exitCode=1;}
 finally{
  listener.close();
  await serverRequire('firebase-admin/app').deleteApp(serverRequire('firebase-admin/app').getApp());
 }
});
