(function(root){'use strict';let api=(m,p,b)=>root.xmsApi(m,p,b);async function conf(){await root.XMS134.identity();let c=await api('GET','/xms138/serverConfig.json');if(!c)throw Error('Backend opsional belum dikonfigurasi.');return c;}async function call(fn,data){let c=await conf(),p=String(c.project||'');if(!/^[a-z][a-z0-9-]{4,29}$/.test(p)||!new URL(root.DB).hostname.startsWith(p+'-default-rtdb.'))throw Error('Project server tidak valid.');let r=await fetch('https://asia-southeast1-'+p+'.cloudfunctions.net/'+fn,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+await root.xmsToken()},body:JSON.stringify({data})});let j=await r.json();if(!r.ok||j.error)throw Error(j.error?.message||'Server belum tersedia.');return j.result;}
async function subscribe(){let c=await conf();if(!c.push||!c.vapidPublic)throw Error('Push belum diaktifkan oleh admin.');if(!('Notification'in window)||!navigator.serviceWorker||!('PushManager'in window))throw Error('Push tidak didukung.');if(await Notification.requestPermission()!=='granted')throw Error('Izin notifikasi ditolak.');let reg=await navigator.serviceWorker.ready,key=Uint8Array.from(atob(c.vapidPublic.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(c.vapidPublic.length/4)*4,'=')),x=>x.charCodeAt(0)),s=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});await call('xms138Push',{op:'subscribe',subscription:s.toJSON()});}async function unsubscribe(){await call('xms138Push',{op:'unsubscribe'});let reg=await navigator.serviceWorker.ready;await (await reg.pushManager.getSubscription())?.unsubscribe();}
async function ranked(ui){
 const actor=root.xmsUid(),epoch=root.XMSOnline.generation();
 const live=()=>actor&&root.xmsUid()===actor&&root.XMSOnline.allowed()&&root.XMSOnline.generation()===epoch;
 if(!live())throw Error('Periksa sesi.');
 if(root.XMSCatalog156){
  ui.show('Pertandingan terverifikasi');
  ui.text('Layanan V156 masih dalam pengujian. Pertandingan santai tersedia dari katalog.');
  return;
 }
 const titles={ttt:'Tic Tac Toe',c4:'Connect Four',gomo:'Gomoku',reversi:'Reversi',kotak:'Sambung Kotak',catur:'Catur'};
 let screen=ui.show('Pertandingan terverifikasi');
 ui.text('Memeriksa layanan…');
 const cfg=await conf().catch(()=>null);
 if(!ui.still(screen)||!live())return;
 if(cfg?.ranked!==true){
  ui.show('Pertandingan terverifikasi');ui.text('Layanan belum diaktifkan. Skor pertandingan santai disimpan terpisah.');return;
 }
 const project=String(cfg.project||''),auth=root.frameWindow('frame-landing')?.firebase;
 if(!/^[a-z][a-z0-9-]{4,29}$/.test(project)||!new URL(root.DB).hostname.startsWith(project+'-default-rtdb.')||
    !auth?.appCheck){
  ui.show('Pertandingan terverifikasi');ui.text('Konfigurasi atau verifikasi aplikasi belum tersedia.');return;
 }
 const endpoint='https://asia-southeast1-'+project+'.cloudfunctions.net/xms138Ranked';
 async function request(data,done){
  const current=screen;
  if(!live()||!ui.still(current))return;
  const [token,proof]=await Promise.all([root.xmsToken(),root.XMSOnline.proof()]);
  if(!live()||!ui.still(current)||!token||!proof)return;
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),11000);
  try{
   const res=await fetch(endpoint,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',signal:ctrl.signal,
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,'X-XMS-Version':'15501','X-Firebase-AppCheck':proof},
    body:JSON.stringify({data})});
   if(res.status===426&&live())await root.XMSOnline.check();
   if(!res.ok)throw Error('Periksa sesi, room dan giliran.');
   const {result}=await res.json();
   if(live()&&ui.still(current))done(result);
  }catch{throw Error('Hasil belum terverifikasi. Periksa room atau muat ulang.');}
  finally{clearTimeout(timer);}
 }
 const key='xms155.ranked.'+actor;
 screen=ui.show('Pertandingan terverifikasi');
 ui.text('Dua pemain. Nilai dihitung oleh server dan tidak memengaruhi saldo.');
 for(const [game,title] of Object.entries(titles)){
  const id=crypto.randomUUID();
  ui.button('Buat · '+title,()=>request({op:'create',game,request:id},draw));
  ui.button('Peringkat · '+title,()=>request({op:'top',game},({rows})=>{
   screen=ui.show('Peringkat · '+title);
   if(!rows.length)ui.text('Belum ada hasil resmi.');
   rows.forEach((r,i)=>ui.card((i+1)+'. '+r.name+' · '+r.wins+' menang · '+r.draws+' seri · '+r.played+' main'));
  }));
 }
 const code=ui.input('Kode RT dari teman',8);
 try{code.value=localStorage.getItem(key)||'';}catch{}
 for(const [label,op] of [['Gabung room','join'],['Lanjutkan room','read']]){
  ui.button(label,()=>request({op,id:code.value.trim().toUpperCase()},draw));
 }
 function draw({id,room:r}){
  screen=ui.show(titles[r.game]+' · '+id);
  try{localStorage.setItem(key,id);}catch{}
  const side={catur:['Putih','Hitam'],reversi:['Hitam','Putih'],kotak:['1','2']}[r.game];
  ui.text(r.nameA+' vs '+(r.nameB||'Menunggu lawan')+' · Kamu '+(side?side[r.me==='X'?0:1]:r.me));
  if(r.status==='done')ui.text(r.winner==='draw'?'Seri':r.winner===r.me?'Kamu menang':'Lawan menang');
  else if(r.status==='playing')ui.text(r.turn===r.me?'Giliran kamu':'Giliran lawan');
  if(['catur','kotak','reversi'].includes(r.game)){
   const board=ui.card(''),view=screen;
   const names=[r.nameA,r.nameB||'Menunggu'];
   let pending=false;
   board.classList.add('rankedBoard155');
   root.XMS142?.setGame(r.game,board);
   const play=async action=>{
    if(pending||!live()||!ui.still(view)||r.status!=='playing'||r.turn!==r.me)return;
    const i=action.type==='chess'?5*(128*action.f+action.t)+['','q','r','b','n'].indexOf(action.p||''):
     action.type==='resign'?81920:action.i;
    pending=true;board.inert=true;
    try{await request({op:'move',id,i,version:r.moves.length},draw);}
    catch{if(ui.still(view))ui.text('Langkah belum dikonfirmasi. Muat ulang untuk memeriksa.');}
    finally{pending=false;board.inert=false;}
   };
   root.XMS132.render(board,r.game,r.board,names,names[r.me==='X'?0:1],id,r.status!=='playing',play);
   ui.text('Jumlah langkah · '+r.moves.length);
   ui.button('Muat ulang',()=>request({op:'read',id},draw));return;
  }
  const width={ttt:3,c4:7,gomo:11}[r.game],panel=ui.card('');
  panel.style.cssText='display:grid;gap:3px;overflow:auto;grid-template-columns:repeat('+width+',minmax(34px,1fr))';
  Array.from(r.board).forEach((v,i)=>{
   const move=r.game==='c4'?i%width:i;
   const button=ui.button(v==='-'?'·':v,()=>request({op:'move',id,i:move,version:r.moves.length},draw),panel);
   button.setAttribute('aria-label','Petak '+(i+1)+' · '+(v==='-'?'kosong':v));
   button.style.cssText='margin:0;padding:4px;min-height:40px;min-width:32px';
   button.disabled=r.status!=='playing'||r.turn!==r.me||r.board[move]!=='-';
  });
  if(r.moves.length)ui.text('Langkah · '+r.moves.map(i=>i+1).join(' '));
  ui.button('Muat ulang',()=>request({op:'read',id},draw));
 }
}
root.XMS138Server={subscribe,unsubscribe,ranked};})(window);
