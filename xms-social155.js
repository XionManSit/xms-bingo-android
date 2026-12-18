(function(w){
'use strict';
const d=document,U=w.XMS155,P=w.parent,{el,button,message,active}=U;
const data=(...args)=>P.xmsApi(...args),uid=()=>P.xmsUid?.(),user=()=>P.getAuthUser?.()?.username;
const row=(...children)=>{const r=el('div','u-row');r.append(...children);return r;};
function field(label,max){
 const input=el('input','u-input');input.placeholder=label;input.setAttribute('aria-label',label);input.maxLength=max;return input;
}
async function admin(){
 if(!await P.xmsAdminTerverifikasi?.())throw Error('Sesi admin belum terverifikasi. Masuk kembali.');
}
let cache;
async function readSettings(){
 const owner=uid();
 if(owner&&owner===cache?.owner&&cache.until>performance.now())return cache.request;
 const request=data('GET','/xms155/config.json').then(s=>({pause:s?.pause===true,notice:s?.notice||'',chat:s?.chat!==false}));
 cache={owner,request,until:performance.now()+15000};
 try{return await request;}catch(e){if(cache?.request===request)cache=null;throw e;}
}
U.settings=readSettings;
U.admin=admin;
function stat(name,value){
 const m=el('div','u-stat');m.append(el('b','',String(value)),el('small','',name));return m;
}
const chatPath='/xms138/chat.json?orderBy=%22time%22&limitToLast=';
async function feed(list,limit,owner){
 const rows=await data('GET',chatPath+limit);
 await P.XMS135?.loadBlocks();
 if(owner!==uid()||!list.isConnected||!active())return;
 list.replaceChildren();
 for(const msg of Object.values(rows||{}).sort((a,b)=>b.time-a.time)){
  if(P.XMS135?.blocked(msg.name)||P.XMS139&&!P.XMS139.moderate(msg.text).ok)continue;
  w.XMS154.message(list,msg,msg.name===user());
 }
 if(!list.childElementCount)message(list,'Belum ada pesan. Sapa teman satu arena.');
}
U.routes.chat=async(host,current)=>{
 const id=uid(),input=field('Tulis pesan global',240),list=el('div','u-stack u-feed');
 const status=el('small','','Satu pesan terbaru per pemain. Jeda kirim 5 detik.');
 let fetching=false;
 async function refresh(){
  if(fetching||!current()||id!==uid()||d.hidden)return;
  fetching=true;
  try{
   const cfg=await readSettings().catch(()=>null);
   if(!current()||id!==uid())return;
   input.disabled=send.disabled=cfg?.chat===false;
   if(input.disabled)status.textContent='Pengiriman dijeda admin. Anda tetap bisa membaca dan menghapus pesan.';
   await feed(list,40,id);
  }finally{fetching=false;}
 }
 U.refreshChat=()=>refresh().catch(()=>{if(current())message(list,'Gagal menyambung. Pilih Segarkan.','error');});
 async function change(remove){
  if(!id||id!==uid()||!current())throw Error('Masuk kembali untuk melanjutkan.');
  if(remove&&!await U.confirmAction('Hapus pesan','Hapus pesan global terakhir Anda?'))return;
  const raw=input.value.trim(),check=P.XMS139?.moderate(raw);
  if(!remove&&(!raw||check&&!check.ok))throw Error(check?.reason||'Isi pesan terlebih dahulu.');
  await P.XMS134.identity();
  if(!current()||uid()!==id)return;
  await data(remove?'DELETE':'PUT','/xms138/chat/'+encodeURIComponent(id)+'.json',remove?undefined:{name:user(),text:check?.text||raw,time:{'.sv':'timestamp'}});
  if(!current()||id!==uid())return;
  input.value='';status.textContent=remove?'Pesan dihapus.':'Pesan terkirim.';await refresh();
 }
 const send=button('Kirim',()=>change(false),'gold');
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();send.click();}});
 host.append(row(input,send),status,row(button('Segarkan',refresh),button('Hapus pesan',()=>change(true)),button('Lapor',()=>P.XMS135.safety())),list);
 message(list,'Memuat pesan…','loading');
 try{await refresh();}catch{message(list,'Pesan belum dapat dimuat. Periksa koneksi lalu pilih Segarkan.','error');}
};
U.routes.profile=async(host,current)=>{
 const id=uid(),name=user();if(!name)throw Error('Silakan masuk lagi.');
 const card=el('article','u-panel u-idcard'),avatar=el('div','u-portrait'),info=el('div','u-player');
 const key='xms155-frame-'+id;
 let frame=localStorage.getItem(key)||'solar';
 const portrait=el('img');portrait.alt='Avatar';portrait.src=w.XMSArt143['icon-'+({solar:'catur',aqua:'kapal',orchid:'bingo75'}[frame]||'catur')];
 avatar.dataset.frame=frame;avatar.append(portrait);
 const level=el('span','','Anggota arena');info.append(el('small','','KARTU PEMAIN'),el('h3','',name),level);
 const qr=button('QR ID',()=>{
  const {body}=U.dialog('Kartu pemain'),img=el('img','u-qr');
  img.src=w.XMSRoomQR('XMS:player:'+name);img.alt='ID publik '+name;
  body.append(img,el('b','',name),el('small','','QR hanya berisi nama publik. Jangan gunakan sebagai bukti login.'));
 });
 const metrics=el('div','u-metrics');card.append(row(avatar,info,qr),metrics);
 const switcher=row(...[['solar','Emas','catur'],['aqua','Samudra','kapal'],['orchid','Anggrek','bingo75']].map(([k,label,g])=>{
  const btn=button(label,()=>{
   avatar.dataset.frame=k;portrait.src=w.XMSArt143['icon-'+g];localStorage.setItem(key,k);
   for(const x of switcher.children)x.setAttribute('aria-pressed',String(x===btn));
  });btn.setAttribute('aria-pressed',String(k===frame));return btn;
 }));
 const trophies=el('div','u-badges');
 host.append(card,switcher,trophies);
 const wallet=el('div','u-stack');host.append(wallet);U.wallet?.(wallet,current);
 host.append(row(button('Teman',()=>w.xmsBukaTeman()),button('Misi & EXP',()=>P.XMS134.profile()),button('Statistik',()=>P.XMS138.profile())),
  row(button('Avatar klasik',()=>w.xmsBukaProfil()),button('Riwayat main',()=>P.XMS134.hist()),button('Privasi',()=>P.XMS138.privacy())));
 const account=el('div','u-stack');
 account.append(button('Saldo & riwayat slot',()=>U.walletDialog()),button('Ranking',()=>U.route('rank')));
 host.append(account,el('small','','Privasi mencakup keamanan dan permintaan penghapusan akun.'));
 if(!P.XMSWallet?.available)account.prepend(el('small','','Koin akun terkunci · layanan belum aktif'));
 try{
  const s=await data('GET','/statistik/'+encodeURIComponent(name)+'.json')||{};
  if(!current()||id!==uid())return;
  const played=Number(s.main)||0,wins=Number(s.menang)||0;
  const prog=P.XMS134.progress(s);
  level.textContent='Level '+prog.level+' · '+prog.xp+' EXP';
  metrics.append(stat('Main',played),stat('Menang',wins),stat('Rasio',(played?Math.round(100*wins/played):0)+'%'));
  for(const [limit,label] of [[1,'Debut'],[10,'Penantang'],[50,'Veteran']])if(played>=limit)trophies.append(el('span','',label));
  if(wins>=1)trophies.append(el('span','','Juara'));
  if(!played)message(trophies,'Selesaikan pertandingan pertama untuk meraih lencana.');
 }catch{message(metrics,'Statistik belum tersedia.','error');}
};
function home(){
 const feature=d.querySelector('.v134entry');
 if(!feature)return;
 const chat=el('section','u-panel u-home'),list=el('div','u-stack u-feed'),notice=el('div','u-panel u-home');
 notice.hidden=true;feature.before(notice);feature.after(chat);
 chat.append(row(el('h3','','Chat global'),button('Buka chat',()=>U.route('chat'))),list);
 let epoch=0;
 async function show(){
  const n=++epoch,id=uid();list.replaceChildren();notice.hidden=true;
  if(!active()||!id)return;
  readSettings().then(s=>{
   if(n!==epoch||uid()!==id||!active())return;
   notice.textContent=s.notice;notice.hidden=!s.notice;
  }).catch(()=>{});
  message(list,'Mengambil kabar arena…','loading');
  try{await feed(list,2,id);}catch{if(n===epoch)message(list,'Chat belum terhubung.','error');}
 }
 d.addEventListener('xms155login',show);
 d.addEventListener('xms155tab',e=>{if(e.detail==='home'&&list.querySelector('.lux-chat'))show();});
 let retry=0,pending=false;
 function reconnect(){
  clearTimeout(retry);pending=true;
  if(!navigator.onLine||d.hidden||!active())return;
  retry=setTimeout(()=>{
   if(!navigator.onLine||d.hidden||!active())return;
   pending=false;cache=null;
   const tab=d.querySelector('#areaLoggedIn').dataset.arenaTab;
   if(tab==='chat')U.refreshChat?.();
   if(tab==='home')show();
  },500);
 }
 w.addEventListener('online',reconnect);
 d.addEventListener('visibilitychange',()=>{if(pending&&!d.hidden)reconnect();});
 d.addEventListener('xms155tab',e=>{if(e.detail!=='chat')U.refreshChat=null;});
 if(active())show();
}
function adminPanel(){
 const hub=d.querySelector('#x153Hub');
 if(!hub)return;
 const pane=el('section','card u-panel');pane.dataset.adminGroup='lain';pane.id='u-control';
 const out=el('div','u-stack'),buttons=el('div','u-actions');
 pane.append(el('small','','V155   /   OPERASI'),el('h2','','Kendali arena'),buttons,out);hub.before(pane);
 const panels={lain:{out,buttons}};
 U.adminAction=(title,fn,group='lain')=>{
  if(!panels[group]){
   const card=el('section','card u-panel'),buttons=el('div','u-actions'),out=el('div','u-stack');
   card.dataset.adminGroup=group;card.id='u-'+group;
   card.append(el('h2','','Koin & poin'),buttons,out);hub.before(card);
   panels[group]={buttons,out};
   card.classList.add('arena-admin-filtered');
  }
  const {buttons,out}=panels[group];
  const btn=button(title,async()=>{
   await admin();
   const current=el('div','u-stack');out.replaceChildren(current);
   for(const b of buttons.children)b.setAttribute('aria-pressed',String(b===btn));
   message(current,'Menyiapkan data…','loading');
   try{await fn(current);}catch(e){message(current,e.message,'error');}
  });buttons.append(btn);
 };
 U.adminAction('Force Update',async view=>{
  const owner=uid(),before=await data('GET','/xms155/update.json');
  const input=field('Kode versi minimum',10);
  input.inputMode='numeric';input.value=String(before?.minCode||0);
  const status=el('small');
  status.setAttribute('role','status');
  const refresh=()=>{status.textContent=before?.minCode?'Aktif · minimal '+before.minCode:'Tidak aktif';};
  refresh();
  async function save(code){
   if(!/^(0|[1-9][0-9]{0,9})$/.test(code)||Number(code)>2100000000)throw Error('Masukkan kode versi yang valid.');
   const minCode=Number(code);
   if((before?.minCode||0)===minCode)throw Error('Batas versi belum berubah.');
   if(minCode>15501){
    const plugin=P.Capacitor?.Plugins?.XmsUpdater;
    if(!plugin)throw Error('Gunakan aplikasi Android resmi untuk memeriksa rilis baru.');
    const offer=await plugin.checkUpdate({manual:true});
    if(offer.status!=='available'||!Number.isInteger(offer.versionCode)||offer.versionCode<minCode)
     throw Error('Versi minimum belum tersedia dalam rilis resmi.');
   }
   if(!await U.confirmAction('Konfirmasi Force Update',minCode?
    'Pemain di bawah kode '+minCode+' harus memperbarui aplikasi. Permainan mereka akan berhenti.':'Matikan kewajiban memperbarui aplikasi?'))return;
   await admin();
   if(!view.isConnected||owner!==uid()||!P.XMSOnline.allowed('admin'))throw Error('Periksa kembali sesi admin.');
   const id=crypto.randomUUID(),rule={minCode,id,time:{'.sv':'timestamp'},seq:(before?.seq||0)+1};
   try{
    await data('PATCH','/.json',{'xms155/update':rule,['xms155/updateAudit/'+id]:{...rule,actor:owner}});
   }catch{throw Error('Periksa kembali kebijakan terbaru sebelum mencoba lagi.');}
   if(!view.isConnected||owner!==uid())return;
   view.replaceChildren(el('p','',minCode?'Pembaruan wajib aktif · minimal '+minCode:'Pembaruan wajib dinonaktifkan.'));
  }
  view.replaceChildren(status,el('label','','Kode versi minimum'),input,
   el('small','','Versi saat ini 15501. Pilih kode yang sudah tersedia untuk pemain. Versi lama yang belum mendukung kebijakan ini mungkin tidak menampilkan peringatan.'),
   button('Terapkan batas versi',()=>save(input.value.trim()),'gold'),button('Nonaktifkan',()=>save('0')));
 });
 U.adminAction('Konfigurasi',async view=>{
  const s=await readSettings(),text=field('Pengumuman untuk beranda',160);text.value=s.notice;
  const pause=el('input'),chat=el('input');pause.type=chat.type='checkbox';pause.checked=s.pause;chat.checked=s.chat;
  const a=el('label','','Jeda Slot Spin '),b=el('label','','Izinkan chat global ');a.prepend(pause);b.prepend(chat);
  view.replaceChildren(text,a,b,button('Simpan',async()=>{
   if(!await U.confirmAction('Simpan pengaturan','Pengaturan berlaku bagi semua pemain yang terhubung.'))return;
   await admin();
   const key=crypto.randomUUID();
   await data('PATCH','/.json',{'xms155/config':{pause:pause.checked,chat:chat.checked,notice:text.value.trim()},
    ['log/'+key]:{t:{'.sv':'timestamp'},teks:'Konfigurasi arena diperbarui oleh '+uid()}});
   cache=null;U.notify('Pengaturan disimpan.');
  },'gold'));
 });
 U.adminAction('Moderasi chat',async view=>{view.replaceChildren();await P.XMS139.moderation();});
 U.adminAction('Keamanan',async view=>{
  const log=await data('GET','/log.json?orderBy=%22$key%22&limitToLast=50');
  view.replaceChildren(el('h3','','Aktivitas sensitif'));
  const matches=Object.values(log||{}).filter(e=>/reset|blokir|nonaktif|hapus|role|kunci|konfigurasi/i.test(e.teks));
  for(const e of matches.sort((a,b)=>b.t-a.t))view.append(el('article','u-state',new Date(e.t).toLocaleString('id-ID')+' · '+e.teks));
  if(!matches.length)message(view,'Belum ada peristiwa sensitif dalam 50 entri terakhir.');
 });
}
home();adminPanel();
})(window);
