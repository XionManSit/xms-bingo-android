// Equal workload, alternating order. Only the authenticated guard reads are timed.
'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const auth=process.env.FIREBASE_AUTH_EMULATOR_HOST,db=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const projectId='demo-xms-v155';assert.equal(process.env.GCLOUD_PROJECT,projectId);
for(const host of [auth,db])assert.match(host||'',/^127\.0\.0\.1:\d+$/);
const sdk=require('node:module').createRequire(require.resolve('../functions/slots'));
const app=sdk('firebase-admin/app').initializeApp({projectId,databaseURL:'https://'+projectId+'-default-rtdb.firebaseio.com'});
const rtdb=sdk('firebase-admin/database').getDatabase(app);
(async()=>{
 const addr='cost@example.invalid';
 const response=await fetch('http://'+auth+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{
  method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({email:addr,password:randomUUID(),returnSecureToken:true})});
 const {idToken,localId}=await response.json();assert(idToken&&localId);
 const user='config/emailIndex/cost_at_example,invalid',policy='xms155/update';
 const fixture={[user]:{uid:localId,username:'cost'},[policy]:{minCode:15501,id:randomUUID(),time:Date.now(),seq:1}};
 assert.equal((await rtdb.ref().get()).exists(),false);
 await rtdb.ref().update(fixture);
 async function read(path){
  const url=new URL('http://'+db+'/'+path+'.json');
  url.searchParams.set('ns',projectId+'-default-rtdb');url.searchParams.set('auth',idToken);
  const resp=await fetch(url,{redirect:'error',headers:{'accept-encoding':'identity'}});
  assert.equal(resp.status,200);
  const body=await resp.text();assert.deepEqual(JSON.parse(body),fixture[path]);
  return Buffer.byteLength(body);
 }
 const samples=[[],[]],bytes=[0,0];
 for(let n=-1;n<30;n++){
  for(const i of (n%2?[1,0]:[0,1])){
   const t=performance.now();
   const sizes=await Promise.all((i?[user,policy]:[user]).map(read));
   if(n>=0){samples[i].push(performance.now()-t);bytes[i]+=sizes.reduce((a,b)=>a+b);}
  }
 }
 for(const i of [0,1]){
  const lat=samples[i].sort((a,b)=>a-b);
  console.log('Guard',JSON.stringify({policy:!!i,checks:30,requests:30*(1+i),writes:0,listeners:0,
   bytesPerCheck:bytes[i]/30,p50ms:+lat[14].toFixed(2),p95ms:+lat[28].toFixed(2)}));
 }
 console.log('PASS policy read and identical identity, parallel reads, 30 checks each excluding warmup');
 await sdk('firebase-admin/app').deleteApp(app);
})().catch(e=>{console.error(e.name,e.stack.split('\n').filter(s=>s.includes('v155-policy-usage.cjs')).slice(0,2));process.exit(1);});
