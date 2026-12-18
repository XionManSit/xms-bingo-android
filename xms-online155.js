// Keep authorization in Firebase Rules / server. A restored profile alone never unlocks playback.
(()=>{
'use strict';
const page=document.documentElement.dataset.ui;
const protectedPages=['bingo75','multi','papan','admin'];
if(page!=='index'){
 let valid=false;
 try{
  valid=parent!==window && parent.document.getElementById('frame-'+page)?.contentWindow===window &&
   (page==='landing'||parent.XMSOnline?.allowed(page));
 }catch{}
 if(!valid){
  document.documentElement.hidden=true;
  window.stop();
  location.replace('index.html');
 }
 return;
}
let interrupted=null,ticket,generation=0,epoch=0,timer,busy,failures=0;
const landing=()=>document.getElementById('frame-landing')?.contentWindow;
const profile=()=>window.getAuthUser?.()?.username;
function allowed(route){
 return !!ticket && navigator.onLine && !document.hidden && Date.now()<ticket.until &&
  ticket.uid===window.xmsUid?.() && ticket.name===profile() && (route!=='admin'||ticket.admin);
}
const {versionCode:build,versionName}=window.XMS_BUILD;
function requireUpdate(minCode){
 lock();
 const {el,button}=window.XMS155;
 const modal=el('dialog','u-dialog'),body=el('section','u-body'),notes=el('p');
 modal.id='force155';modal.setAttribute('aria-label','Pembaruan wajib');
 notes.setAttribute('role','status');
 const owner=xmsUid();
 const update=button('Perbarui aplikasi',async()=>{
  notes.textContent='Memeriksa rilis resmi…';
  const plugin=window.Capacitor?.Plugins?.XmsUpdater;
  try{
   if(!plugin){
    await navigator.serviceWorker?.getRegistration().then(reg=>reg?.update());
    notes.textContent='Muat ulang setelah versi web baru tersedia. Untuk APK, gunakan rilis resmi.';
    return;
   }
   const offer=await plugin.checkUpdate({manual:true});
   if(!modal.open||xmsUid()!==owner||!navigator.onLine)return;
   if(offer.status!=='available'||!Number.isSafeInteger(offer.versionCode)||offer.versionCode<minCode){
    notes.textContent='Versi yang diperlukan belum tersedia. Hubungi admin atau periksa lagi nanti.';return;
   }
   notes.textContent='Konfirmasikan pembaruan di Android.';
   await plugin.downloadUpdate();
  }catch{notes.textContent='Pembaruan belum berhasil. Periksa jaringan, lalu coba lagi.';}
 },'gold');
 body.append(el('h2','','Pembaruan wajib'),el('p','','Versi terpasang '+versionName+' ('+build+'). Untuk bermain, gunakan versi dengan kode minimal '+minCode+'.'),
  notes,update,button('Periksa lagi',changed),button('Keluar akun',async()=>{
   modal.close();await window.keluarAkunShell();await changed();
  }));
 modal.append(body);modal.addEventListener('cancel',e=>e.preventDefault());
 modal.addEventListener('close',()=>modal.remove(),{once:true});
 document.body.append(modal);modal.showModal();
}
function lock(reason){
 document.getElementById('force155')?.remove();
 ++generation;++epoch;clearTimeout(timer);busy=null;
 const was=ticket;ticket=null;document.documentElement.removeAttribute('data-online');
 if(was){
  const view=window.xmsViewAktif;
  if(['bingo75','multi','papan'].includes(view)){
   const ref=window.frameWindow('frame-'+view)?.xms134Room?.();
   if(ref?.code&&window.XMSRoom.valid(ref.code,ref.game))interrupted={...ref,uid:was.uid,name:was.name};
  }
  if(!profile()||window.xmsUid?.()!==was.uid)interrupted=null;
  document.querySelector('#resume155')?.remove();
  window.dispatchEvent(new Event('xms-pause'));
  for(const doc of [document,landing()?.document])doc?.querySelectorAll('dialog.u-dialog[open]').forEach(v=>v.close());
  // Remove account-specific dialogs as soon as verification is lost.
  window.XMS138?.close();
  window.XMS134?.suspend(was.uid,was.name);
  if(protectedPages.includes(window.xmsViewAktif))window.switchView('landing');
  for(const id of protectedPages){
   const frame=document.getElementById('frame-'+id);
   if(frame?.hasAttribute('src')){
    frame.removeAttribute('src');delete window._janjiFrame[id];
   }
  }
 }
 if(!profile()||!window.xmsUid?.())window.XMS134?.forgetBoard();
 const indicator=document.getElementById('network155');
 if(indicator)indicator.textContent=reason?'Jaringan terputus':'Perlu verifikasi';
 const status=document.getElementById('session155');
 if(status){status.hidden=!reason;status.firstElementChild.textContent=reason||'';}
}
function fail(){
 lock('Sesi atau jaringan terputus. Permainan dihentikan.');
 if(!document.hidden&&navigator.onLine&&profile()&&failures<4)
  timer=setTimeout(check,1000*2**failures++);
}
function check(){
 if(document.hidden||!navigator.onLine||!profile()||!window.xmsUid?.()){
  lock(!navigator.onLine?'Periksa koneksi internet.':'');return Promise.resolve(false);
 }
 if(busy)return busy;
 clearTimeout(timer);
 const seq=++epoch,uid=xmsUid(),name=profile(),start=performance.now();
 busy=(async()=>{
  try{
   const w=landing(),user=w.firebase.auth().currentUser;
   if(!user?.email||user.uid!==uid)throw Error();
   const admin=name==='admin';
   const verify=admin?xmsAdminTerverifikasi():xmsApi('GET','/config/emailIndex/'+w.xmsEmailKey(user.email)+'.json')
    .then(row=>row?.username===name && (row.uid===uid||(!row.uid&&user.emailVerified)));
   let timeout;
   // Fetch once per session refresh, alongside the identity check. Verified
   // admins retain the control panel so they can roll back a bad minimum.
   const policy=admin?null:xmsApi('GET','/xms155/update.json');
   const [ok,rule]=await Promise.race([Promise.all([verify,policy]),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error()),8000);})])
    .finally(()=>clearTimeout(timeout));
   if(seq!==epoch)return false;
   if(!ok||uid!==xmsUid()||name!==profile()||!navigator.onLine||document.hidden)throw Error();
   const min=rule===null?0:rule.minCode;
   if(!Number.isInteger(min)||min<0||min>2100000000)throw Error();
   if(min>build){requireUpdate(min);return false;}
   document.getElementById('force155')?.remove();
   const opening=!ticket;if(opening)generation++;document.documentElement.setAttribute('data-online','');
   ticket={uid,name,admin,until:Date.now()+65000};
   failures=0;document.getElementById('session155').hidden=true;
   const indicator=document.getElementById('network155');
   indicator.textContent='Online · '+Math.round(performance.now()-start)+' ms';
   timer=setTimeout(check,55000);
   if(opening){
    window.dispatchEvent(new Event('xms-ready'));
    const saved=interrupted;interrupted=null;
    if(saved?.uid===uid&&saved.name===name){
     const btn=XMS155.button('Lanjutkan room '+saved.code,async()=>{
      if(!allowed()||uid!==xmsUid())throw Error('Masuk kembali.');
      await XMS134.resume(saved.code);btn.remove();
     });
     btn.id='resume155';document.body.append(btn);
    }
   }
   return true;
  }catch{if(seq===epoch)fail();return false;}
  finally{if(seq===epoch)busy=null;}
 })();
 return busy;
}
function changed(){
 if(ticket&&(ticket.uid!==window.xmsUid?.()||ticket.name!==profile()))lock();
 failures=0;return check();
}
// Only request an attestation for an enabled trusted service. Do not persist
// proofs, return raw provider errors, or send an old proof after a session change.
async function proof(){
 const actor=window.xmsUid?.(),version=generation;
 if(!actor||!allowed())throw Error('Periksa sesi.');
 const sdk=landing()?.firebase;
 if(typeof sdk?.appCheck!=='function')throw Error('Verifikasi aplikasi belum tersedia.');
 let timeout;
 try{
  const {token}=await Promise.race([sdk.appCheck().getToken(),
   new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error()),8000);})]);
  if(typeof token!=='string'||!token||token.length>8192||/\s/.test(token)||
     version!==generation||window.xmsUid()!==actor||!allowed())throw Error();
  return token;
 }catch{throw Error('Verifikasi aplikasi gagal. Periksa koneksi dan sesi.');}
 finally{clearTimeout(timeout);}
}
window.XMSOnline=Object.freeze({proof,allowed,changed,check,fail,lock,generation:()=>generation});
window.addEventListener('offline',()=>lock('Koneksi putus. Permainan dihentikan.'));
window.addEventListener('online',changed);
window.addEventListener('storage',e=>{if(e.key==='xms_auth')changed();});
window.addEventListener('pagehide',()=>lock());
window.addEventListener('pageshow',changed);
document.addEventListener('visibilitychange',()=>document.hidden?lock():changed());
document.addEventListener('DOMContentLoaded',()=>{
 document.getElementById('retry155').onclick=changed;
 document.getElementById('frame-landing').addEventListener('load',changed);
 changed();
});
})();
