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
// RTDB keys are indexed. Fetch one page of public-facing fields, never profile secrets.
async function directory(db,ctx,q){
 const r=getDatabase().ref('config');
 let term=q.term.toLowerCase(),emailUid;
 const email=term.includes('@');
 if(email){
  let user;
  try{user=await getAuth().getUserByEmail(term);}catch(e){
   if(e.code==='auth/user-not-found')return {accounts:[],after:null};
   throw e;
  }
  emailUid=user.uid;
  const key=term.replace('@','_at_').replaceAll('.',',').replace(/[^a-z0-9_,-]/g,'_');
  const idx=(await r.child('emailIndex/'+key).get()).val();
  if(idx?.uid!==emailUid||!/^[-_a-z0-9]{1,40}$/i.test(idx.username))return {accounts:[],after:null};
  term=idx.username;
 }
 let query=r.child('users').orderByKey();
 if(email)query=query.equalTo(term);
 else {
  if(q.after)query=query.startAfter(q.after);
  else if(term)query=query.startAt(term);
  if(term)query=query.endAt(term+'');
 }
 const snapshot=await query.limitToFirst(13).get(),rows=[];
 snapshot.forEach(doc=>{rows.push([doc.key,doc.val()]);});
 const selected=rows.slice(0,12).filter(([,p])=>p&&/^[a-zA-Z0-9_-]{1,128}$/.test(p.authUid||'')&&
  p.authUid!==ctx.uid&&(!emailUid||emailUid===p.authUid));
 const accounts=await Promise.all(selected.map(async([username,p])=>{
  const uid=p.authUid;
  const [wallet,blocked]=await Promise.all([db.collection('slotWallets155').doc(uid).get(),r.child('blokir/'+username).get()]);
  return {username,uid,balance:wallet.get('balance')??0,disabled:!!p.nonaktif||blocked.child('sampai').val()>Date.now()};
 }));
 return {accounts,after:rows.length>12?rows[11][0]:null};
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
 return row.username;
}
async function rate(db,uid,ranked=false){
 const ref=db.collection(ranked?'verifiedRates155':'slotRates155').doc(uid);
 const allowed=await db.runTransaction(async tx=>{
  const now=Date.now(),data=(await tx.get(ref)).data();
  const current=data&&now-data.start<60000?data:{start:now,count:0};
  if(current.count>=90){
   if(!current.warned){
    tx.update(ref,{warned:true});
    tx.create(db.collection('slotAudit155').doc(),{actor:uid,kind:'rate',time:now,status:'review'});
   }
   return false;
  }
  current.count++;tx.set(ref,current);return true;
 });
 if(!allowed)throw new Invalid('Batas permintaan tercapai. Tunggu satu menit.');
}
const protectedEndpoint=handler=>onRequest({region:'asia-southeast1',cors:allowedOrigins,maxInstances:3,timeoutSeconds:20},async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.method!=='POST'||!req.is('application/json')||req.rawBody.length>1024)return res.sendStatus(400);
 // Disabled outside isolated emulators until hosting and attestation are approved.
 const local=process.env.GCLOUD_PROJECT==='demo-xms-v155'&&
  ['FIRESTORE_EMULATOR_HOST','FIREBASE_DATABASE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST'].every(k=>/^127\.0\.0\.1:\d+$/.test(process.env[k]||''));
 if(!local){
  if(process.env.XMS155_APPROVED!=='yes')return res.sendStatus(503);
  try{await require('firebase-admin/app-check').getAppCheck().verifyToken(req.get('X-Firebase-AppCheck')||'');}
  catch{return res.sendStatus(403);}
 }
 const match=/^Bearer (\S+)$/.exec(req.get('Authorization')||'');
 if(!match)return res.sendStatus(401);
 let ctx;
 try{ctx=await identity(match[1]);}catch{return res.sendStatus(401);}
 try{
  // This is a compatibility check, not identity or binary attestation.
  // Only approved builds are accepted while enforcement is enabled.
  const policy=(await getDatabase().ref('xms155/update').get()).val();
  if(policy!==null){
   const {minCode}=policy;
   if(!Number.isInteger(minCode)||minCode<0||minCode>2100000000)return res.sendStatus(503);
   if(minCode>0&&(req.get('X-XMS-Version')!=='15501'||minCode>15501)){
    return res.status(426).json({error:'Pembaruan wajib. Periksa versi aplikasi.'});
   }
  }
  return await handler(ctx,req,res);
 }catch(err){
  if(err instanceof Invalid)return res.status(400).json({error:err.message});
  return res.status(503).json({error:'Layanan tidak tersedia. Periksa riwayat.'});
 }
});

exports.slot155=protectedEndpoint(async(ctx,req,res)=>{
  const db=getFirestore(),q=req.body;
  validate(ctx,q);
  await rate(db,ctx.uid);
  if(q.kind==='revoke'){
   await getAuth().getUser(q.uid);
   ctx.revoke=uid=>getAuth().revokeRefreshTokens(uid);
  }
  if(q.kind==='directory')return res.json(await directory(db,ctx,q));
  if(!ctx.admin||['grant','deduct'].includes(q.kind))await active(await getAuth().getUser(q.uid||ctx.uid));
  if(q.kind==='spin')ctx.paused=(await getDatabase().ref('xms155/config/pause').get()).val()===true;
  return res.json(await execute(db,ctx,q));
});
const verified=require('./ranked');
exports.xms138Ranked=protectedEndpoint(async(ctx,req,res)=>{
 if(ctx.admin||!req.body||Object.keys(req.body).length!==1)throw new Invalid('Akses pemain diperlukan.');
 const q=req.body.data,db=getFirestore();
 verified.validate(q);
 await rate(db,ctx.uid,true);
 const root=getDatabase();
 const [name,enabled,pause]=await Promise.all([active(await getAuth().getUser(ctx.uid)),
  root.ref('xms138/serverConfig/ranked').get(),root.ref('xms155/config/pause').get()]);
 if(enabled.val()!==true||pause.val()===true)throw new Invalid('Pertandingan terverifikasi sedang ditutup.');
 const result=await verified.ranked(db,{uid:ctx.uid,name},q);
 return res.json({result});
});
