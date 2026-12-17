/* V143: local artwork & optional effects. Pure presentation; does not modify room data. */
(function(root){'use strict';
const names={bingo75:'Bingo 75',multi:'Bingo Multiplayer',ttt:'Tic Tac Toe',ular:'Ular Tangga',c4:'Connect Four',suit:'Suit',memory:'Memory Match',tebak:'Tebak Angka',kuis:'Kuis Cepat',kata:'Tebak Kata',gomo:'Gomoku',kilat:'Bingo Kilat',emo:'Tebak Emoji',ludo:'Ludo',gaple:'Domino Gaple',warna:'Kartu Warna',kapal:'Perang Kapal',kotak:'Sambung Kotak',reversi:'Reversi',catur:'Catur',gambar:'Tebak Gambar'};
const glyphs={'❌':'obj-x','X':'obj-x','⭕':'obj-o','O':'obj-o','✊':'obj-rock','Batu':'obj-rock','✋':'obj-paper','Kertas':'obj-paper','✌':'obj-scissors','Gunting':'obj-scissors','⚫':'piece-black','⚪':'piece-white','🔴':'piece-red','🔵':'piece-blue','🟢':'piece-green','🟡':'piece-yellow','💥':'obj-hit','■':'obj-ship','🍎':'obj-apple','🍌':'obj-banana','🍇':'obj-grape','🍓':'obj-berry','🍒':'obj-cherry','🍋':'obj-lemon','🥝':'obj-kiwi','🍉':'obj-melon','🌙':'obj-moon','🎈':'obj-balloon','🚗':'obj-car','🐱':'obj-cat','⭐':'obj-star','★':'obj-star','🌻':'obj-flower','✓':'obj-check','❓':'obj-back','?':'obj-back','🎲':'dice-6','⚀':'dice-1','⚁':'dice-2','⚂':'dice-3','⚃':'dice-4','⚄':'dice-5','⚅':'dice-6','♔':'chess-k-w','♕':'chess-q-w','♖':'chess-r-w','♗':'chess-b-w','♘':'chess-n-w','♙':'chess-p-w','♚':'chess-k-b','♛':'chess-q-b','♜':'chess-r-b','♝':'chess-b-b','♞':'chess-n-b','♟':'chess-p-b'};
const alt={'chess-k-w':'Raja putih','chess-q-w':'Ratu putih','chess-r-w':'Benteng putih','chess-b-w':'Gajah putih','chess-n-w':'Kuda putih','chess-p-w':'Pion putih','chess-k-b':'Raja hitam','chess-q-b':'Ratu hitam','chess-r-b':'Benteng hitam','chess-b-b':'Gajah hitam','chess-n-b':'Kuda hitam','chess-p-b':'Pion hitam','obj-x':'Silang','obj-o':'Lingkaran','obj-rock':'Batu','obj-paper':'Kertas','obj-scissors':'Gunting','obj-ship':'Kapal','obj-hit':'Kena tembak','obj-back':'Kartu tertutup','obj-check':'Cocok','obj-star':'Bintang','piece-black':'Bidak hitam','piece-white':'Bidak putih','piece-red':'Bidak merah','piece-blue':'Bidak biru','piece-green':'Bidak hijau','piece-yellow':'Bidak kuning'};
const doc=root.document;
if(!doc){
 if(typeof module!=='undefined'&&module.exports)module.exports={make153};
 return;
}
/* Local SVG artwork and fallback silhouettes for the WebP figurines. */
function make153(file){
 const svg=(defs,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>'+defs+'</defs>'+body+'</svg>';
 const linear=(id,stops)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2=".24">'+stops.map(([o,c])=>'<stop offset="'+o+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
 const radial=(id,stops)=>'<radialGradient id="'+id+'" cx=".32" cy=".22" r=".86">'+stops.map(([o,c])=>'<stop offset="'+o+'" stop-color="'+c+'"/>').join('')+'</radialGradient>';
 const gold=[[0,'#87501b'],[.23,'#fff3b1'],[.43,'#c68a35'],[.65,'#ffe396'],[1,'#82501f']],onyx=[[0,'#10131b'],[.25,'#8995a3'],[.42,'#303844'],[.67,'#4b5867'],[1,'#080a10']];
 const shadow='<ellipse cx="50" cy="91" rx="34" ry="5" fill="#000" opacity=".25"/>';
 const m=/^chess-([kqrbnp])-([wb])$/.exec(file);
 if(m){
  const white=m[2]==='w',edge=white?'#754719':'#0d1521',rim=white?'#fff0b0':'#b7c5d3',defs=linear('m',white?gold:onyx)+linear('rim',[[0,edge],[.45,rim],[1,edge]]);
  const base='<path d="M24 78 Q24 73 34 70H66Q76 73 76 78L81 85Q80 91 50 92Q20 91 19 85Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/><ellipse cx="50" cy="78" rx="26" ry="5" fill="url(#rim)"/><path d="M29 85Q50 90 71 85" fill="none" stroke="'+rim+'" opacity=".65" stroke-width="2"/>';
  const stem='<path d="M36 71 Q43 59 42 43H58Q57 59 64 71Z" fill="url(#m)" stroke="'+edge+'" stroke-width="1.7"/><ellipse cx="50" cy="44" rx="17" ry="5" fill="url(#rim)" stroke="'+edge+'"/>';
  const heads={
   p:'<circle cx="50" cy="28" r="14" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/><path d="M42 20Q48 16 55 20" fill="none" stroke="'+rim+'" stroke-width="2.5" stroke-linecap="round"/>',
   k:'<path d="M43 13H57V21H66V31H57V39H43V31H34V21H43Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/><path d="M33 36Q26 29 24 40L30 48H70L76 40Q74 29 67 36Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/>',
   q:'<path d="M30 44L22 18 39 31 50 10 61 31 78 18 70 44Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/>'+[[22,18],[50,10],[78,18]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4.7" fill="url(#rim)" stroke="'+edge+'"/>').join('')+'<path d="M34 39H66" stroke="'+rim+'" stroke-width="3"/>',
   r:'<path d="M26 17H36V29H44V17H56V29H64V17H74V38L64 47H36L26 38Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/><path d="M32 38H68" stroke="'+rim+'" stroke-width="2"/>',
   b:'<path d="M50 10Q29 26 31 35Q32 47 50 49Q68 47 69 35Q71 26 50 10Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/><path d="M57 19L44 35" stroke="'+edge+'" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="10" r="4.5" fill="url(#rim)" stroke="'+edge+'"/>',
   n:'<path d="M34 70L35 53Q31 44 39 35L30 36 21 28 40 16 44 8 53 17Q76 20 75 47L68 72Z" fill="url(#m)" stroke="'+edge+'" stroke-width="2"/><path d="M54 23Q66 30 64 49L58 63" fill="none" stroke="'+rim+'" stroke-width="3" stroke-linecap="round"/><circle cx="43" cy="27" r="3" fill="'+edge+'"/>'
  };
  return svg(defs,shadow+(m[1]==='n'?heads.n:stem+heads[m[1]])+base);
 }
 const pips={0:[],1:[[1,1]],2:[[0,0],[2,2]],3:[[0,0],[1,1],[2,2]],4:[[0,0],[2,0],[0,2],[2,2]],5:[[0,0],[2,0],[1,1],[0,2],[2,2]],6:[[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]]};
 const dots=(n,cx,cy,spacing,r)=>pips[n].map(([x,y])=>'<circle cx="'+(cx+(x-1)*spacing)+'" cy="'+(cy+(y-1)*spacing)+'" r="'+r+'" fill="#13162c" stroke="#d8ab65" stroke-width=".6"/><circle cx="'+(cx+(x-1)*spacing-0.8)+'" cy="'+(cy+(y-1)*spacing-0.8)+'" r="'+(r*.55)+'" fill="#8cb6db" opacity=".43"/>').join('');
 const ivory=linear('iv',[[0,'#ffffff'],[.35,'#fff0cb'],[.75,'#eed09b'],[1,'#be955a']]);
 let d=/^domino-([0-6])-([0-6])$/.exec(file);
 if(d)return svg(ivory,'<rect x="24" y="8" width="56" height="86" rx="9" fill="#73502f" opacity=".65"/><rect x="20" y="4" width="56" height="86" rx="8" fill="url(#iv)" stroke="#fff6de" stroke-width="1.8"/><rect x="23" y="7" width="50" height="80" rx="6" fill="none" stroke="#b5833c" stroke-width="1"/><path d="M24 47H72" stroke="#95623d" stroke-width="1.5"/><circle cx="48" cy="47" r="2.2" fill="#f6cf87" stroke="#85511f"/>'+dots(+d[1],48,25,13,4.4)+dots(+d[2],48,69,13,4.4));
 d=/^dice-([1-6])$/.exec(file);
 if(d)return svg(ivory,'<ellipse cx="52" cy="89" rx="34" ry="7" fill="#000" opacity=".25"/><path d="M18 24L73 15 88 29 87 80 72 91 17 80Z" fill="#ae7436" stroke="#634020"/><path d="M20 18L70 13 87 26 73 34 19 28Z" fill="#fff6dd"/><path d="M73 34L87 26 87 79 73 88Z" fill="#caa46d"/><rect x="13" y="23" width="64" height="64" rx="12" fill="url(#iv)" stroke="#ffe5a4" stroke-width="2"/><rect x="16" y="26" width="58" height="58" rx="10" stroke="#d1a75e" stroke-width="1" fill="none"/>'+dots(+d[1],45,55,18,5.2));
 const colors={red:['#ffcdc0','#ed4c57','#8b142e'],blue:['#d3f9ff','#35a1e7','#13457d'],green:['#d9ffb2','#41c779','#17613e'],yellow:['#fffbc8','#f1c039','#a65a0d'],black:['#c0ccd9','#404d5d','#0a0c13'],white:['#ffffff','#efeee5','#9a9fa4']};
 d=/^(piece|pawn)-(red|blue|green|yellow|black|white)$/.exec(file);
 if(d){const c=colors[d[2]],defs=radial('p',[[0,c[0]],[.42,c[1]],[1,c[2]]])+linear('e',[[0,c[2]],[.45,c[0]],[1,c[2]]]);if(d[1]==='piece')return svg(defs,'<ellipse cx="50" cy="82" rx="42" ry="12" fill="#000" opacity=".3"/><ellipse cx="50" cy="55" rx="42" ry="35" fill="url(#e)" stroke="'+c[2]+'" stroke-width="2"/><ellipse cx="50" cy="47" rx="40" ry="34" fill="url(#p)" stroke="'+c[0]+'" stroke-opacity=".7" stroke-width="2"/><ellipse cx="50" cy="47" rx="36" ry="30" fill="none" stroke="#ffdd89" stroke-width="1.8"/><ellipse cx="48" cy="40" rx="29" ry="20" fill="#ffffff" opacity=".10"/><path d="M23 36Q34 20 55 20" stroke="#fff" stroke-opacity=".48" stroke-width="3" fill="none" stroke-linecap="round"/>');return svg(defs,shadow+'<path d="M25 76Q25 68 39 63L44 44H56L61 63Q75 68 75 76L81 85Q76 93 50 93Q24 93 19 85Z" fill="url(#p)" stroke="'+c[2]+'" stroke-width="2"/><ellipse cx="50" cy="77" rx="25" ry="6" fill="url(#e)"/><circle cx="50" cy="30" r="21" fill="url(#p)" stroke="'+c[2]+'" stroke-width="2"/><path d="M36 23Q43 13 55 15" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round" fill="none"/>');}
 if(file==='obj-x'||file==='obj-o'){
  const x=file==='obj-x',color=x?'#f43e5b':'#15dfdf',shape=x?'<path d="M25 25L75 75M75 25L25 75"/>':'<circle cx="50" cy="50" r="34"/>';
  return svg(linear('edge',gold), '<g transform="translate(1 4)" fill="none" stroke="#472a3c" stroke-linecap="round" stroke-width="21">'+shape+'</g><g fill="none" stroke="url(#edge)" stroke-linecap="round" stroke-width="20">'+shape+'</g><g fill="none" stroke="'+color+'" stroke-linecap="round" stroke-width="14">'+shape+'</g><g fill="none" stroke="#fff6df" stroke-linecap="round" stroke-width="4" opacity=".85">'+shape+'</g>');
 }
 if(file==='obj-ship')return svg(linear('h',onyx),'<path d="M8 58L20 69H79L94 49 81 52H65V41H55V30H48V41H35V52H11Z" fill="url(#h)" stroke="#d9e9f3" stroke-width="1.7"/><path d="M16 61H82M27 53H46M60 53H77M40 48H60" stroke="#e4c57c" stroke-width="2"/><path d="M53 30V20M53 22L66 27" stroke="#f3db9d" stroke-width="2"/><path d="M8 75Q22 69 36 75T64 75T92 75M17 84Q34 78 51 84T85 84" fill="none" stroke="#5cd0f5" stroke-width="3" stroke-linecap="round"/>');
 if(file==='obj-hit')return svg(radial('h',[[0,'#fffbd0'],[.35,'#ffc343'],[.7,'#ff5b35'],[1,'#9e162e']]),'<path d="M50 3L60 30 86 13 78 41 98 50 76 62 87 87 59 75 50 98 39 74 14 87 23 61 2 50 25 39 15 13 40 29Z" fill="url(#h)" stroke="#ffcf68" stroke-width="2"/><circle cx="50" cy="50" r="13" fill="#fff5b1"/><path d="M32 32L68 68M68 32L32 68" stroke="#fff8da" stroke-width="7" stroke-linecap="round"/>');
 return null;
}
const premium153Cache=new Map();
function premium153Asset(file){if(premium153Cache.has(file))return premium153Cache.get(file);const art=make153(file);if(!art)return null;const uri='data:image/svg+xml,'+encodeURIComponent(art);premium153Cache.set(file,uri);return uri;}
const url=(file,ext='svg')=>{
 const bitmap=root.XMSArt143?.[file];
 if(bitmap&&(/^(chess|pawn|piece)-/.test(file)||root.XMS145?.embedded))return bitmap;
 return premium153Asset(file)||bitmap||'assets142/'+file+'.'+ext;
};
const valid=g=>Object.prototype.hasOwnProperty.call(names,g);
function image(file,label,cls='x142-token',ext='svg'){const e=doc.createElement('img');e.src=url(file,ext);e.dataset.art143=file;e.alt=label;e.className=cls;e.decoding='async';e.draggable=false;e.width=100;e.height=100;return e;}
function token(el,key,label,flip=false){if(!el||!key||el.querySelector('.x142-token'))return;const t=el.textContent;const sr=doc.createElement('span');sr.className='x142-sr';sr.textContent=t;const img=image(key,'');if(flip)img.classList.add('x142-flip');img.addEventListener('error',()=>{if(img.isConnected){el.textContent=t;el.classList.remove('x142-object');}},{once:true});el.replaceChildren(img,sr);el.setAttribute('aria-label',label||alt[key]||t);el.classList.add('x142-object');}
function control(el,k){if(!el||el.querySelector('.x142-control'))return;if(el.childNodes.length===1&&el.firstChild.nodeType===3){
 const text=el.textContent.replace(/^(?:🎲|🎯|🏳|✏|🎉|🎱|🃏|🖊|🧹|⏩)\uFE0F?\s*/u,'');
 if(text.trim())el.textContent=text;
}el.prepend(image(k,'','x142-control'));el.classList.add('x142-has-control');}
function clean(t){return t.trim().replace(/[\uFE0E\uFE0F]/g,'');}
function object(el,g){const t=clean(el.textContent);if(!t)return;let k=glyphs[t];if(g==='gaple'){const m=/^([0-6])[│|]([0-6])$/.exec(t);if(m){let a=+m[1],b=+m[2];token(el,'domino-'+Math.min(a,b)+'-'+Math.max(a,b),'Domino '+a+' dan '+b,a>b);return;}}if(g==='kapal'&&t==='?')return;if(k)token(el,k,t==='?'?'Kartu tertutup':alt[k]||t);}

function gameCover(g,cls){
 const img=image('cover-'+g,'',cls,'webp');
 img.width=576;img.height=324;
 return img;
}
function banner(g,host,compact=false){
 if(!valid(g)||!host)return;
 let panel=host.querySelector(':scope > .x142-banner');
 if(panel?.dataset.game!==g){
  panel?.remove();
  panel=doc.createElement('div');
  panel.className='x142-banner';
  panel.dataset.game=g;
  const label=doc.createElement('div'),title=doc.createElement('b'),hint=doc.createElement('small');
  label.className='x142-caption';
  title.textContent=names[g];
  label.append(title,hint);
  panel.append(gameCover(g,'x142-cover'),label);
  host.prepend(panel);
 }
 panel.classList.toggle('compact',compact);
 const hint=panel.querySelector('small');
 const message=compact?'Arena permainan':host.classList.contains('x142-picker')?'Pilih tingkat kesulitan untuk berlatih':'Pilih mode dan mulai bermain';
 if(hint.textContent!==message)hint.textContent=message;
}
function catalogue(){
 doc.querySelectorAll('.arena-game[data-game]').forEach(el=>{
  const g=el.dataset.game,art=el.querySelector('.arena-game-art');
  if(!valid(g)||!art||art.querySelector('img'))return;
  const img=gameCover(g,'x142-catalog-cover');
  img.loading='lazy';
  art.replaceChildren(img);
  art.removeAttribute('data-art');
  const title=el.querySelector('b'),btn=el.querySelector('button');
  if(title)title.textContent=names[g];
  if(btn){
   btn.textContent='Main';
   btn.setAttribute('aria-label','Main '+names[g]);
  }
 });
 for(const [sel,g] of [['#onlineBingo75','bingo75'],['#onlineMulti','multi']]){
  const e=doc.querySelector(sel)?.closest('.arena-feature');
  if(!e||e.querySelector('.x142-feature-cover'))continue;
  e.prepend(gameCover(g,'x142-feature-cover'));
  const title=e.querySelector('b');
  if(title)title.textContent=names[g];
 }
}
function lobby(g,room=false,playing=false){if(!valid(g))return;let host=doc.getElementById(room?'vRoom':'vMenu');if(host)banner(g,host,playing);if(!room){let title=doc.querySelector('h1');if(title)title.textContent=names[g];}if(room){let e=doc.getElementById('judulGame');if(e)e.textContent=names[g];}}
function picker(){let sel=doc.getElementById('v134BotGame');if(!sel||sel.dataset.x142)return;sel.dataset.x142='1';let host=doc.createElement('div');host.className='x142-picker';sel.before(host);const update=()=>banner(sel.value,host);sel.addEventListener('change',update);update();}
function setGame(g,el){if(valid(g)&&el){el.dataset.game142=g;let host=el.parentElement;if(el.id==='v134BotBoard'&&host){const select=doc.getElementById('v134BotGame');if(select){picker();let h=host.querySelector('.x142-picker');if(h)banner(g,h,true);}}}}
function decorate(el,g,win=false){if(!el||!valid(g))return;doc.documentElement.toggleAttribute('data-x142-motion-off',motionOff());setGame(g,el);let head=el.querySelector('.ng-head > b');if(head)head.textContent=names[g];let sels='';
 if(g==='catur'||g==='reversi'||g==='kapal'||g==='ludo'||g==='kotak')sels='.ng-grid button,.ng-grid .ng-cell,.ng-dots .ng-dot';
 if(g==='gaple')sels='.ng-domino,.ng-hand b';
 if(g==='ttt')sels='.ttt button,.v134board button';
 if(g==='suit')sels='.suit button,button[data-i]';
 if(g==='memory')sels='.mem button,.v135grid button';
 if(g==='gomo'||g==='c4')sels='.gomo button,.v135grid button,.v135grid span';
 if(g==='ular')sels='#dadu';
 if(['bingo75','multi','kilat'].includes(g)){sels='.cell.free,.v135grid button';el.querySelectorAll('.v135grid button').forEach(e=>{const t=e.textContent.trim();e.classList.toggle('x143-marked',t.startsWith('✓'));e.classList.toggle('x143-free',t==='★');});}
 if(sels)el.querySelectorAll(sels).forEach(e=>object(e,g));
 if(g==='ular'){
  el.querySelectorAll('[data-x142-die]').forEach(e=>{if(!e.querySelector('img')&&/^[1-6]$/.test(e.dataset.x142Die))e.replaceChildren(image('dice-'+e.dataset.x142Die,'Dadu '+e.dataset.x142Die,'x142-die'));});
  el.querySelectorAll('.ular .bk,.v135grid span').forEach(e=>{if(e.querySelector('.x142-mini'))return;let t=e.textContent;const re=/[🔴🔵🟢🟡]/gu;if(!re.test(t))return;let parts=t.split(/([🔴🔵🟢🟡])/u);e.replaceChildren();parts.forEach(v=>{if(glyphs[v])e.append(image(glyphs[v],alt[glyphs[v]],'x142-mini'));else e.append(doc.createTextNode(v));});});
  el.querySelectorAll('.ular .tg i,.ular .ul i').forEach(e=>{if(!e.querySelector('img'))e.prepend(image(e.parentElement.classList.contains('tg')?'obj-ladder':'obj-snake','','x142-mini'));});
  el.querySelectorAll('.v135grid span').forEach(e=>{let m=/^(\d+).*↪(\d+)/.exec(e.textContent);if(m&&!e.querySelector('.x142-route')){let im=image(+m[2]>+m[1]?'obj-ladder':'obj-snake','','x142-route');e.append(im);}});
 }
 if(g==='ludo'){const track=el.querySelector('.ng-grid');if(track&&track.children.length===52){track.classList.add('x143-ludo-track');Array.from(track.children).forEach((cell,i)=>{let r,c;if(i<14){r=1;c=i+1;}else if(i<27){r=i-12;c=14;}else if(i<40){r=14;c=40-i;}else{r=53-i;c=1;}cell.style.gridRow=String(r);cell.style.gridColumn=String(c);});}el.querySelectorAll('.ng-cell span,.ng-row button').forEach(e=>{if(e.querySelector('img')||!e.textContent.includes('●'))return;let col=e.style.color||e.style.borderColor;let rgb=col.match(/\d+/g)?.map(Number)||[];let n=rgb.length?rgb[0]>rgb[1]*1.25&&rgb[0]>rgb[2]*1.25?'red':rgb[2]>rgb[0]&&rgb[2]>rgb[1]?'blue':rgb[1]>rgb[0]&&rgb[1]>rgb[2]?'green':'yellow':'blue';let im=image('pawn-'+n,'Bidak','x142-mini');e.prepend(im);e.classList.add('x143-pawn-label');});let note=Array.from(el.querySelectorAll('.ng-note')).find(x=>/^Dadu: [1-6]$/.test(x.textContent));if(note&&!note.querySelector('img'))note.prepend(image('dice-'+note.textContent.at(-1),'','x142-die'));}
 if(g==='kotak')el.querySelectorAll('.ng-dot').forEach(e=>{if(!e.querySelector('img'))token(e,'obj-dot','Titik');});
 if(g==='warna')el.querySelectorAll('.ng-topcard,.ng-row > .ng-btn').forEach(e=>{e.classList.add('x142-card-face');});
 if(g==='c4')el.querySelectorAll('.c4 div.r,.c4 div.y').forEach(e=>{if(!e.querySelector('img'))e.append(image(e.classList.contains('r')?'piece-red':'piece-yellow','','x142-token'));});
 // Graphic controls on the existing buttons; never change their event bindings.
 const controls={roll:'dice-6',call:'obj-bingo-ball',draw:'obj-back',pass:'obj-arrow',guess:'obj-target',word:'obj-pencil',answer:'obj-check',publish:'obj-pencil',clear:'obj-paper',skip:'obj-arrow',resign:'obj-flag'};
 el.querySelectorAll('button[data-action],button[data-bot],#btnDadu,#btnTebak,#btnKata,#btnKilat').forEach(b=>{let a;try{a=JSON.parse(b.dataset.action||decodeURIComponent(b.dataset.bot||'%7B%7D'));}catch(e){}let type=a?.type||({btnDadu:'roll',btnTebak:'guess',btnKata:'word',btnKilat:'call'})[b.id];if(controls[type]&&!b.closest('.ng-grid,.v135grid,.ng-dots')&&!b.querySelector('.x142-token'))control(b,controls[type]);});
 if(['tebak','kuis','emo','kata','gambar'].includes(g)){
  let host=(el.id==='v134BotBoard'||el.id==='areaBaru')?el:el.querySelector(g==='tebak'?'#areaTebak':g==='kata'?'#areaKata':g==='gambar'?'#areaBaru':'#areaKuis');
  if(host&&!host.querySelector(':scope > .x142-stage')){let e=doc.createElement('div');e.className='x142-stage';let b=doc.createElement('b');b.textContent=({tebak:'Tentukan angka',kuis:'Pilih jawaban',emo:'Pecahkan petunjuk',kata:'Susun kata',gambar:'Studio gambar'})[g];e.append(image('icon-'+g,'','x142-stage-icon'),b);host.prepend(e);}
 }
 root.XMS154?.board(el,g);
 if(root.XMS144){root.XMS144.observe(el,g,win);el.classList.toggle('x142-win',win);return;}
 // one-shot movement for changed state, not every poll; no infinite animations.
 const changedNodes=Array.from(el.querySelectorAll('.ng-grid > *, .v135grid > *, .ttt button,.c4 > div,.gomo button,.mem button,.ng-topcard,.x142-die,#dadu,.ng-note'));const prev=el._x143cells||[];const next=changedNodes.map(e=>e.textContent+'@'+Array.from(e.querySelectorAll('img')).map(x=>x.dataset.art143||x.alt||x.className).join(','));changedNodes.forEach((e,i)=>{e.classList.toggle('x143-changed',prev.length===next.length&&prev[i]!==next[i]);});el._x143cells=next;let key=Array.from(el.querySelectorAll('.ng-grid > *, .v135grid > *, .ttt button,.c4 > div,.gomo button,.mem button,#dadu,.ng-note')).map(e=>e.textContent+'@'+Array.from(e.querySelectorAll('img')).map(x=>x.dataset.art143||x.alt||x.className).join(',')).join('|');if(key&&el._x142key!==key){let had=el._x142key!==undefined;el._x142key=key;if(had&&!motionOff()){el.classList.remove('x142-move');void el.offsetWidth;el.classList.add('x142-move');clearTimeout(el._x142anim);el._x142anim=setTimeout(()=>el.classList.remove('x142-move'),280);}}
 if(win&&!el._x142win){el.classList.add('x142-win');if(!motionOff()){const effect=doc.createElement('div');effect.className='x143-celebrate';effect.setAttribute('aria-hidden','true');effect.append(image('obj-trophy','','x143-trophy'));for(let i=0;i<12;i++){let p=doc.createElement('i');p.style.setProperty('--i',i);p.style.setProperty('--angle',(i*30)+'deg');effect.append(p);}el.append(effect);setTimeout(()=>effect.remove(),1100);}if(!motionOff()){el.classList.add('x142-victory');setTimeout(()=>el.classList.remove('x142-victory'),600);}sound(g,true);}else if(!win)el.classList.remove('x142-win');el._x142win=win;
}
function motionOff(){try{return root.matchMedia('(prefers-reduced-motion: reduce)').matches||localStorage.getItem('xms_hemat_data')==='ON'||JSON.parse(localStorage.getItem('xms_android137')||'{}').battery;}catch(e){return true;}}
let audio,last=0,noiseBuffer;function sound(g,win=false){if(!valid(g)||doc.hidden)return;try{if(localStorage.getItem('xms_suara')==='OFF'||motionOff())return;let now=performance.now();if(!win&&now-last<110)return;last=now;const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;if(!audio){if(!navigator.userActivation?.isActive)return;audio=new AC();}if(audio.state==='suspended')audio.resume().catch(()=>{});const id=Object.keys(names).indexOf(g),f=196*2**(id%12/12);let t=audio.currentTime;const hard=['catur','gaple','gomo','reversi','kotak','ttt','c4','ludo','ular'].includes(g),water=g==='kapal',paper=['warna','memory','kata','gambar','bingo75','multi','kilat'].includes(g);if(!win){if(!noiseBuffer){noiseBuffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.16),audio.sampleRate);let d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(d.length*.19));}let n=audio.createBufferSource(),b=audio.createBiquadFilter(),gain=audio.createGain();n.buffer=noiseBuffer;b.type=hard?'bandpass':'lowpass';b.frequency.value=water?700:paper?3500:hard?1500:2100;b.Q.value=hard?1.7:.7;gain.gain.value=water?.045:paper?.025:.035;n.connect(b);b.connect(gain);gain.connect(audio.destination);n.start(t);}
let notes=win?[f,f*1.25,f*1.5,f*2]:water?[f*.5,f*.72]:hard?[f*2]:paper?[f*1.5]:[f,f*1.5];notes.forEach((v,i)=>{let o=audio.createOscillator(),gain=audio.createGain();o.type=hard&&!win?'triangle':'sine';o.frequency.setValueAtTime(v,t);let a=t+i*(win?.09:.04);gain.gain.setValueAtTime(.0001,a);gain.gain.exponentialRampToValueAtTime(win?.045:.025,a+.008);gain.gain.exponentialRampToValueAtTime(.0001,a+(win?.18:.075));o.connect(gain);gain.connect(audio.destination);o.start(a);o.stop(a+(win?.19:.085));});}catch(e){}}
function init(){const motion=()=>doc.documentElement.toggleAttribute('data-x142-motion-off',motionOff());motion();root.addEventListener('storage',motion);const page=doc.documentElement.dataset.ui;if(page==='landing')catalogue();if(page==='bingo75'||page==='multi'){banner(page,doc.getElementById('home'));doc.documentElement.dataset.game142=page;control(doc.getElementById('btnSpin'),'obj-bingo-ball');}doc.addEventListener('click',e=>{let b=e.target.closest('button,.cell.bisa-pilih-angka');if(!b||b.disabled)return;let el=b.closest('[data-game142]'),g=el?.dataset.game142||doc.documentElement.dataset.game142;if(!g&&page==='papan'){try{g=typeof data!=='undefined'&&data?.game;}catch(_){}}if(!root.XMS144&&valid(g)&&b.closest('#areaMain,#areaMainPemain,#v134BotBoard,#vRoom,#home,#host,#player,#areaHost'))sound(g);},{capture:true});doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&audio?.state==='running')audio.suspend().catch(()=>{});});}
root.XMS142={names,banner,lobby,catalogue,picker,decorate,setGame,sound,asset:url};if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window!=='undefined'?window:globalThis);
