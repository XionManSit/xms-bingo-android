// Five screens. Preserve the original handler nodes, permissions and confirmation dialogs.
(()=>{
'use strict';
const d=document,P=parent,U=window.XMS155,{el,button,confirmAction}=U,hub=d.querySelector('#x153Hub');
const nav=d.querySelector('.arena-admin-nav'),host=d.querySelector('#admin');
const group=(...items)=>{const row=el('div','cc-actions');row.append(...items);return row;};
const money=n=>n.toLocaleString('id-ID');
const overview=el('section','card cc-overview'),stats=el('div','cc-metrics');
overview.dataset.adminGroup='ringkas';
function metrics(players,online,rooms){
 stats.replaceChildren();
 for(const [label,n] of [['Pemain',players],['Online',online],['Room aktif',rooms],['Koin akun','Terkunci']]){
  const cell=el('div');cell.append(el('small','',label),el('strong','',n??'—'));stats.append(cell);
 }
}
window.xmsMetrics155=metrics;metrics();
function jump(tab,target){
 nav.querySelector('[data-admin-tab="'+tab+'"]').click();
 target?.scrollIntoView({block:'center'});target?.focus();
}
const shortcuts=group(button('Kirim koin',()=>jump('koin'),'gold'),button('Cari pemain',()=>jump('akun',d.querySelector('#cekUser'))),
 button('Kontrol game',()=>jump('game')),button('Pengumuman',()=>jump('lain',d.querySelector('#teksPengumuman'))),
 button('Pengaduan',()=>jump('lain',d.querySelector('#hasilSaran'))));
overview.append(el('h2','','Pusat kendali'),stats,el('small','',navigator.onLine?'Terhubung · layanan koin perlu verifikasi':'Tidak terhubung'),shortcuts);
hub.before(overview);
function refresh(tab){
 host.dataset.screen=tab;
 const field=host.querySelector('.lux-search');
 if(field){field.value='';field.dispatchEvent(new Event('input'));}
 const heading=host.querySelector('.lux-admin strong');
 if(heading)heading.textContent=nav.querySelector('[aria-current]')?.textContent;
 window.scrollTo(0,0);
}
const old=window.arenaAdmin;
window.arenaAdmin=tab=>{
 const key=({room:'game',sistem:'lain',pesan:'lain',semua:'ringkas'})[tab]||tab;
 old(key);refresh(key);
 if(key==='koin'&&!d.querySelector('#u-koin [aria-pressed=true]'))d.querySelector('#cc-send')?.click();
};
const session=()=>P.XMSOnline?.allowed('admin')&&P.xmsUid?.();
const field=(label,type='text')=>{
 const v=el('input','u-input');v.type=type;v.setAttribute('aria-label',label);v.placeholder=label;return v;
};
const option=(label,items)=>{
 const v=el('select','u-input');v.setAttribute('aria-label',label);
 for(const [value,text] of items){const o=el('option','',text);o.value=value;v.append(o);}return v;
};
const wallet=P.XMSWallet;
U.adminAction('Kirim koin',async view=>{
 const owner=session();if(!owner)throw Error('Masuk kembali.');
 const key='xms155.batch.'+owner;
 const mode=option('Penerima',[['one','Satu pemain'],['selected','Beberapa pemain'],['all','Semua pemain aktif']]);
 const op=option('Tindakan',[['grant','Kirim koin'],['deduct','Kurangi saldo']]);
 const term=field('Username atau email','search'),amount=field('Jumlah per pemain','number');
 amount.min=1;amount.max=1000000000;amount.step=1;
 const list=el('div','u-stack'),summary=el('small'),progress=el('div','u-stack'),selected=new Map();
 let epoch=0,sending=false,loading=false;
 const valid=()=>view.isConnected&&session()===owner;
 function totals(){summary.textContent=selected.size+' penerima · '+money((amount.valueAsNumber||0)*selected.size)+' koin';}
 amount.oninput=totals;
 const pick=(a,checked)=>{if(checked)selected.set(a.uid,a);else selected.delete(a.uid);totals();};
 const clear=()=>{epoch++;list.replaceChildren();selected.clear();totals();};
 mode.onchange=()=>{clear();term.value='';term.disabled=mode.value==='all';};
 term.oninput=()=>{epoch++;list.replaceChildren();if(mode.value==='one')clear();};
 async function search(after=''){
  const seq=++epoch,all=mode.value==='all';
  if(all)selected.clear();
  const query=all?'':term.value.trim();
  if(!all&&!query)throw Error('Masukkan username atau email lengkap.');
  const seen=new Set();
  do{
   if(seen.has(after))throw Error('Halaman berulang. Periksa direktori.');
   seen.add(after);
   const page=await wallet.request({kind:'directory',term:query,after});
   if(seq!==epoch||!valid())return;
   list.replaceChildren();
   for(const a of page.accounts){
    if(all&&!a.disabled)pick(a,true);
    const c=el('label','cc-person'),check=el('input'),copy=el('span');
    check.type=mode.value==='one'?'radio':'checkbox';check.name='recipient';
    check.checked=selected.has(a.uid);check.disabled=all||a.disabled;
    check.setAttribute('aria-label',a.username);
    check.onchange=()=>{if(mode.value==='one')selected.clear();pick(a,check.checked);};
    copy.append(el('b','',a.username),el('small','',money(a.balance)+' koin · '+(a.disabled?'Nonaktif':'Aktif')));
    c.append(el('b','cc-avatar',a.username.slice(0,2).toUpperCase()),copy,check);list.append(c);
   }
   after=page.after;
   if(!all&&after)list.append(button('Halaman berikut',()=>search(after)));
   if(!list.childElementCount)U.message(list,'Tidak ada pemain yang cocok.');
   if(all&&after)await new Promise(r=>setTimeout(r,790));
  }while(all&&after&&seq===epoch&&valid());
  totals();
 }
 const find=button('Cari penerima',async()=>{
  loading=true;
  try{await search();}catch(e){if(mode.value==='all')clear();throw e;}finally{loading=false;}
 });
 const batch=()=>JSON.parse(localStorage.getItem(key)||'null');
 function render(job){
  const ok=job.items.filter(t=>t.done&&!t.cancelled).length;
  progress.replaceChildren(el('b','',ok+' / '+job.items.length+' transaksi berhasil'));
  for(const item of job.items)progress.append(el('small','',item.name+' · '+(item.cancelled?'Dibatalkan':item.done?'Berhasil':item.status||'Menunggu')));
 }
 async function send(job){
  if(!valid()||sending)return;
  sending=true;
  try{
   await U.admin();
   for(const item of job.items){
    if(item.done)continue;
    if(!valid())return;
    try{
     const r=await wallet.change({kind:job.kind,uid:item.uid,amount:job.amount},item.id);
     if(r.cancelled)item.cancelled=true;
     else if(r.uid!==item.uid||r.amount!==job.amount)throw Error('Periksa hasil.');
     item.done=true;
    }catch(e){
     item.status='Tertunda · '+e.message;
     localStorage.setItem(key,JSON.stringify(job));render(job);
     progress.append(button('Rekonsiliasi',()=>resume(job)));return;
    }
    localStorage.setItem(key,JSON.stringify(job));render(job);
    if(item!==job.items.at(-1))await new Promise(r=>setTimeout(r,800));
   }
   localStorage.removeItem(key);clear();
  }finally{sending=false;}
 }
 async function resume(job){
  if(!valid()||sending)return;
  if(await confirmAction('Lanjutkan transaksi',job.items.filter(i=>!i.done).length+' tersisa · '+money(job.amount)+' per pemain · ID semula.'))await send(job);
 }
 const review=button('Tinjau transaksi',async()=>{
  const n=amount.valueAsNumber,kind=op.value,rows=Array.from(selected.values());
  if(loading)throw Error('Tunggu daftar penerima selesai.');
  if(batch())throw Error('Selesaikan transaksi terdahulu.');
  if(!rows.length||!Number.isSafeInteger(n)||n<=0||n>1e9||!Number.isSafeInteger(n*rows.length))throw Error('Pilih penerima dan nominal bilangan bulat yang valid.');
  if(kind==='deduct'&&rows.some(a=>a.balance<n))throw Error('Saldo salah satu penerima tidak cukup.');
  const {v,body}=U.dialog(kind==='grant'?'Konfirmasi pengiriman':'Konfirmasi pengurangan');
  body.append(el('b','',rows.length+' penerima × '+money(n)+' = '+money(rows.length*n)+' koin'));
  for(const a of rows)body.append(el('div','u-state',a.username+' · '+money(a.balance)+' → '+money(a.balance+(kind==='grant'?n:-n))));
  body.append(button('Konfirmasi',async()=>{
   if(!valid()||batch()||sending)return;
   const job={kind,amount:n,items:rows.map(a=>({uid:a.uid,name:a.username,id:crypto.randomUUID()}))};
   localStorage.setItem(key,JSON.stringify(job));v.close();await send(job);
  },'gold'));
 },'gold');
 view.replaceChildren(el('small','','Koin simulasi · tanpa nilai uang'),group(mode,op),term,find,list,
  group(...[100,500,1000,5000].map(n=>button(money(n),()=>{amount.value=n;totals();}))),amount,summary,review,progress);
 totals();
 if(!wallet.available){
  view.prepend(el('p','u-state','Pengiriman terkunci sampai layanan tepercaya tersedia. Saldo akun tetap aman.'));
  find.disabled=review.disabled=true;
 }
 const job=batch();if(job){render(job);if(wallet.available)progress.append(button('Lanjutkan',()=>resume(job)));}
},'koin');
const sendBtn=Array.from(d.querySelectorAll('#u-koin .u-actions button')).at(-1);
sendBtn.id='cc-send';sendBtn.parentElement.prepend(sendBtn);
U.adminAction('Audit saldo',async view=>{
 const uid=field('UID pemain'),out=el('div','u-stack'),rows=el('div','u-stack');
 const filter=option('Jenis transaksi',[['','Semua'],['grant','Kirim'],['deduct','Kurangi'],['return','Kembali'],['spin','Putaran']]);
 filter.onchange=()=>{for(const e of rows.children)e.hidden=!!filter.value&&e.dataset.kind!==filter.value;};
 async function inspect(){
  const id=uid.value.trim();
  await wallet.recover();
  const data=await wallet.request({kind:'inspect',uid:id});
  if(uid.value.trim()!==id)return;
  const a=data.wallet;
  out.textContent='Saldo '+a.balance+' · Diberikan '+a.distributed+' · Dikurangi '+(a.deducted||0)+' · Kembali '+a.returned;
  U.walletHistory(rows,data.entries);filter.onchange();
 }
 const dir=el('div','u-stack');
 async function accounts(after=''){
  const page=await wallet.request({kind:'accounts',after});dir.replaceChildren();
  for(const a of page.accounts)dir.append(button(a.uid+' · '+a.balance,()=>{uid.value=a.uid;return inspect();}));
  if(page.after)dir.append(button('Selanjutnya',()=>accounts(page.after)));
  if(after)dir.append(button('Halaman awal',()=>accounts()));
 }
 view.replaceChildren(uid,button('Cari UID',inspect),out,filter,rows,button('Daftar dompet',()=>accounts()),dir);
},'koin');
U.adminAction('Monitor RTP',async view=>{
 view.replaceChildren(el('b','','Simulasi · parameter uji'),el('p','','Ekspektasi matematika 89,6581% termasuk Free Spin. Hasil sampel dapat berbeda. Tidak ada kontrol peluang per pemain.'));
 if(!wallet.available){view.append(el('p','u-state','Statistik online terkunci di Spark.'));return;}
 const {stats}=await wallet.request({kind:'monitor'});
 view.append(el('small','','Perubahan saldo bersih sejak monitor aktif · '+money(stats.net||0)));
 for(const g of P.XMSSlots.games){
  const m=stats[g.id],rate=m?.spent?(m.awards*100/m.spent).toFixed(2)+'%':'Belum ada sampel';
  view.append(el('strong','',g.title+' · '+rate),
   el('small','',(m?.rounds||0)+' putaran · '+(m?.free||0)+' gratis · biaya '+(m?.spent||0)+' · hadiah '+(m?.awards||0)));
 }
},'koin');
const game=el('section','card u-panel');game.dataset.adminGroup='game';
const slots=el('div','cc-actions');
async function control(){
 const page=await wallet.request({kind:'accounts',after:''});slots.replaceChildren();
 for(const g of P.XMSSlots.games){
  const paused=page.disabled[g.id]===true,name=(paused?'Aktifkan ':'Jeda ')+g.title;
  slots.append(button(name,async()=>{
   if(!await confirmAction(name,'Berlaku untuk semua akun.'))return;
   await wallet.recover();await wallet.change({kind:'control',game:g.id,paused:!paused});await control();
  }));
 }
}
game.append(el('h2','','Kontrol lima slot'),button('Status slot',control),slots);hub.before(game);
for(const group of host.querySelectorAll(':scope > .card')){
 const head=group.querySelector(':scope > b:first-child');
 if(head)head.textContent=head.textContent.replace(/^[^a-z0-9]+/i,'');
}
arenaAdmin('ringkas');
})();
