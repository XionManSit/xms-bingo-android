'use strict';
const {onRequest}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getDatabase}=require('firebase-admin/database');
const {getFirestore}=require('firebase-admin/firestore');
const {execute,validate,Invalid}=require('./slots');
initializeApp();
const allowedOrigins=['https://localhost','https://xionmansit.github.io'];
// Admin identity comes from the established RTDB configuration, never from the body.
async function identity(token){
 const auth=getAuth(),user=await auth.verifyIdToken(token,true);
 const rtdb=getDatabase();
 const email=(await rtdb.ref('config/admin/email').get()).val();
 const owner=await auth.getUserByEmail(email);
 if(owner.disabled||!owner.emailVerified)throw Error();
 const admin=user.uid===owner.uid&&user.email_verified===true&&user.email===owner.email;
 if(user.uid===owner.uid&&!admin)throw Error();
 return {uid:user.uid,adminUid:owner.uid,admin};
}
async function active(user){
 if(user.disabled||!user.email)throw Error();
 const db=getDatabase();
 const key=user.email.toLowerCase().replace('@','_at_').replaceAll('.',',').replace(/[^a-z0-9_,-]/g,'_');
 const row=(await db.ref('config/emailIndex/'+key).get()).val();
 if(row?.uid!==user.uid||!/^[-_a-zA-Z0-9]{1,40}$/.test(row.username))throw Error();
 const block=(await db.ref('config/blokir/'+row.username).get()).val();
 if(block?.sampai>Date.now())throw Error();
 const profiles=await Promise.all(['users','hosts'].map(async group=>
  (await db.ref('config/'+group+'/'+row.username).get()).val()));
 if(!profiles.some(p=>p?.authUid===user.uid)||profiles.some(p=>p?.nonaktif))throw Error();
}
async function rate(db,uid){
 const ref=db.collection('slotRates155').doc(uid);
 await db.runTransaction(async tx=>{
  const now=Date.now(),data=(await tx.get(ref)).data();
  const current=data&&now-data.start<60000?data:{start:now,count:0};
  if(current.count>=90)throw new Invalid('Batas permintaan tercapai. Tunggu satu menit.');
  current.count++;tx.set(ref,current);
 });
}
exports.slot155=onRequest({region:'asia-southeast1',cors:allowedOrigins,maxInstances:3,timeoutSeconds:20},async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.method!=='POST'||!req.is('application/json')||req.rawBody.length>1024)return res.sendStatus(400);
 const match=/^Bearer (\S+)$/.exec(req.get('Authorization')||'');
 if(!match)return res.sendStatus(401);
 let ctx;
 try{ctx=await identity(match[1]);}catch{return res.sendStatus(401);}
 try{
  const db=getFirestore(),q=req.body;
  validate(ctx,q);
  await rate(db,ctx.uid);
  if(!ctx.admin||q.kind==='grant')await active(await getAuth().getUser(q.uid||ctx.uid));
  if(q.kind==='spin')ctx.paused=(await getDatabase().ref('xms155/config/pause').get()).val()===true;
  return res.json(await execute(db,ctx,q));
 }catch(err){
  if(err instanceof Invalid)return res.status(400).json({error:err.message});
  return res.status(503).json({error:'Layanan tidak tersedia. Periksa riwayat.'});
 }
});
