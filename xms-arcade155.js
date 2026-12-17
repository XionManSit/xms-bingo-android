/* Local skill puzzles. The challenge code is the sole input to the board. */
(function(w){
'use strict';
const games=[
 ['golden','GF','Golden Fortune',3,[1,1,1,1,1],0,'Mahkota','#f6b845'],
 ['double','DP','Double Prosperity',4,[1,2,1,2,1],0,'Teratai','#fb659b'],
 ['dragon','FD','Fortune Dragon',4,[0,1,2,3,2],1,'Naga','#3bdebe'],
 ['pharaoh','PT','Pharaoh Treasure',4,[2,1,0,1,2],-1,'Ankh','#4dbaff'],
 ['mega','MF','Mega Fortune',5,[3,1,2,0,2,3],2,'Bintang','#c697ff']
].map(([id,prefix,title,h,path,link,symbol,color])=>({id,prefix,title,h,path,link,symbol,color,cols:path.length}));
function codeFor(g){
 let v;
 do{v=crypto.getRandomValues(new Uint32Array(1))[0];}while(v>=4294000000);
 return g.prefix+String(v%1000000).padStart(6,'0');
}
function puzzle(code){
 const g=games.find(t=>t.prefix===code.slice(0,2));
 if(!g||!/^[A-Z]{2}\d{6}$/.test(code))throw Error('Masukkan kode dua huruf dan enam angka.');
 const {h,path,link}=g, mod=n=>(n%h+h)%h;
 let seed=Number(code.slice(2))+1;
 function draw(n){
  do{seed=(seed*48271)%2147483647;}while(seed>Math.floor(2147483646/n)*n);
  return (seed-1)%n;
 }
 const offsets=path.map((_,i)=>i?draw(h):1+draw(h-1));
 const tiles=path.map(()=>{
  const rest=[1,2,3,4];
  for(let i=3;i;i--){const j=draw(i+1);[rest[i],rest[j]]=[rest[j],rest[i]];}
  return [0,...rest.slice(0,h-1)];
 });
 const solved=()=>offsets.every(n=>n===0);
 const hint=()=>offsets.findIndex(n=>n!==0);
 let steps=0;
 function spin(i){
  if(!Number.isInteger(i)||i<0||i>=path.length||solved())return false;
  offsets[i]=mod(offsets[i]+1);
  if(i+1<path.length)offsets[i+1]=mod(offsets[i+1]+link);
  steps++;return true;
 }
 return {g,code,hint,spin,solved,get steps(){return steps;},
  row:i=>mod(path[i]+offsets[i]),tile:(i,y)=>tiles[i][mod(y-path[i]-offsets[i])]};
}
if(typeof module!=='undefined'&&module.exports){module.exports={games,puzzle,codeFor};return;}
const U=w.XMS155,{el,button,dialog}=U,d=document,host=()=>w.parent.XMSArcade||w.XMSArcade;
function scores(key){
 try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
}
const key=()=> 'xms155.best.'+(w.parent.xmsUid?.()||'guest');
U.localScores=()=>{
 const items=scores(key()),box=el('section','u-panel');
 box.append(el('b','','Arcade · rekor di perangkat ini'));
 games.forEach(g=>box.append(el('p','',g.title+' · '+(items[g.id]?items[g.id]+' langkah':'Belum selesai'))));
 return box;
};
function how(g){
 const {body}=dialog('Cara bermain');
 body.append(el('p','','Pilih kolom untuk memutar satu langkah ke bawah. Arahkan '+g.symbol+' ke setiap kotak bergaris emas. Susun dari kiri ke kanan.'),
 el('p','',g.link?'Kolom di kanan ikut bergerak '+Math.abs(g.link)+' langkah ke '+(g.link<0?'atas.':'bawah.'):'Setiap kolom bergerak sendiri.'),
 el('p','','Coba selesaikan dengan sesedikit mungkin langkah. Bagikan kode untuk memainkan susunan yang sama. Kode acak lokal menentukan susunan awal. Tanpa taruhan, biaya atau hadiah. Rekor langkah hanya di perangkat ini.'));
}
function open(id,code){
 if(!w.top.XMSOnline?.allowed())return;
 const type=games.find(t=>t.id===id);
 if(!type||d.querySelector('dialog.u-game[open]'))return;
 let game=puzzle(code||codeFor(type));
 if(game.g!==type)throw Error('Kode tidak sesuai permainan.');
 const g=game.g,k=key(),v=el('dialog','u-game'),header=el('header'),info=el('small'),board=el('div','a-board'),footer=el('footer'),status=el('div','a-status');
 w.addEventListener('xms-pause',()=>v.close(),{once:true});v.id='arcade155';v.style.setProperty('--accent',g.color);v.style.setProperty('--cols',g.cols);v.style.setProperty('--rows',g.h);v.dataset.arcade=id;
 v.setAttribute('aria-label',g.title);status.setAttribute('role','status');
 const challenge=button(game.code,async b=>{
  try{await navigator.clipboard.writeText(game.code);status.textContent='Kode disalin';}
  catch{status.textContent='Kode tantangan '+game.code;}
 });
 challenge.setAttribute('aria-label','Salin kode tantangan');
 const next=button('Papan baru',()=>{game=puzzle(codeFor(g));challenge.textContent=game.code;draw();},'gold');
 header.append(button('Keluar',()=>v.close()),el('strong','',g.title),challenge,button('Aturan',()=>how(g)));
 footer.append(info,button('Petunjuk',()=>{
  const i=game.hint();if(i<0)return;
  status.textContent='Putar kolom '+(i+1);board.children[i].focus();
 }),button('Ulang',()=>{game=puzzle(game.code);draw();}),next);
 v.append(header,status,board,footer);d.body.append(v);
 const fx=w.XMSArcadeFX?.(v,g);
 function draw(moved=-1){
  const done=game.solved();
  for(let i=0;i<g.cols;i++){
   let b=board.children[i];
   if(!b){
    b=el('button','a-column');b.type='button';
    let previous=-Infinity;
    b.onclick=()=>{
     const now=performance.now();if(now-previous<100)return;
     if(game.spin(i)){previous=now;draw(i);fx?.move(i,game.solved());}
    };board.append(b);
   }
   b.disabled=done;
   b.setAttribute('aria-label','Putar kolom '+(i+1)+'. '+g.symbol+' di baris '+(game.row(i)+1)+', target '+(g.path[i]+1));
   b.replaceChildren();
   for(let y=0;y<g.h;y++){
    const target=g.path[i]===y,s=game.tile(i,y),cell=el('span','a-cell'+(target?' target':'')+(target&&!s?' match':''));
    cell.style.setProperty('--row',String(y));
    const glyph=el('i','a-glyph');glyph.dataset.tile=s;cell.append(glyph);b.append(cell);
   }
   b.append(el('span','a-spin','Spin '+(i+1)));
   if(i===moved||g.link&&i===moved+1&&moved>=0)fx?.animate(b,i===moved?1:g.link);
  }
  info.textContent=game.steps+' langkah';
  status.textContent='Susun '+g.symbol+' di kotak emas'+(g.link?' · kanan ikut '+(g.link>0?'↓':'↑')+Math.abs(g.link):'');
  if(!done)status.prepend(el('i'));
  v.classList.toggle('won',done);
  if(done){
   status.textContent='Pola sempurna! · '+game.steps+' langkah';
   const best=scores(k);
   if(!best[id]||game.steps<best[id]){
    best[id]=game.steps;
    try{localStorage.setItem(k,JSON.stringify(best));status.textContent+=' · Rekor baru';}catch{}
   }
   next.focus();
  }
 }
 draw();v.showModal();fx?.scale();w.parent.XMS137?.arm();
 const own=!d.fullscreenElement;
 if(own&&d.documentElement.requestFullscreen)d.documentElement.requestFullscreen().then(()=>{
  if(v.open)return screen.orientation?.lock?.('landscape');
  return d.exitFullscreen();
 }).catch(()=>{});
 v.addEventListener('close',()=>{
  fx?.stop();v.remove();
  if(own&&d.fullscreenElement===d.documentElement){screen.orientation?.unlock?.();d.exitFullscreen().catch(()=>{});}
 },{once:true});
}
function choose(){
 if(!w.top.XMSOnline?.allowed())return;
 const {body,v}=dialog('Arcade');
 const input=el('input','u-input');input.placeholder='Kode tantangan, misalnya GF004218';input.maxLength=8;
 input.setAttribute('aria-label','Kode tantangan');
 body.append(input,button('Buka tantangan',()=>{
  const code=input.value.trim().toUpperCase(),p=puzzle(code);v.close();open(p.g.id,code);
 }));
 for(const g of games){const choice=button(g.title+' · '+g.cols+'×'+g.h,()=>{v.close();open(g.id);},'a-choice '+g.id);
  choice.style.setProperty('background-image','url(arc-'+g.id+'-cover.webp)','important');body.append(choice);
 }
}
function picker(body){
 if(body&&!body.querySelector('.a-pick'))body.prepend(button('Arcade · 5 tantangan gratis',()=>host().choose(),'a-pick'));
}
w.XMSArcade={games,open,choose,picker};
async function launch(id){
 if(U.settings&&U.active()&&navigator.onLine){
  const cfg=await U.settings().catch(()=>null);
  if(cfg?.pause)return U.notify('Arcade sedang dalam pemeliharaan.');
 }
 if(id)host().open(id);else host().choose();
}
function start(){
 picker(d.querySelector('#v134BotGame')?.parentElement);
 const grid=d.querySelector('.arena-game-grid');if(!grid)return;
 for(const g of games){
  const card=el('div','card arena-game u-arcade'),text=el('div'),art=el('div','arena-game-art');
  const im=el('img','x142-catalog-cover');im.alt='';im.loading='lazy';im.src='arc-'+g.id+'-cover.webp';art.append(im);
  card.dataset.game=g.id;text.append(el('b','',g.title),el('p','small','Arcade · '+g.cols+'×'+g.h));
  const play=button('Main',()=>launch(g.id),'btn');play.setAttribute('aria-label','Main '+g.title);
  card.append(art,text,play);grid.append(card);
 }
 d.querySelector('.v134entry')?.append(button('Arcade · tantangan gratis',()=>launch(),'a-pick'));
}
d.addEventListener('DOMContentLoaded',start,{once:true});
})(typeof window==='undefined'?globalThis:window);
