/* V154 • Local presentation. Never reads account storage or the network. */
(function(root){
'use strict';
const d=document, html=d.documentElement, page=html.dataset.ui;
const one=(s,el=d)=>el.querySelector(s);
const all=(s,el=d)=>el.querySelectorAll(s);
function node(tag,cls,text){
 const e=d.createElement(tag);e.className=cls;
 if(text!==undefined)e.textContent=text;
 return e;
}
function picture(src,cls){
 const e=node('img',cls); e.alt='';e.decoding='async';e.draggable=false;
 e.src=src;return e;
}
const scenes=[
 [/statistik|riwayat|diagnostik|aktivitas|rekap|laporan/i,'stats'],
 [/turnamen|bagan|kompetisi|liga/i,'trophy'],
 [/ranking|peringkat|hadiah|lencana/i,'podium'],
 [/chat|pesan|bantuan|tiket|undangan/i,'chat'],
 [/admin|keamanan|blokir|privasi|cadangan|backup|hapus|akun/i,'command'],
 [/profil|avatar|level|toko|personalisasi/i,'crest'],
 [/latihan|bot/i,'bot'],[/room|klub|komunitas|teman|favorit|replay/i,'club']
];
function scene(title){return scenes.find(([re])=>re.test(title))?.[1]||'gate';}
function feature(host,key,caption){
 if(!host||one(':scope > .lux-feature',host))return;
 const panel=node('div','lux-feature');
 panel.append(picture('lux-'+key+'.webp','lux-photo'));
 if(caption)panel.append(node('strong','',caption));
 host.prepend(panel);
}
function section(host,title){
 if(!host)return;
 const key=scene(title);
 host.dataset.scene=key;
 const header=one('header',host);
 if(!header)return;
 // Keep practice controls within reach on compact screens.
 if(!/latihan lokal/i.test(title)){
  const badge=picture('lux-'+key+'.webp','lux-insignia');
  badge.width=42;badge.height=42;header.prepend(badge);
 }
 for(const b of all('button',header)){
  const label=b.textContent.trim();
  if(label==='⌂'||label==='✕')b.setAttribute('aria-label',label==='⌂'?'Menu utama':'Tutup');
 }
 if(!html.hasAttribute('data-v150-motion'))return;
 header.animate?.([{opacity:.5,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],{duration:185,easing:'ease-out'});
}
function metric(host,s){
 const group=node('div','lux-metrics');
 for(const [label,value] of [['Main',s.played],['Menang',s.wins],['Rasio',s.rate+'%']]){
  const item=node('div','');item.append(node('strong','',value),node('small','',label));group.append(item);
 }
 const bar=node('progress','lux-rate');bar.max=100;bar.value=s.rate;bar.setAttribute('aria-label','Persentase kemenangan');
 host.append(group,bar);
}
function rank(host,r,i,tier){
 const row=node('div','lux-rank'), who=node('div','');
 who.append(node('strong','',r.n),node('small','',tier+' · '+r.wins+' menang'));
 row.append(node('b','',i+1),who,node('strong','',r.points+' poin'));host.append(row);
}
function message(host,x,mine){
 const bubble=node('article','lux-chat'+(mine?' mine':''));
 const time=new Date(x.time).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
 bubble.append(node('strong','',x.name),node('small','',time),node('p','',x.text));
 host.append(bubble);
}
function addIcon(host,key){
 if(!host||one(':scope > .lux-tile',host)||!root.XMSArt143?.['icon-'+key])return;
 const img=picture(root.XMSArt143['icon-'+key],'lux-tile');img.width=34;img.height=34;
 host.prepend(img);
}
function roomSelect(select){
 if(!select||select.closest('.lux-select'))return;
 const wrap=node('div','lux-select');select.before(wrap);wrap.append(select);
 function refresh(){one('.lux-tile',wrap)?.remove();addIcon(wrap,select.value);}
 refresh();select.addEventListener('change',refresh);
}
function gameArt(key,cls){
 const img=picture(root.XMS142.asset(key),cls);img.width=40;img.height=40;
 return img;
}
function drawGrid(mat,g){
 if(!mat||mat.parentElement.classList.contains('lux-mat'))return;
 const box=node('div','lux-mat');mat.before(box);box.append(mat);gridArt(box,g);
}
function gridArt(box,type){
 if(!box||one(':scope > .lux-inlay',box))return;
 const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','lux-inlay');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');
 // All contours are local, including the cross on the 52-space perimeter track.
 const geometry={
  ttt:'M33 4V96M67 4V96M4 33H96M4 67H96',
  ludo:'M43 11H57V43H89V57H57V89H43V57H11V43H43Z M43 43L57 57M57 43L43 57 M15 15H36V36H15ZM64 15H85V36H64ZM15 64H36V85H15ZM64 64H85V85H64Z',
  kapal:'M50 0V100M0 50H100M0 0L100 100M0 100L100 0M50 8A42 42 0 1 1 49.99 8M50 22A28 28 0 1 1 49.99 22M50 36A14 14 0 1 1 49.99 36',
  gomo:Array.from({length:11},(_,i)=>'M'+(i*100+50)/11+' 4V96M4 '+(i*100+50)/11+'H96').join('')
 };
 const p=d.createElementNS(svg.namespaceURI,'path');
 p.setAttribute('d',geometry[type]);svg.append(p);box.append(svg);
}
function ball(el,number,max=75){
 if(!el)return;
 const n=Number(number);
 const active=Number.isInteger(n)&&n>=1&&n<=max;
 el.classList.toggle('lux-ball',active);
 if(!active){delete el.dataset.ballArt;el.style.removeProperty('--lux-ball');return;}
 const key=['ball-red','ball-orange','ball-yellow','ball-green','obj-bingo-ball'][Math.floor((n-1)*5/max)];
 const src=root.XMSArt143?.[key];
 if(src&&el.dataset.ballArt!==key){
  el.dataset.ballArt=key;
  el.style.setProperty('--lux-ball','url("'+src+'")');
 }
}
function board(el,g){
 if(!el||g!==el.dataset.game142)return;
 const find=s=>one(s,el),each=(s,f)=>all(s,el).forEach(f),practice=el.id==='v134BotBoard';
 const header=find('.ng-head > b');
 if(header)addIcon(header,g);
 if(practice&&find(':scope > p[role=status]')){
  const text=find(':scope > p[role=status]');text.classList.add('lux-score');
  addIcon(text,g);
 }
 switch(g){
  case 'bingo75':case 'multi':case 'kilat':{
   const current=find('.x142-called');
   if(current)ball(current,current.textContent,g==='bingo75'?75:25);
   const mat=find('.v135grid,#kilatKartu')||(!practice&&el.matches('.grid')?el:null);
   if(mat&&practice&&g!=='kilat'&&!mat.previousElementSibling?.classList.contains('lux-bingo')){
    const bar=node('div','lux-bingo');bar.setAttribute('aria-hidden','true');
    for(const c of 'BINGO')bar.append(node('b','',c));
    mat.before(bar);
   }
   each('.v135grid button,.cell,#kilatKartu > *',(e,i)=>e.style.setProperty('--lane',String(i%5)));
   break;
  }
  case 'ttt':drawGrid(find('.v134board,.ttt'),g);break;
  case 'gomo':drawGrid(find('.v135grid,.gomo'),g);break;
  case 'ludo':{
   // Preserve the track's exact 52 children for index-based placement.
   const track=find('.x143-ludo-track');
   if(track&&!track.parentElement.classList.contains('lux-ludo')){
    const wrap=node('div','lux-ludo');track.before(wrap);wrap.append(track);gridArt(wrap,g);
    ['red','blue','green','yellow'].forEach(color=>wrap.append(gameArt('pawn-'+color,'lux-home')));
   }break;
  }
  case 'kapal':each('.ng-grid',grid=>{
   if(!grid.parentElement.classList.contains('lux-sonar')){
    const frame=node('div','lux-sonar');grid.before(frame);frame.append(grid);gridArt(frame,g);
   }
  });break;
  case 'catur':each('.ng-grid > *',(e,i)=>{
   e.dataset.square=(Math.floor(i/8)+i)%2?'dark':'light';
   const data=JSON.parse(e.dataset.action||'{}');
   if(Number.isInteger(data.i)){
    const square='abcdefgh'[data.i&7]+(8-(data.i>>4));
    const piece=e.querySelector('img')?.alt||e.textContent.trim()||'kosong';
    e.setAttribute('aria-label',square+' · '+piece);
   }
   if(i%8===0&&Number.isInteger(data.i))e.dataset.rank=8-(data.i>>4);
   if(e.style.backgroundColor==='rgb(250, 204, 21)')e.dataset.hint='selected';
   if(e.style.backgroundColor==='rgb(134, 239, 172)')e.dataset.hint='target';
  });break;
  case 'warna':each('.x142-card-face',e=>{
   if(!e.dataset.pip)e.dataset.pip=e.textContent.trim().slice(-2);
  });break;
  case 'kotak':each('.ng-dots button',b=>{b.dataset.edge=b.textContent.trim()==='━'?'h':'v';});break;
  case 'tebak':{
   const input=find('#v135input,#inputTebak');
   if(input&&practice&&!find('.lux-range')){
    const r=node('div','lux-range');r.append(gameArt('obj-target',''),node('b','',input.min||'1'),node('i',''),node('b','',input.max||'100'));input.before(r);
   }break;
  }
  case 'kata':{
   const input=find('#v135input,#inputKata');
   if(input&&!find('.lux-letters')){
    const row=node('div','lux-letters');row.setAttribute('aria-hidden','true');
    for(let i=0;i<5;i++)row.append(node('b','',''));
    input.before(row);
   }break;
  }
  case 'emo':case 'kuis':{
   const question=find('h3,#kuisTanya');
   if(g==='emo'&&question&&!question.querySelector('.lux-clue')){
    const parts=question.textContent.split(/(\p{Extended_Pictographic}\uFE0F?)/gu);
    question.replaceChildren(...parts.map((p,i)=>i%2?node('span','lux-clue',p):d.createTextNode(p)));
   }
   const letters='ABCD';
   each('#kuisPilihan button,button[data-bot]',(e,i)=>{if(letters[i])e.dataset.option=letters[i];});
   break;
  }
  case 'gambar':{
   const canvas=find('canvas');if(canvas&&!find('.lux-pencils')){
    const strip=node('div','lux-pencils');strip.setAttribute('aria-hidden','true');
    for(const color of ['#e96784','#ffaa45','#eed466','#48daae','#64b4ff','#ab85fa']){
     const pen=node('i','');pen.style.color=color;strip.append(pen);
    }canvas.before(strip);
   }break;
  }
  case 'ular':each('.v135grid > span,.ular > div',e=>{
   if(e.querySelector('img[data-art143="obj-ladder"]'))e.dataset.route='up';
   if(e.querySelector('img[data-art143="obj-snake"]'))e.dataset.route='down';
  });break;
  case 'suit':each('button[data-i],#tombolSuit button',(b,i)=>{b.dataset.hand=['Batu','Gunting','Kertas'][i]||'';});break;
  case 'memory':each('.mem button,.v135grid button',e=>e.classList.toggle('lux-back',!!e.querySelector('[data-art143="obj-back"]')));break;
  case 'reversi':case 'c4':each('.ng-grid button,.v135grid span,.c4 > div',e=>e.classList.toggle('lux-slot',!e.querySelector('img')));break;
  case 'gaple':each('.ng-domino,.ng-hand b',e=>e.classList.add('lux-bone'));break;
 }
}
d.addEventListener('input',e=>{
 if(!e.target.matches('#v135input,#inputKata'))return;
 const row=e.target.previousElementSibling;
 if(row?.classList.contains('lux-letters'))[...row.children].forEach((c,i)=>c.textContent=e.target.value[i]?.toUpperCase()||'');
});
const strokes={
 bolt:'M14 2 4 14h7l-1 8 10-13h-7z',play:'M7 3 21 12 7 21z',
 pad:'M6 6h12q3 0 4 11t-6-1H8q-7 8-6 1T6 6m2 4v4m-2-2h4m5-1h.1m2.9 2h.1',
 star:'M12 2 15 8.7l7 .9-5.2 5 .9 7.2L12 18.4l-6 3.4 1-7.2-5-5 7-.9z',
 cup:'M7 3h10v6a5 5 0 0 1-10 0zM7 5H2q0 6 5 6m10-6h5q0 6-5 6M12 14v6m-5 1h10',
 history:'M4 8a9 9 0 1 1 0 8M4 3v5h5m3-1v5l4 2',
 bell:'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 20q2 3 4 0',
 heart:'M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5z',
 shield:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6zM8 12l3 3 5-6',
 chat:'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 9h10M7 13h6',
 chart:'M3 21h18M5 17v-5h3v5m3 0V7h3v10m3 0V3h3v14',
 users:'M4 21v-2a6 5 0 0 1 12 0v2M6 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0m11-3q6 3 0 7m1 4q4 1 3 6',
 bag:'M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4',
 calendar:'M3 5h18v16H3zM7 3v5m10-5v5M3 10h18M8 15l3 3 5-5'
};
function icons(box,keys){
 if(!box)return;
 all(':scope > button',box).forEach((button,i)=>{
  if(!strokes[keys[i]]||button.querySelector('svg'))return;
  const svg=d.createElementNS('http://www.w3.org/2000/svg','svg'),path=d.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('class','lux-symbol');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',strokes[keys[i]]);svg.append(path);
  if(button.childNodes.length===1&&button.firstChild.nodeType===3)button.textContent=button.textContent.replace(/^[^\p{L}\p{N}]+/u,'');
  button.prepend(svg);
 });
}
function tiles(box,group){
 const sets={
  arena:['bolt','play','pad','star','cup','history','heart','cup','bell','shield','users'],
  hub:['cup','calendar','star','users','chat','bag','chart','play','bell','shield'],
  tools:['chart','pad','users','history','shield','chart','bell','calendar','bag','star','chat','play'],
  room:['bolt','pad','history']
 };
 icons(box,sets[group]);
}


root.XMS154={ball,tiles,board,section,feature,metric,rank,message,roomSelect};


function init(){
 if(page==='landing'){
  feature(one('#areaTombolLoginDaftar'),'gate');
  for(const [id,key] of Object.entries({modalDaftar:'join',modalMasuk:'gate',modalLupa:'crest',modalBantuan:'chat',modalCaraMain:'club'})){
   const card=one('#'+id+' .card');
   if(!card)continue;
   feature(card,key);card.classList.add('lux-access');
  }
  const catalog=one('.arena-catalog');
  if(catalog){
   const nav=node('nav','lux-categories');nav.setAttribute('aria-label','Kategori permainan');
   const categories={Semua:'',Bingo:'bingo75 multi kilat',Papan:'catur ludo c4 ttt gomo ular reversi kotak kapal',Kartu:'warna memory gaple','Teka-teki':'tebak emo kuis gambar kata suit',Arcade:'golden double dragon pharaoh mega'};
   for(const [label,list] of Object.entries(categories)){
    const b=node('button','',label);b.type='button';b.setAttribute('aria-pressed',String(!list));
    b.onclick=()=>{
     all('button',nav).forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
     all('.arena-game',catalog).forEach(card=>card.classList.toggle('lux-exclude',!!list&&!list.split(' ').includes(card.dataset.game)));
     root.arenaCari?.(one('#arenaSearch').value);
    };
    nav.append(b);
   }
   one('#arenaSearch')?.after(nav);
  }
 }
 if(page==='index'){
  feature(one('#modalProfilHost .kotak'),'crest');
  const m=one('#popupMenuShell .x148-head');
  if(m)m.prepend(picture('logo.png','lux-logo'));
 }
 if(page==='admin'){
  const host=one('#admin'), nav=one('.arena-admin-nav');
  if(host&&nav){
   tiles(one('#x153Actions'),'tools');
   const head=node('div','lux-admin');
   const name=node('strong','','Ringkasan');
   head.append(node('small','','XMS BINGO  /  ADMIN'),name);
   nav.before(head);
   nav.addEventListener('click',e=>{
    const tab=e.target.closest('[data-admin-tab]');
    if(tab)name.textContent=tab.textContent.trim();
   });
   const input=node('input','lux-search');input.type='search';input.placeholder='Cari alat admin';
   input.setAttribute('aria-label',input.placeholder);nav.after(input);
   input.addEventListener('input',()=>{
    const q=input.value.trim().toLocaleLowerCase('id');
    all('[data-admin-group]',host).forEach(card=>{
     const labels=Array.from(all('h2,h3,b,label,button',card)).map(el=>el.textContent).join(' ');
     card.classList.toggle('lux-exclude',!!q&&!labels.toLocaleLowerCase('id').includes(q));
    });
   });
  }
 }
 if(page==='tentang')feature(one('.w'),'club');
 if(page==='offline')feature(one('.offline-home'),'bot');
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window);
