(function(w){
'use strict';
const games=[
 ['dragon','Dragon','#43f0c7',1],['pharaoh','Pharaoh','#5ccbff',1.125],
 ['golden','Golden','#ffd677',1.25],['double','Double Fortune','#ff91af',1.333],
 ['mega','Mega Fortune','#d1a4ff',1.5]
].map(([id,title,color,pitch])=>({id,title,color,pitch,cols:5,h:3}));
if(typeof module!=='undefined'){module.exports={games};return;}
const U=w.XMS155,{el,button,dialog}=U,d=document;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function settings(g){
 const {body}=dialog('Aturan · '+g.title);
 const legend=el('div','slot-legend');
 legend.style.setProperty('--sheet','url(arc-'+g.id+'.webp)');
 ['Wild 5%','A 34%','B 30%','C 26%','Scatter 5%'].forEach((label,i)=>{
  const item=el('span'),glyph=el('i','a-glyph');
  glyph.dataset.tile=i;glyph.style.setProperty('--symbol',(i*25)+'%');item.append(glyph,el('small','',label));legend.append(item);
 });
 body.append(legend,el('p','','Setiap petak diundi secara independen di server. Satu Spin memakai 10 koin simulasi. Tidak ada nilai uang, penjualan atau penukaran.'),
  el('p','','Tiga garis horizontal dari kiri. 3, 4 atau 5 simbol sama memberi 10, 25 atau 60 koin per garis. Wild menggantikan A, B atau C. Lima Wild juga memberi 60.'),
  el('p','','Minimal 3 Scatter di mana saja memberi 3 Free Spin khusus judul ini. Minimal 4 juga memberi 20 koin. Putaran gratis otomatis dipakai lebih dulu. Stop membatalkan putaran berikutnya.'),
  el('p','','Atur volume lokal'));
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
function open(id){
 const g=games.find(a=>a.id===id);
 if(!g||w!==w.top||!w.XMSOnline?.allowed())throw Error('Periksa login dan koneksi.');
 if(d.querySelector('#arcade155'))return;
 const owner=w.xmsUid(),api=w.XMSWallet;
 const v=el('dialog','u-game'),header=el('header'),balance=el('small'),board=el('div','a-board'),footer=el('footer'),status=el('div','a-status');
 v.id='arcade155';v.dataset.game=id;
 for(const [name,val] of Object.entries({accent:g.color,cols:5,rows:3}))v.style.setProperty('--'+name,val);
 v.setAttribute('aria-label',g.title);status.setAttribute('role','status');
 const glyphs=[],columns=[];
 for(let x=0;x<5;x++){
  const col=el('div','a-column');
  for(let y=0;y<3;y++){
   const cell=el('div','a-cell'),glyph=el('i','a-glyph');
   cell.style.setProperty('--row',y);cell.append(glyph);col.append(cell);glyphs[5*y+x]=glyph;
  }
  board.append(col);columns.push(col);
 }
 function paint(symbols,lines=[]){
  glyphs.forEach((glyph,i)=>{
   glyph.dataset.tile=symbols[i];glyph.parentElement.classList.toggle('match',lines.includes(Math.floor(i/5)));
   glyph.setAttribute('aria-label',['Wild','A','B','C','Scatter'][symbols[i]]);
  });
 }
 paint([1,4,3,0,2,2,3,0,1,4,0,2,1,4,3]);
 let running=false,auto=0,ready=false,closed=false,fx;
 const valid=()=>v.open&&!closed&&owner===w.xmsUid()&&w.XMSOnline.allowed();
 const update=wallet=>{balance.textContent='Koin '+wallet.balance+' · Free '+(wallet.free[id]||0);};
 const onBalance=e=>update(e.detail);
 const stop=()=>{auto=0;};
 const spin=button('Spin · 10',()=>play(1),'gold'),repeat=button('Auto ×5',()=>play(5)),halt=button('Stop',stop);
 function controls(){spin.disabled=repeat.disabled=running||!ready;halt.disabled=!running;}
 async function load(){
  status.textContent='Memeriksa saldo…';ready=false;controls();
  try{
   await api.recover();
   const data=await api.request({kind:'history'});
   if(!valid())return;
   update(data.wallet);
   const last=data.entries.find(r=>r.spin?.game===id)?.spin;
   if(last)paint(last.symbols,last.lines);
   status.textContent=last?'Hasil terakhir · Hadiah '+last.prize:'Simulasi gratis · Tanpa nilai uang';
   ready=true;
  }catch(e){status.textContent=e.message;}
  controls();
 }
 async function play(count){
  if(!valid()||!ready||running)return;
  running=true;auto=count;controls();
  try{
   while(auto&&valid()){
    auto--;status.textContent='Memutar…';v.classList.remove('won');
    fx.move(0,false);board.classList.add('rolling');
    const entry=await api.change({kind:'spin',game:id});
    if(!valid())return;
    const r=entry.spin;
    if(r?.game!==id||entry.uid!==owner)throw Error('Periksa riwayat.');
    paint(r.symbols,r.lines);board.classList.remove('rolling');
    columns.forEach((col,i)=>fx.animate(col,1+i*.15));
    update({balance:entry.after,free:{[id]:r.remaining}});
    w.dispatchEvent(new CustomEvent('slot-balance',{detail:{balance:entry.after,free:{[id]:r.remaining},seq:entry.seq}}));
    status.textContent=(r.free?'Free Spin':'Spin')+' · Hadiah '+r.prize+(r.freeAward?' · +3 Free Spin':'');
    v.classList.toggle('won',r.prize>0);fx.move(2,r.prize>0);
    if(auto)await delay(1200);
   }
  }catch(e){stop();status.textContent=e.message;}
  finally{running=false;board.classList.remove('rolling');controls();}
 }
 const close=()=>{closed=true;stop();v.close();};
 header.append(el('strong','',g.title),balance,button('Aturan',()=>{stop();settings(g);}),button('Keluar',close));
 footer.append(button('Riwayat',()=>{stop();return U.walletDialog();}),spin,repeat,halt,button('Cek',()=>{if(!running)return load();}));
 v.append(header,status,board,footer);d.body.append(v);v.showModal();w.XMS137?.arm();orientation(true);
 fx=w.XMSArcadeFX(v,g);
 const reminder=setInterval(()=>{stop();U.notify('Sudah 15 menit. Luangkan waktu untuk beristirahat.');},900000);
 w.addEventListener('xms-pause',close);w.addEventListener('slot-balance',onBalance);
 v.addEventListener('close',()=>{
  closed=true;stop();clearInterval(reminder);fx.stop();v.remove();orientation(false);
  w.removeEventListener('xms-pause',close);w.removeEventListener('slot-balance',onBalance);
 },{once:true});
 load();
}
w.XMSSlots={games,open};
d.addEventListener('DOMContentLoaded',()=>{
 const grid=d.querySelector('.arena-game-grid');if(!grid)return;
 for(const g of games){
  const card=el('div','card arena-game u-arcade'),text=el('div'),art=el('div','arena-game-art');
  const im=el('img','x142-catalog-cover');im.alt='';im.loading='lazy';im.src='arc-'+g.id+'-cover.webp';art.append(im);
  card.dataset.game=g.id;text.append(el('b','',g.title),el('p','small','Slot Spin · 5 × 3'));
  const play=button('Main',()=>w.parent.XMSSlots.open(g.id),'btn');play.setAttribute('aria-label','Main '+g.title);
  card.append(art,text,play);grid.append(card);
 }
},{once:true});
})(typeof window==='undefined'?globalThis:window);
