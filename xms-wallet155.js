(function(w){
'use strict';
const P=w.parent,U=w.XMS155,{el,button,dialog}=U;
const endpoint=null; // Spark candidate. No trusted service approved.
function session(){
 const id=P.xmsUid?.();
 if(!id||!P.XMSOnline?.allowed())throw Error('Login dan koneksi aktif diperlukan.');
 return id;
}
if(P===w){
 let active=false,revision=-1;
 const key=id=>'slot155.pending.'+id;
 const publish=(uid,wallet)=>{
  if(session()!==uid||wallet.seq<revision)return;
  revision=wallet.seq;
  w.dispatchEvent(new CustomEvent('slot-balance',{detail:wallet}));
 };
 async function request(q,prepare){
  if(!endpoint)throw Error('Layanan koin belum aktif. Spin terkunci hingga server tersedia.');
  const uid=session(),generation=P.XMSOnline.generation();
  const [auth,proof]=await Promise.all([w.xmsToken(true),P.XMSOnline.proof()]);
  if(auth.uid!==uid||!auth.token||uid!==session()||generation!==P.XMSOnline.generation())throw Error('Sesi berubah.');
  const start=performance.now(),ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),11000);
  try{
   // Save a pending ID only once all preconditions pass and before the first byte is sent.
   prepare?.();
   const response=await fetch(endpoint,{method:'POST',body:JSON.stringify(q),signal:ctrl.signal,
    redirect:'error',cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+auth.token,'X-XMS-Version':'15501','X-Firebase-AppCheck':proof,'Content-Type':'application/json'}});
   if(uid!==session()||generation!==P.XMSOnline.generation())throw Error('Sesi berubah.');
   if(response.status===401){w.XMSOnline.fail();throw Error('Periksa sesi.');}
   if(response.status===426){await w.XMSOnline.check();throw Error('Periksa pembaruan aplikasi.');}
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Transaksi belum terverifikasi.');
   if(uid!==session()||generation!==P.XMSOnline.generation())throw Error('Sesi berubah.');
   const read=['inspect','history','resume','wallet','accounts','directory','monitor','audit'].includes(q.kind);
   w.XMSHealth?.measure('slot',start,Number(read),Number(!read),new Blob([JSON.stringify(q),JSON.stringify(data)]).size);
   if(data.wallet&&q.kind!=='inspect')publish(uid,data.wallet);
   return data;
  }catch(e){
   if(e instanceof TypeError||e.name==='AbortError'||e instanceof SyntaxError)
    throw Error('Layanan koin belum tersedia. Periksa riwayat sebelum melanjutkan.');
   throw e;
  }finally{clearTimeout(timeout);}
 }
 async function recover(){
  const uid=session(),k=key(uid),id=localStorage.getItem(k);
  if(!id)return false;
  if(active)throw Error('Transaksi masih berjalan.');
  active=true;
  try{
   const data=await request({kind:'reconcile',id});
   if(data.cancelled||data.entry){
    if(localStorage.getItem(k)===id)localStorage.removeItem(k);
    U.notify(data.entry?.kind==='revoke'?'Status pencabutan sesi · '+data.entry.status:data.cancelled?'Permintaan belum diproses dan telah dibatalkan.':'Hasil resmi tersedia di riwayat.');
    return true;
   }
   throw Error('Rekonsiliasi belum selesai.');
  }finally{active=false;}
 }
 async function change(q,fixedId){
  const uid=session(),k=key(uid);
  if(active||(localStorage.getItem(k)&&localStorage.getItem(k)!==fixedId))throw Error('Periksa riwayat untuk menyelesaikan permintaan sebelumnya.');
  if(!endpoint)throw Error('Layanan koin belum aktif.');
  const id=fixedId||crypto.randomUUID();
  active=true;
  try{
   const {entry,cancelled}=await request({...q,id},()=>{
    const prior=localStorage.getItem(k);
    if(prior&&prior!==id)throw Error('Periksa transaksi sebelumnya.');
    localStorage.setItem(k,id);
   });
   if(cancelled&&fixedId===id){
    if(localStorage.getItem(k)===id)localStorage.removeItem(k);
    return {cancelled:true};
   }
   if(!entry||entry.actor!==uid||entry.kind!==q.kind)throw Error('Periksa riwayat transaksi.');
   if(localStorage.getItem(k)===id)localStorage.removeItem(k);
   return entry;
  }finally{active=false;}
 }
 w.XMSWallet={request,change,recover,available:!!endpoint};
 w.addEventListener('xms-pause',()=>{revision=-1;});
 w.addEventListener('xms-ready',async()=>{
  try{
   await recover();
   if(!P.XMSOnline.allowed('admin'))await request({kind:'wallet'});
  }catch{w.dispatchEvent(new Event('slot-unavailable'));}
 });
}
function history(host,rows){
 host.replaceChildren();
 if(!rows.length)U.message(host,'Belum ada transaksi.');
 for(const r of rows){
  const line=el('details','u-state'),spin=r.spin;
  line.append(el('summary','',new Date(r.time).toLocaleString('id-ID')+' · '+(spin?.game||r.kind)+' · '+(r.delta>0?'+':'')+r.delta),
   el('p','',r.before+' → '+r.after+' · '+r.status+' · '+r.from+' → '+r.to),
   el('small','',r.id));
  line.dataset.kind=r.kind;
  if(spin)line.append(el('p','','Hadiah '+spin.prize+' · Free Spin tersisa '+spin.remaining+' · '+spin.symbols.join(' ')));
  host.append(line);
 }
}
async function walletDialog(){
 const uid=session(),{body,v}=dialog('Koin simulasi');
 const pause=()=>v.close();
 P.addEventListener('xms-pause',pause);v.addEventListener('close',()=>P.removeEventListener('xms-pause',pause),{once:true});
 const out=el('div','u-stack'),amount=el('input','u-input'),entries=el('div','u-stack');
 amount.placeholder='Jumlah untuk dikembalikan';amount.type='number';amount.min='1';amount.setAttribute('aria-label',amount.placeholder);
 async function refresh(){
  await P.XMSWallet.recover();
  const data=await P.XMSWallet.request({kind:'history'});
  if(!v.open||session()!==uid)return;
  out.textContent='Saldo '+data.wallet.balance+' · Gratis, tanpa nilai uang.';
  history(entries,data.entries);
 }
 body.append(out,amount,button('Kembalikan ke admin',async()=>{
  const n=amount.valueAsNumber;
  if(!Number.isSafeInteger(n)||n<=0)throw Error('Masukkan bilangan bulat positif.');
  if(!await U.confirmAction('Kembalikan koin',n+' koin akan kembali ke admin.'))return;
  if(uid!==session())return;
  await P.XMSWallet.change({kind:'return',amount:n});amount.value='';await refresh();
 }),button('Muat ulang riwayat',refresh),entries);
 try{await refresh();}catch(e){U.message(out,e.message,'error');}
}
U.walletDialog=walletDialog;
if(document.documentElement.dataset.ui==='landing'){
 const wallet=button('Koin simulasi · Periksa saldo',walletDialog,'gold');
 document.querySelector('.v134entry')?.after(wallet);
 P.addEventListener('slot-balance',e=>wallet.textContent='Koin slot · '+e.detail.balance+' ›');
 P.addEventListener('slot-unavailable',()=>wallet.textContent='Koin · Layanan belum tersedia');
 P.addEventListener('xms-pause',()=>{wallet.textContent='Koin simulasi · Periksa saldo';});
}
U.walletHistory=history;
})(window);
