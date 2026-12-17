(function(w){
'use strict';
const S=typeof module!=='undefined'?require('./xms-spin155'):w.XMSSpin;
const games=[
 ['dragon','Dragon','#43f0c7',1],['pharaoh','Pharaoh','#5ccbff',1.125],
 ['golden','Golden','#ffd677',1.25],['double','Double Fortune','#ff91af',1.333],
 ['mega','Mega Fortune','#d1a4ff',1.5]
].map(([id,title,color,pitch])=>({id,title,color,pitch,cols:S.sizes[id][0],h:S.sizes[id][1]}));
if(typeof module!=='undefined'){module.exports={games};return;}
const U=w.XMS155,{el,button,dialog}=U,d=document;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function settings(g){
 const {body}=dialog('Aturan · '+g.title);
 const legend=el('div','slot-legend');
 legend.style.setProperty('--sheet','url(arc-'+g.id+'.webp)');
 legend.style.setProperty('--natural','url(arc-'+g.id+'-natural.webp)');
 S.weights.forEach((rate,i)=>{
  const label=S.family(i)+(i>0&&i<4?' ★':'')+' '+rate+'%';
  const item=el('span'),glyph=el('i','a-glyph');
  glyph.dataset.tile=i;glyph.style.setProperty('--symbol',(i%5*25)+'%');if(i>=5)glyph.classList.add('natural');item.append(glyph,el('small','',label),el('small','',S.labels[g.id][i]));legend.append(item);
 });
 const table=el('table','prizes');
 for(const [name,pay] of [['Kombinasi','Hadiah'],['3 / 4 / 5 satu huruf','10 / 25 / 60'],['3+ Scatter','3 Free Spin'],['4+ Scatter','Tambahan 20']]){
  const row=el('tr');row.append(el('td','',name),el('td','',pay));table.append(row);
 }
 body.append(legend,table,
  el('p','','Cocokkan huruf A, B atau C dari kiri meski gambarnya berbeda. ★ menandai Special. Huruf yang sama membayar hadiah yang sama. Total A 34%, B 30%, C 26%, Wild 5%, Scatter 5%.'),
 el('p','','Tiga garis terang, masing-masing lima petak. Posisi garis diundi sebelum simbol. Baca setiap garis dari kiri. Petak redup di luar garis tidak dihitung, termasuk Scatter. Wild menggantikan A, B atau C. Scatter mengakhiri rangkaian.'),
  el('p','','Peluang per garis 13,1735%. Peluang 3+ Scatter 3,6200% dan 4+ Scatter 0,5467% per putaran. Hadiah kotor mulai 10 Normal, 25 Big, 60 Mega dan 100 Super. Putaran gratis dipakai lebih dulu.'),
  el('p','','Latihan lokal gratis tanpa saldo akun. Layanan akun membutuhkan server terverifikasi. Biaya di mode akun 10 koin simulasi. Tanpa jual beli atau penukaran.'),
  el('p','','Suara dan getaran'));
 const haptic=el('input'),label=el('label','','Getaran ');
 haptic.type='checkbox';haptic.checked=localStorage.getItem('slot155.haptic')!=='off';
 haptic.onchange=()=>localStorage.setItem('slot155.haptic',haptic.checked?'on':'off');label.append(haptic);body.append(label);
 for(const [key,name,initial] of [['fx','Efek',60],['music','Musik',0]]){
  const label=el('label','',name),slider=el('input');slider.type='range';
  slider.value=localStorage.getItem('slot155.'+key)??initial;
  slider.oninput=()=>localStorage.setItem('slot155.'+key,slider.value);
  label.append(slider);body.append(label);
 }
}
function orientation(enable){
 const bridge=w.Capacitor?.Plugins?.XmsNative;
 if(bridge){bridge.slotMode({enable}).catch(()=>{});return;}
 if(enable){
  if(!d.fullscreenElement)d.documentElement.requestFullscreen?.().then(()=>{
   if(d.querySelector('#arcade155[open]'))return screen.orientation?.lock?.('landscape');
   return d.exitFullscreen();
  }).catch(()=>{});
 }else{
  screen.orientation?.unlock?.();
  if(d.fullscreenElement)d.exitFullscreen().catch(()=>{});
 }
}
function localRand(limit){
 const data=new Uint32Array(1),max=2**32-(2**32%limit);
 do{crypto.getRandomValues(data);}while(data[0]>=max);
 return data[0]%limit;
}
function open(id,practice=false){
 const g=games.find(a=>a.id===id);
 if(!g||w!==w.top||(!practice&&!w.XMSOnline?.allowed()))throw Error('Periksa login dan koneksi.');
 if(d.querySelector('#arcade155'))return;
 const owner=practice?null:w.xmsUid(),api=practice?null:w.XMSWallet,records=[];
 let free=0;
 const v=el('dialog','u-game'),header=el('header'),balance=el('small'),board=el('div','a-board'),footer=el('footer'),status=el('div','a-status');
 v.id='arcade155';v.dataset.game=id;
 for(const [name,val] of Object.entries({accent:g.color,cols:g.cols,rows:g.h}))v.style.setProperty('--'+name,val);
 v.setAttribute('aria-label',g.title);status.setAttribute('role','status');
 const glyphs=[],columns=[];
 for(let x=0;x<g.cols;x++){
  const col=el('div','a-column');
  for(let y=0;y<g.h;y++){
   const cell=el('div','a-cell'),glyph=el('i','a-glyph');
   cell.style.setProperty('--row',y);cell.append(glyph);col.append(cell);glyphs[g.cols*y+x]=glyph;
  }
  board.append(col);columns.push(col);
 }
 const stage=el('div','a-stage'),badge=el('div','a-win');
 stage.append(board);v.dataset.mode=practice?'practice':'account';
 function scale(){
  const px=Math.floor(Math.min((stage.clientWidth-10)/g.cols,(stage.clientHeight-10)/g.h));
  board.style.setProperty('--edge',Math.max(1,px)+'px');
 }
 const resize=new ResizeObserver(scale);resize.observe(stage);
 function paint(r,preview=false){
  const {symbols,phase=0}=r;
  const active=new Set(S.tracks(id,phase).flat());
  glyphs.forEach((glyph,i)=>{
   const cell=glyph.parentElement,n=symbols[i];
   glyph.dataset.tile=n;
   glyph.classList.toggle('natural',n>=5);
   glyph.style.setProperty('--symbol',(n%5*25)+'%');
   cell.dataset.family=S.family(n);
   cell.classList.toggle('special',n>=1&&n<=3);
   cell.classList.toggle('match',!preview&&r.hits?.includes(i));
   cell.classList.toggle('inactive',!active.has(i));
   cell.dataset.special=n===0?'Wild':n===4?'Scatter':'';
   glyph.setAttribute('role','img');
   glyph.setAttribute('aria-label',S.labels[id][n]+' · '+S.family(n)+(active.has(i)?'':' di luar garis'));
  });
 }
 paint({symbols:Array.from({length:g.cols*g.h},(_,i)=>(i*3+1)%10)},true);
 let running=false,auto=0,ready=false,closed=false,fx;
 const valid=()=>v.open&&!closed&&(practice||owner===w.xmsUid()&&w.XMSOnline.allowed());
 const update=wallet=>{balance.textContent='Koin '+wallet.balance+' · Free '+(wallet.free[id]||0);};
 const onBalance=e=>update(e.detail);
 const stop=()=>{auto=0;};
 const spin=button(practice?'Spin gratis':'Spin · 10',()=>play(1),'gold'),repeat=button('Auto ×5',()=>play(5)),halt=button('Stop',()=>{stop();skip();});
 function controls(){spin.disabled=repeat.disabled=running||!ready;halt.disabled=!running;}
 let skip=()=>{};
 const skipButton=button('Lewati',()=>{badge.textContent='';skip();v.getAnimations({subtree:true}).forEach(a=>a.cancel());fx.skip();});
 async function load(){
  if(practice){
   ready=true;balance.textContent='Latihan · Gratis';status.textContent='Tiga garis terang · Tanpa saldo akun';controls();return;
  }
  status.textContent='Memeriksa saldo…';ready=false;controls();
  try{
   await api.recover();
   const data=await api.request({kind:'history'});
   if(!valid())return;
   update(data.wallet);
   const last=data.entries.find(r=>r.spin?.game===id)?.spin;
   if(last?.symbols.length===glyphs.length)paint(last);
   status.textContent=last?'Hasil terakhir · Hadiah '+last.prize:'Simulasi gratis · Tanpa nilai uang';
   ready=true;
  }catch(e){status.textContent=e.message;}
  controls();
 }
 async function play(count){
  if(!valid()||!ready||running)return;
  running=true;auto=count;controls();
  try{
   while(auto&&valid()&&!d.hidden){
    auto--;status.textContent='Memutar…';v.classList.remove('won');
    fx.move(0,false);board.classList.add('rolling');
    badge.textContent='';delete v.dataset.tier;
    let entry;
    if(practice){
     const r=S.draw(id,localRand);
     const used=free>0;free+=r.freeAward-Number(used);
     entry={uid:null,spin:{...r,game:id,free:used,remaining:free}};
     records.unshift(entry.spin);records.length=Math.min(records.length,30);
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches)await new Promise(resolve=>{
      const tid=setTimeout(resolve,560);skip=()=>{clearTimeout(tid);resolve();};
     });
    }else entry=await api.change({kind:'spin',game:id});
    if(!valid())return;
    const r=entry.spin;
    if(r?.game!==id||entry.uid!==owner)throw Error('Periksa riwayat.');
    const check=S.score(r.symbols,id,r.phase);
    if(check.prize!==r.prize||check.freeAward!==r.freeAward)throw Error('Hasil tidak sesuai tabel. Periksa riwayat.');
    paint(check);board.classList.remove('rolling');
    columns.forEach((col,i)=>fx.animate(col,1+i*.15));
    if(practice)balance.textContent='Latihan · Free '+free;
    else{
     update({balance:entry.after,free:{[id]:r.remaining}});
     w.dispatchEvent(new CustomEvent('slot-balance',{detail:{balance:entry.after,free:{[id]:r.remaining},seq:entry.seq}}));
    }
    const bonus=check.scatter>=4?'Bonus +20':check.scatter>=3?'Scatter':'';
    status.textContent=[r.free?'Free Spin':'Spin','Hadiah '+r.prize,bonus,r.freeAward?'+3 Free Spin':''].filter(Boolean).join(' · ');
    v.classList.toggle('won',r.prize>0);
    badge.textContent=check.tier||bonus;
    if(badge.textContent)v.dataset.tier=badge.textContent;
    if(!d.hidden){
     fx.move(2,!!badge.textContent);
     fx.reveal(check);
    }
    if(auto)await delay(1200);
   }
  }catch(e){stop();status.textContent=e.message;}
  finally{running=false;board.classList.remove('rolling');controls();}
 }
 const hide=()=>{if(d.hidden){stop();skip();}};
 d.addEventListener('visibilitychange',hide);
 function history(){
  stop();if(!practice)return U.walletDialog();
  const {body}=dialog('Riwayat latihan');
  body.append(el('p','','Hanya sesi ini · tanpa transaksi akun'));
  if(!records.length)body.append(el('p','','Belum ada putaran.'));
  for(const r of records)body.append(el('div','u-state',[r.free?'Free Spin':'Spin',r.tier||'Hadiah',r.prize,r.freeAward?'3 Free Spin':''].filter(x=>x!=='').join(' · ')));
 }
 const close=()=>{closed=true;stop();v.close();};
 header.append(el('strong','',g.title),balance,button('Aturan',()=>{stop();settings(g);}),button('Keluar',close));
 footer.append(button('Riwayat',history),spin,repeat,halt,skipButton);
 if(!practice)footer.append(button('Cek',()=>{if(!running)return load();}));
 v.append(header,status,stage,footer,badge);d.body.append(v);v.showModal();w.XMS137?.arm();orientation(true);scale();
 fx=w.XMSArcadeFX(v,g);
 const reminder=setInterval(()=>{stop();U.notify('Sudah 15 menit. Luangkan waktu untuk beristirahat.');},900000);
 if(!practice){w.addEventListener('xms-pause',close);w.addEventListener('slot-balance',onBalance);}
 v.addEventListener('close',()=>{
  closed=true;stop();skip();resize.disconnect();d.removeEventListener('visibilitychange',hide);clearInterval(reminder);fx.stop();v.remove();orientation(false);
  w.removeEventListener('xms-pause',close);w.removeEventListener('slot-balance',onBalance);
 },{once:true});
 load();
}
function choose(){
 const {v,body}=dialog('Latihan offline');
 body.append(el('p','','Gratis · hasil hanya sesi ini. Koin akun terkunci selama beta.'));
 for(const g of games){
  const item=button(g.title+' · '+g.cols+' × '+g.h,()=>{v.close();open(g.id,true);},'a-choice');
  item.style.setProperty('background-image','url(arc-'+g.id+'-cover.webp)','important');body.append(item);
 }
}
w.XMSSlots={games,open,choose,practice:id=>open(id,true)};
d.addEventListener('DOMContentLoaded',()=>{
 const guest=d.getElementById('areaTombolLoginDaftar');
 if(guest)guest.append(button('Latihan offline · 5 slot',()=>w.parent.XMSSlots.choose(),'practice155'));
 const grid=d.querySelector('.arena-game-grid');if(!grid)return;
 for(const g of games){
  const card=el('div','card arena-game u-arcade'),text=el('div'),art=el('div','arena-game-art');
  const im=el('img','x142-catalog-cover');im.alt='';im.loading='lazy';im.src='arc-'+g.id+'-cover.webp';art.append(im);
  card.dataset.game=g.id;text.append(el('b','',g.title),el('p','small','Slot Spin · '+g.cols+' × '+g.h));
  const play=button('Latihan',()=>w.parent.XMSSlots.practice(g.id),'btn');play.setAttribute('aria-label','Latihan '+g.title);
  card.append(art,text,play);grid.append(card);
 }
},{once:true});
})(typeof window==='undefined'?globalThis:window);
