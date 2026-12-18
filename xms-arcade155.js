(function(w){
'use strict';
const S=typeof module!=='undefined'?require('./xms-spin155'):w.XMSSpin;
const games=[
 ['dragon','Dragon','#43f0c7',1],['pharaoh','Pharaoh','#5ccbff',1.125],
 ['golden','Golden','#ffd677',1.25],['double','Double Fortune','#ff91af',1.333],
 ['mega','Mega Fortune','#d1a4ff',1.5]
].map(([id,title,color,pitch])=>({id,title,color,pitch,cols:S.sizes[id][0],h:S.sizes[id][1]}));
if(typeof module!=='undefined'){module.exports={games};return;}
const worlds={dragon:'Istana Naga Kerajaan',pharaoh:'Ruang Rahasia Piramida',golden:'Istana Harta Karun',double:'Taman Keberuntungan',mega:'Dimensi Galaksi'};
const U=w.XMS155,{el,button,dialog}=U,d=document;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function settings(g,fx){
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
  el('p','','Login dan koneksi aktif diperlukan. Satu putaran memakai 10 koin simulasi. Tanpa jual beli atau penukaran.'),
  el('p','',worlds[g.id]+' · 3+ Scatter aktif membuka dunia bonus. Setiap pemicu menambah tiga putaran gratis, termasuk saat bonus berlangsung. Peluang dan hadiah tetap sama. Dunia utama kembali saat sisa habis.'),
  el('p','','Suara dan getaran'));
 const haptic=el('input'),label=el('label','','Getaran ');
 haptic.type='checkbox';haptic.checked=localStorage.getItem('slot155.haptic')!=='off';
 haptic.onchange=()=>localStorage.setItem('slot155.haptic',haptic.checked?'on':'off');label.append(haptic);body.append(label);
 for(const [key,name,initial] of [['fx','Efek',60],['music','Musik',0]]){
  const label=el('label','',name),slider=el('input');slider.type='range';
  slider.value=localStorage.getItem('slot155.'+key)??initial;
  slider.oninput=()=>{localStorage.setItem('slot155.'+key,slider.value);fx.quiet();};
  label.append(slider);body.append(label);
 }
 const quality=el('select','u-input');quality.setAttribute('aria-label','Kualitas grafis');
 for(const [id,title] of Object.entries({auto:'Otomatis',eco:'Rendah',balanced:'Sedang',ultra:'Tinggi'}))quality.add(new Option(title,id));
 quality.value=localStorage.getItem('xms_motion144')||'auto';
 quality.onchange=()=>{w.XMS144?.setMode(quality.value);fx.skip();};
 const saver=el('input'),field=el('label','','Hemat baterai ');
 saver.type='checkbox';saver.checked=localStorage.getItem('slot155.battery')==='on';
 saver.onchange=()=>{localStorage.setItem('slot155.battery',saver.checked?'on':'off');fx.skip();};
 field.append(saver);body.append(el('b','','Kualitas grafis'),quality,field);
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
 if(w.XMSCatalog156)throw Error('Slot V156 belum tersedia. Saldo dan riwayat lama tetap tersimpan.');
 const g=games.find(a=>a.id===id);
 if(!g||w!==w.top||!w.XMSOnline?.allowed()||!w.xmsUid?.())throw Error('Periksa login dan koneksi.');
 if(d.querySelector('#arcade155'))return;
 const owner=w.xmsUid(),api=w.XMSWallet;
 let free=0,skipped=false,total=0,usedCount=0,partial=false;
 const summary=el('div','a-summary');summary.setAttribute('role','status');
 function tally(r){
  if(r.free){usedCount++;total+=r.prize;}
  else if(r.freeAward){usedCount=total=0;partial=false;}
 }
 const v=el('dialog','u-game'),header=el('header'),balance=el('small'),board=el('div','a-board'),footer=el('footer'),status=el('div','a-status');
 v.id='arcade155';v.dataset.game=id;
 for(const [name,val] of Object.entries({accent:g.color,cols:g.cols,rows:g.h}))v.style.setProperty('--'+name,val);
 v.setAttribute('aria-label',g.title);status.setAttribute('role','status');
 const glyphs=[],columns=[],mask=el('div','a-mask'),reels=el('div','a-reels');
 mask.append(reels);board.append(mask);
 for(let x=0;x<g.cols;x++){
  const col=el('div','a-column');
  for(let y=0;y<g.h;y++){
   const cell=el('div','a-cell'),glyph=el('i','a-glyph');
   glyph.setAttribute('role','img');cell.style.setProperty('--row',y);cell.append(glyph);col.append(cell);glyphs[g.cols*y+x]=glyph;
  }
  reels.append(col);columns.push(col);
 }
 const stage=el('div','a-stage'),badge=el('div','a-win');
 stage.append(board);v.dataset.mode='account';
 // The same size controls the cell and the sprite. Avoid a second layout read after rotation.
 let edge=0;
 const resize=new ResizeObserver(([entry])=>{
  if(!v.open)return;
  const {width,height}=entry.contentRect;
  const px=Math.max(1,Math.floor(Math.min((width-10)/g.cols,(height-10)/g.h)));
  if(edge===px)return;
  edge=px;
  board.style.setProperty('--edge',px+'px');
  board.style.setProperty('--a-side',Math.max(1,px-6)+'px');
 });
 resize.observe(stage);
 function paint(r,preview=false){
  const {symbols,phase=0}=r;
  const active=new Set(S.tracks(id,phase).flat());
  glyphs.forEach((glyph,i)=>{
   const cell=glyph.parentElement,n=symbols[i];
   if(glyph.dataset.tile!==String(n)){
    glyph.dataset.tile=n;
    glyph.classList.toggle('natural',n>=5);
    glyph.style.setProperty('--symbol',(n%5*25)+'%');
    cell.dataset.family=S.family(n);
    cell.classList.toggle('special',n>=1&&n<=3);
    cell.dataset.special=n===0?'Wild':n===4?'Scatter':'';
   }
   cell.classList.toggle('match',!preview&&r.hits?.includes(i));
   cell.classList.toggle('inactive',!active.has(i));
   const label=S.labels[id][n]+' · '+S.family(n)+(active.has(i)?'':' di luar garis');
   if(glyph.getAttribute('aria-label')!==label)glyph.setAttribute('aria-label',label);
  });
 }
 paint({symbols:Array.from({length:g.cols*g.h},(_,i)=>(i*3+1)%10)},true);
 let running=false,auto=0,ready=false,closed=false,fx;
 const valid=()=>v.open&&!closed&&(owner===w.xmsUid()&&w.XMSOnline.allowed());
 const update=wallet=>{
  if(!Number.isSafeInteger(wallet.free?.[id]??0)||(wallet.free?.[id]??0)<0)throw Error('Periksa riwayat.');
  free=wallet.free[id]??0;
  const amount='Koin '+wallet.balance+(free?' · Free '+free:'');
  const label=free?'Free Spin':'Spin · 10';
  if(balance.textContent!==amount)balance.textContent=amount;
  if(spin.textContent!==label)spin.textContent=label;
 };
 function scene(){
  v.dataset.world=free?'bonus':'main';
  header.querySelector('strong').textContent=free?worlds[id]:g.title;
  fx.world(free>0);
 }
 const onBalance=e=>update(e.detail);
 const stop=()=>{auto=0;};
 const spin=button('Spin · 10',()=>play(1),'gold'),repeat=button('Auto ×5',()=>play(5)),halt=button('Stop',()=>{stop();});
 function controls(){spin.disabled=repeat.disabled=running||!ready;halt.disabled=!running;}
 let endReel=()=>{};
 const skipButton=button('Lewati',()=>{skipped=true;endReel();badge.textContent='';v.getAnimations({subtree:true}).forEach(a=>a.cancel());fx.skip();});
 async function load(){
  status.textContent='Memeriksa saldo…';ready=false;controls();
  try{
   await api.recover();
   const data=await api.request({kind:'resume',game:id});
   if(!valid())return;
   update(data.wallet);scene();
   const previous=data.wallet.bonus?.[id];
   usedCount=previous?.count||0;total=previous?.prize||0;
   partial=!!free&&(!previous||previous.partial);
   const last=data.entries.find(r=>r.spin?.game===id)?.spin;
   if(last?.symbols?.length===glyphs.length){
    const checked=S.score(last.symbols,id,last.phase);
    if(checked.prize!==last.prize||checked.freeAward!==last.freeAward)throw Error('Periksa riwayat.');
    paint(checked);
   }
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
    auto--;summary.textContent='';skipped=false;const beforeFree=free;status.textContent='Memutar…';v.classList.remove('won');
    fx.move(0,false);board.classList.add('rolling');
    badge.textContent='';delete v.dataset.tier;
    const started=performance.now();
    const entry=await api.change({kind:'spin',game:id});
    if(!valid())return;
    const remainingMs=490-(performance.now()-started);
    if(remainingMs>0&&!skipped&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     await new Promise(resolve=>{
      const t=setTimeout(resolve,remainingMs);
      endReel=()=>{clearTimeout(t);resolve();};
     });
     endReel=()=>{};
    }
    if(!valid())return;
    const r=entry.spin;
    if(r?.game!==id||entry.uid!==owner)throw Error('Periksa riwayat.');
    const check=S.score(r.symbols,id,r.phase);
    if(check.prize!==r.prize||check.freeAward!==r.freeAward||Boolean(r.free)!==(beforeFree>0)||
       r.remaining!==beforeFree-Number(beforeFree>0)+check.freeAward)throw Error('Hasil tidak sesuai tabel. Periksa riwayat.');
    tally(r);paint(check);board.classList.remove('rolling');
    if(!skipped&&v.dataset.detail!=='eco')columns.forEach((col,i)=>fx.animate(col,1+i*.15));
    update({balance:entry.after,free:{[id]:r.remaining}});
    w.dispatchEvent(new CustomEvent('slot-balance',{detail:{balance:entry.after,free:{[id]:r.remaining},seq:entry.seq}}));
    const bonus=check.scatter>=4?'Bonus +20':check.scatter>=3?'Scatter':'';
    status.textContent=[r.free?'Free Spin':'Spin','Hadiah '+r.prize,bonus,r.freeAward?'+3 Free Spin':''].filter(Boolean).join(' · ');
    v.classList.toggle('won',r.prize>0);
    const tier=check.tier||bonus;
    badge.textContent=skipped?'':tier;
    if(tier)v.dataset.tier=tier;
    if(!d.hidden&&!skipped){
     fx.move(2,!!badge.textContent);
     fx.reveal(check);
    }
    if(check.freeAward||beforeFree&&!free){
     if(check.freeAward)stop(); // Let the player start the free spins explicitly.
     if(!skipped&&!d.hidden)await fx.cross(!!free,worlds[id]);
     if(!valid())return;
     scene();
     if(!free){
      stop();status.textContent+=' · Bonus selesai';
      summary.textContent=(partial?'Sejak pemulihan':'Total bonus')+' · '+usedCount+' Free Spin · Hadiah '+total;
     }
    }
    if(auto)await delay(1200);
   }
  }catch(e){stop();ready=false;status.textContent=e.message;}
  finally{running=false;board.classList.remove('rolling');controls();queueMicrotask(()=>queueMicrotask(controls));}
 }
 const hide=()=>{if(d.hidden){stop();skipped=true;endReel();fx.skip();}};
 d.addEventListener('visibilitychange',hide);
 function history(){stop();return U.walletDialog();}
 const close=async animate=>{
  if(closed)return;
  closed=true;stop();endReel();fx.skip();
  if(animate===true&&!d.hidden)await fx.leave();
  v.close();
 };
 v.xmsExit=()=>close(true);
 header.append(el('strong','',g.title),balance,button('Aturan',()=>{stop();settings(g,fx);}),button('Keluar',v.xmsExit));
 footer.append(button('Riwayat',history),spin,repeat,halt,skipButton);
 footer.append(button('Cek',()=>{if(!running)return load();}));
 v.append(header,status,stage,footer,badge,summary);d.body.append(v);v.showModal();
 // Stop painting the covered catalog, without unloading Auth or the active session.
 const resumeMusic=!!w._musikCtx;
 w.stopMusikShell?.();
 d.documentElement.classList.add('reels-open155');w.XMS137?.arm();orientation(true);
 fx=w.XMSArcadeFX(v,g);
 const reminder=setInterval(()=>{stop();U.notify('Sudah 15 menit. Luangkan waktu untuk beristirahat.');},900000);
 w.addEventListener('xms-pause',close);w.addEventListener('slot-balance',onBalance);
 v.addEventListener('close',()=>{
  d.documentElement.classList.remove('reels-open155');
  closed=true;stop();endReel();resize.disconnect();d.removeEventListener('visibilitychange',hide);clearInterval(reminder);fx.stop();v.remove();orientation(false);
  if(resumeMusic&&w.xmsMusikAktif?.()&&!d.hidden&&w.XMSOnline.allowed())w.mulaiMusikShell?.();
  w.removeEventListener('xms-pause',close);w.removeEventListener('slot-balance',onBalance);
 },{once:true});
 load();
}
w.XMSSlots=Object.freeze({games,open});
d.addEventListener('DOMContentLoaded',()=>{
 const grid=d.querySelector('.arena-game-grid');if(!grid)return;
 if(w.XMSCatalog156){
  const active=w.XMSCatalog156.catalog;
  const retained=new Set(active.filter(g=>g.category!=='slot').map(g=>g.id));
  for(const card of grid.querySelectorAll('.arena-game')){
   if(!retained.has(card.dataset.game))card.remove();
  }
  for(const g of active.filter(g=>g.category==='slot')){
   const card=el('div','card arena-game u-arcade'),text=el('div');
   card.dataset.game=g.id;
   text.append(el('b','',g.title),el('p','small','Slot simulasi · Belum tersedia'));
   const state=el('button','btn','Terkunci');state.type='button';state.disabled=true;
   state.setAttribute('aria-label',g.title+' belum tersedia');
   card.append(text,state);grid.append(card);
  }
  return;
 }
 for(const g of games){
  const card=el('div','card arena-game u-arcade'),text=el('div'),art=el('div','arena-game-art');
  const im=el('img','x142-catalog-cover');im.alt='';im.loading='lazy';im.src='arc-'+g.id+'-cover.webp';art.append(im);
  card.dataset.game=g.id;text.append(el('b','',g.title),el('p','small','Slot Spin · '+g.cols+' × '+g.h));
  const play=button('Main',()=>w.parent.XMSSlots.open(g.id),'btn');play.setAttribute('aria-label','Main '+g.title);
  card.append(art,text,play);grid.append(card);
 }
},{once:true});
})(typeof window==='undefined'?globalThis:window);
