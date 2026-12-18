// Actual REST payload on the same RTDB emulator, with one synthetic authenticated player.
'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),fs=require('node:fs');
const projectId='demo-xms-v155',auth=process.env.FIREBASE_AUTH_EMULATOR_HOST,db=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
assert.equal(process.env.GCLOUD_PROJECT,projectId);
for(const host of [auth,db])assert.match(host||'',/^127\.0\.0\.1:\d+$/);
const before=require('node:child_process').execFileSync('git',['show','ad5304299c7383f9321a7b3a34ed38c53e012edc:xms-155.js'],{encoding:'utf8'});
const current=fs.readFileSync(require.resolve('../xms-155.js'),'utf8');
const paths=[before,current].map(s=>s.match(/api\.routes\.rank=[\s\S]*?xmsApi\('GET','(\/statistik\.json[^']*)'\)/)[1]);
assert.deepEqual(paths,['/statistik.json','/statistik.json?orderBy=%22menang%22&limitToLast=50']);
const sdk=require('node:module').createRequire(require.resolve('../functions/slots'));
const app=sdk('firebase-admin/app').initializeApp({projectId,databaseURL:'https://'+projectId+'-default-rtdb.firebaseio.com'});
const rtdb=sdk('firebase-admin/database').getDatabase(app);
const samples=[[],[]],bytes=[0,0];
const sorted=obj=>Object.entries(obj).filter(([,r])=>r.main>0).sort((a,b)=>b[1].menang-a[1].menang||a[1].main-b[1].main).slice(0,15);
(async()=>{
 const stats=rtdb.ref('statistik');
 assert.equal((await stats.get()).exists(),false);
 const rows=Object.fromEntries(Array.from({length:1500},(_,i)=>['qa'+String(i).padStart(4,'0'),
  {main:i+30,menang:i,game:{ttt:{w:Math.floor(i*.2),n:10+i},catur:{w:Math.floor(i*.3),n:15+i}}}]));
 await stats.set(rows);
 const res=await fetch('http://'+auth+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'demo@example.invalid',password:randomUUID(),returnSecureToken:true})});
 const {idToken}=await res.json();assert(idToken);
 for(let round=-1;round<20;round++){
  for(const i of (round%2?[1,0]:[0,1])){
   const u=new URL('http://'+db+paths[i]);assert.equal(u.host,db);
   u.searchParams.set('ns',projectId+'-default-rtdb');u.searchParams.set('auth',idToken);
   const t=performance.now();
   const resp=await fetch(u,{redirect:'error',headers:{'accept-encoding':'identity'}});assert.equal(resp.status,200);
   const body=await resp.text(),ms=performance.now()-t;
   const data=JSON.parse(body);assert.equal(Object.keys(data).length,i?50:1500);
   assert.deepEqual(sorted(data),sorted(rows));
   if(round>=0){samples[i].push(ms);bytes[i]+=Buffer.byteLength(body);}
  }
 }
 for(const i of [0,1]){
  const t=samples[i].sort((a,b)=>a-b),perOpen=bytes[i]/20;
  console.log(JSON.stringify({version:i?'M26':'09g',requests:20,returned:i?50:1500,writes:0,listeners:0,
   bytes:bytes[i],perOpen,p50ms:+t[9].toFixed(2),p95ms:+t[18].toFixed(2),GBper30000Opens:perOpen*30000/1e9}));
 }
 assert(bytes[1]<bytes[0]);
 console.log('PASS same top 15 on 1500 distinct scores, alternating order, excluding warmup');
 await sdk('firebase-admin/app').deleteApp(app);
})().catch(e=>{console.error(e.name,e.stack.split('\n').filter(s=>s.includes('v155-firebase-usage.cjs')).slice(0,2));process.exit(1);});
