(function(w){
'use strict';
// Points have no conversion path and never enter either game engine.
function batch(text){
 const seen=new Set();
 const rows=text.trim().split(/\r?\n/).map(line=>{
  const parts=line.trim().split(/[\s,]+/),name=parts[0].toLowerCase(),amount=Number(parts[1]);
  if(parts.length!==2||!/^[\w-]{1,40}$/.test(name)||!/^[1-9]\d{0,9}$/.test(parts[1])||amount>1e9)throw Error('Gunakan satu nama dan bilangan bulat positif per baris.');
  if(seen.has(name))throw Error('Nama berulang. Satukan jumlah per pemain.');
  seen.add(name);return {name,amount};
 });
 if(rows.length>30)throw Error('Maksimal 30 akun per pengiriman.');
 return rows;
}
function patch(actor,rows,kind){
 const updates={};
 for(const {id,uid,name,amount,head} of rows){
  if(!/^[\w-]{1,128}$/.test(uid)||!['issue','return'].includes(kind)||!Number.isSafeInteger(amount)||amount<1)throw Error('Data transaksi tidak sesuai.');
  if((kind==='return')!==(uid===actor))throw Error('Penerima tidak diizinkan.');
  const key='xms155/balances/'+uid;
  if(updates[key]||updates['xms155/entries/'+id])throw Error('Transaksi ganda.');
  const balance=(head?.balance||0)+(kind==='return'?-amount:amount);
  if(balance<0||balance>1e9)throw Error('Saldo tidak mencukupi atau melewati batas.');
  const entry={uid,actor,name,id,kind,amount,balance,seq:(head?.seq||0)+1,time:{'.sv':'timestamp'}};
  updates[key]=entry;updates['xms155/entries/'+id]=entry;
 }
 return updates;
}
if(typeof module!=='undefined'){module.exports={batch,patch};return;}
const U=w.XMS155,P=w.parent,{el,button,dialog,confirmAction,message}=U;
const api=(...args)=>P.xmsApi(...args),me=()=>P.xmsUid(),get=path=>api('GET','/xms155/'+path);
const head=id=>get('balances/'+encodeURIComponent(id)+'.json');
function present(view,entries){
 view.replaceChildren();
 const list=Object.values(entries||{}).sort((a,b)=>b.time-a.time);
 if(!list.length)message(view,'Belum ada transaksi poin.');
 for(const e of list){
  const item=el('article','u-ledger');
  item.append(el('b','',e.name+' · '+(e.kind==='issue'?'Diberikan +':'Kembali −')+e.amount),
   el('small','',new Date(e.time).toLocaleString('id-ID')+' · Saldo '+e.balance+' · #'+e.seq),
   el('small','',e.id));
  view.append(item);
 }
}
async function commit(kind,items){
 const actor=me();
 if(!actor)throw Error('Masuk kembali sebelum mengirim.');
 if(kind==='issue')await U.admin();
 const rows=[];
 for(const r of items){
  let id=actor;
  if(kind==='issue'){
   const k=encodeURIComponent(r.name);
   const account=await api('GET','/config/users/'+k+'.json')||await api('GET','/config/hosts/'+k+'.json');
   if(!account?.authUid||account.nonaktif)throw Error('Profil '+r.name+' belum terhubung atau nonaktif.');
   id=account.authUid;
  }
  rows.push({...r,id:crypto.randomUUID(),uid:id,head:await head(id)});
 }
 const updates=patch(actor,rows,kind);
 const detail=rows.map(r=>r.name+' · '+r.amount).join(' / ');
 if(!await confirmAction(kind==='issue'?'Terbitkan poin':'Kembalikan ke admin',detail))return false;
 if(actor!==me())throw Error('Sesi telah berubah.');
 try{await api('PATCH','/.json',updates);}
 catch(e){
  // Resolve a lost response using the original receipt. Never regenerate/replay on reconnect.
  let ok=false;
  try{const tx=await get('entries/'+rows[0].id+'.json');ok=tx?.actor===actor&&tx.id===rows[0].id;}catch{}
  if(!ok)throw Error('Belum terkonfirmasi. Muat riwayat sebelum mencoba lagi. ID '+rows[0].id);
 }
 return true;
}
U.wallet=async(host,current)=>{
 const id=me(),name=P.getAuthUser()?.username;
 if(!id||!name)return;
 const box=el('section','u-panel');host.replaceChildren(box);
 box.append(el('b','','Poin apresiasi'),el('small','','Tanpa nilai uang. Terpisah dari skor serta koin game.'));
 try{
  const h=await head(id);if(!current()||id!==me())return;
  const value=h?.balance||0;
  const controls=el('div','u-row');
  controls.append(el('strong','',value+' poin'),button('Mutasi poin',async()=>{
   const {body}=dialog('Riwayat poin');message(body,'Memuat…','loading');
   try{present(body,await get('entries.json?orderBy=%22uid%22&equalTo='+encodeURIComponent(JSON.stringify(id))+'&limitToLast=40'));}
   catch{message(body,'Riwayat tidak tersedia. Periksa koneksi.','error');}
  }));
  if(value>0)controls.append(button('Kembalikan',()=>{
   const {v,body}=dialog('Pengembalian poin'),n=el('input','u-input');
   n.type='number';n.min=1;n.max=value;n.placeholder='Jumlah poin';n.setAttribute('aria-label',n.placeholder);
   body.append(el('p','','Tujuan tetap admin. Saldo '+value+' poin.'),n,button('Tinjau',async()=>{
    if(!current()||id!==me())throw Error('Sesi berubah.');
    if(await commit('return',[{name,amount:Number(n.value)}])){v.close();U.notify('Pengembalian tercatat.');await U.wallet(host,current);}
   },'gold'));
  }));
  box.append(controls);
 }catch{message(box,'Saldo belum dapat dimuat. Periksa jaringan atau izin database.','error');}
};
if(U.adminAction){
 U.adminAction('Bagikan poin',async view=>{
  const input=el('textarea','u-input');input.rows=5;input.placeholder='Nama dan jumlah, satu per baris';input.setAttribute('aria-label',input.placeholder);
  view.replaceChildren(el('b','','Individual atau massal'),el('small','','Satu transaksi atomik untuk maksimal 30 pemain. Contoh penulisan “nara 5”.'),input,
   button('Tinjau pemberian',async()=>{
    const rows=batch(input.value);
    if(await commit('issue',rows)){input.value='';U.notify('Berhasil untuk '+rows.length+' pemain.');}
   },'gold'));
 });
 U.adminAction('Ledger poin',async view=>{
  const entries=await get('entries.json?orderBy=%22time%22&limitToLast=50');
  const list=el('div','u-stack');
  view.replaceChildren(el('h3','','50 transaksi terbaru'),list);present(list,entries);
 });
 U.adminAction('Monitor RTP',async view=>{
  view.replaceChildren(el('h3','','RTP tidak berlaku'),el('p','','Arcade gratis tidak memakai taruhan atau hadiah saldo. Poin hanya terbit melalui admin. Skor latihan tersimpan lokal dan tidak dapat dipakai untuk menghitung RTP.'));
 });
}
})(globalThis);
