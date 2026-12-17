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
 async function request(q){
  if(!endpoint)throw Error('Koin online terkunci. Latihan offline tersedia.');
  const uid=session(),auth=await w.xmsToken(true);
  if(auth.uid!==uid||!auth.token||uid!==session())throw Error('Sesi berubah.');
  const start=performance.now(),ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),11000);
  try{
   const response=await fetch(endpoint,{method:'POST',body:JSON.stringify(q),signal:ctrl.signal,
    redirect:'error',cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'}});
   if(uid!==session())throw Error('Sesi berubah.');
   if(response.status===401){w.XMSOnline.fail();throw Error('Periksa sesi.');}
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Transaksi belum terverifikasi.');
   if(uid!==session())throw Error('Sesi berubah.');
   const read=['inspect','history','wallet','accounts'].includes(q.kind);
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
    U.notify(data.cancelled?'Permintaan belum diproses dan telah dibatalkan.':'Hasil resmi tersedia di riwayat.');
    return true;
   }
   throw Error('Rekonsiliasi belum selesai.');
  }finally{active=false;}
 }
 async function change(q){
  const uid=session(),k=key(uid);
  if(active||localStorage.getItem(k))throw Error('Periksa riwayat untuk menyelesaikan permintaan sebelumnya.');
  const id=crypto.randomUUID();
  localStorage.setItem(k,id);
  active=true;
  try{
   const {entry}=await request({...q,id});
   if(!entry||entry.actor!==uid||entry.kind!==q.kind)throw Error('Periksa riwayat transaksi.');
   if(localStorage.getItem(k)===id)localStorage.removeItem(k);
   return entry;
  }finally{active=false;}
 }
 w.XMSWallet={request,change,recover};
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
 await refresh();
}
U.walletDialog=walletDialog;
if(document.documentElement.dataset.ui==='landing'){
 const wallet=button('Koin simulasi · Periksa saldo',walletDialog,'gold');
 document.querySelector('.v134entry')?.after(wallet);
 P.addEventListener('slot-balance',e=>wallet.textContent='Koin slot · '+e.detail.balance+' ›');
 P.addEventListener('slot-unavailable',()=>wallet.textContent='Koin · Layanan belum tersedia');
 P.addEventListener('xms-pause',()=>{wallet.textContent='Koin simulasi · Periksa saldo';});
}
if(U.adminAction)U.adminAction('Koin slot',async view=>{
 const uid=el('input','u-input'),amount=el('input','u-input'),out=el('div','u-stack'),rows=el('div','u-stack');
 uid.placeholder='UID pemain';amount.type='number';amount.placeholder='Jumlah koin gratis';
 for(const input of [uid,amount])input.setAttribute('aria-label',input.placeholder);
 let current;
 const overview=el('div','u-stack'),filter=el('select','u-input');
 filter.setAttribute('aria-label','Jenis transaksi');
 for(const [value,label] of [['','Semua transaksi'],['grant','Alokasi'],['return','Pengembalian'],['spin','Permainan']]){
  const opt=el('option','',label);opt.value=value;filter.append(opt);
 }
 filter.onchange=()=>{for(const row of rows.children)row.hidden=!!filter.value&&row.dataset.kind!==filter.value;};
 async function accounts(after=''){
  const page=await P.XMSWallet.request({kind:'accounts',after});
  overview.replaceChildren(el('h3','','Status slot'));
  for(const game of P.XMSSlots.games){
   const paused=page.disabled[game.id]===true,label=(paused?'Aktifkan ':'Jeda ')+game.title;
   overview.append(button(label,async()=>{
    if(!await U.confirmAction(label,'Berlaku untuk semua pemain.'))return;
    await P.XMSWallet.recover();
    await P.XMSWallet.change({kind:'control',game:game.id,paused:!paused});
    await accounts(after);
   }));
  }
  overview.append(el('h3','','Dompet aktif'));
  for(const a of page.accounts)overview.append(button(a.uid+' · '+a.balance,async()=>{
   uid.value=a.uid;uid.oninput();await inspect();uid.scrollIntoView({block:'center'});
  }));
  if(page.after)overview.append(button('Selanjutnya',()=>accounts(page.after)));
  if(after)overview.append(button('Halaman awal',()=>accounts()));
 }
 uid.oninput=()=>{current=null;out.replaceChildren();rows.replaceChildren();};
 async function inspect(){
  current=null;
  const id=uid.value.trim();
  await P.XMSWallet.recover();
  const data=await P.XMSWallet.request({kind:'inspect',uid:id});
  if(uid.value.trim()!==id)return;
  current=id;
  const a=data.wallet;
  out.textContent='Saldo '+a.balance+' · Diberikan '+a.distributed+' · Dikembalikan '+a.returned;
  history(rows,data.entries);filter.onchange();
 }
 view.replaceChildren(uid,button('Cari UID',inspect),out,amount,button('Beri koin gratis',async()=>{
  const id=current,n=amount.valueAsNumber;
  if(!id||!Number.isSafeInteger(n)||n<=0)throw Error('Periksa UID dan jumlah.');
  if(!await U.confirmAction('Konfirmasi alokasi',n+' koin gratis untuk '+id)||id!==current)return;
  await P.XMSWallet.change({kind:'grant',uid:id,amount:n});amount.value='';await inspect();
 },'gold'),filter,rows,button('Daftar dompet dan status slot',()=>accounts()),overview);
});
})(window);
