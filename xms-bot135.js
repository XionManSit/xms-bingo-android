/* V135 local practice variants. All results stay in memory; no online rewards. */
(function(root){'use strict';
const range=n=>Array.from({length:n},(_,i)=>i),pick=a=>a[Math.floor(Math.random()*a.length)],shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;},copy=s=>JSON.parse(JSON.stringify(s));
const extra=['bingo75','multi','ular','c4','memory','tebak','kuis','kata','gomo','kilat','emo','gambar'];
const levels=['easy','normal','hard'],chance=d=>({easy:.35,normal:.65,hard:.9}[d]??.65);
const snakes={17:7,54:34,62:19,64:60,87:24,93:73,95:75,99:78,4:14,9:31,20:38,28:84,40:59,51:67,63:81,71:91};
const words=['ANGIN','BUNGA','KUCING','HUJAN','BULAN','PINTU','KAPAL','PISAN','JERUK','MOBIL','SEPAT','PANDA','KURSI','LAMPU'].filter(x=>x.length===5&&x!=='PISAN'&&x!=='SEPAT');
const drawings={rumah:[[[100,400],[500,80],[900,400],[100,400],[100,900],[900,900],[900,400]],[[400,900],[400,600],[600,600],[600,900]]],matahari:[range(25).map(i=>[Math.round(500+200*Math.cos(i*Math.PI/12)),Math.round(500+200*Math.sin(i*Math.PI/12))]),...range(8).map(i=>[ [Math.round(500+260*Math.cos(i*Math.PI/4)),Math.round(500+260*Math.sin(i*Math.PI/4))],[Math.round(500+420*Math.cos(i*Math.PI/4)),Math.round(500+420*Math.sin(i*Math.PI/4))]])],pohon:[[[450,900],[450,500],[550,500],[550,900],[450,900]],[[500,100],[200,600],[800,600],[500,100]]],kapal:[[[100,600],[900,600],[700,850],[300,850],[100,600]],[[500,600],[500,100],[800,500],[500,500]]],jam:[range(25).map(i=>[Math.round(500+380*Math.cos(i*Math.PI/12)),Math.round(500+380*Math.sin(i*Math.PI/12))]),[[500,200],[500,500],[700,650]]],payung:[[[100,500],[180,300],[350,160],[500,100],[650,160],[820,300],[900,500],[100,500]],[[500,500],[500,850],[550,900],[650,850]] ]};
const Q={kuis:[['7 × 8 = ?', ['48','56','64','72'],1],['Ibu kota Jawa Barat?', ['Bandung','Surabaya','Medan','Denpasar'],0],['Hewan yang bernapas dengan insang?', ['Kucing','Ikan','Ayam','Kuda'],1],['Satu jam berapa menit?', ['30','50','60','100'],2],['Planet terbesar?', ['Mars','Bumi','Jupiter','Venus'],2],['12 + 19 = ?', ['31','29','32','21'],0],['Warna merah + kuning (cat)?', ['Ungu','Oranye','Biru','Hijau'],1],['Bangun dengan tiga sisi?', ['Persegi','Lingkaran','Segitiga','Trapesium'],2],['100 − 37 = ?', ['73','63','67','53'],1],['Benua tempat Indonesia?', ['Asia','Eropa','Afrika','Amerika'],0]],emo:[['🌧️ + ☂️',['Hujan','Salju','Panas','Angin'],0],['🐝 + 🍯',['Susu','Madu','Teh','Kopi'],1],['🌋 + 🔥',['Laut','Gunung berapi','Hutan','Danau'],1],['🎂 + 🕯️',['Ulang tahun','Sekolah','Tidur','Belanja'],0],['⚽ + 🥅',['Renang','Basket','Sepak bola','Tenis'],2],['🚀 + 🌕',['Pasar','Luar angkasa','Kebun','Pantai'],1],['🍞 + 🧀',['Buku','Roti keju','Sepeda','Kopi'],1],['🐟 + 🌊',['Hutan','Laut','Gunung','Kota'],1],['🌞 + 🏖️',['Pantai','Salju','Hujan','Kantor'],0],['🎨 + 🖌️',['Memasak','Melukis','Membaca','Menari'],1]]};
function lines(b,w,h,k,p){for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){let ex=x+(k-1)*dx,ey=y+(k-1)*dy;if(ex<0||ex>=w||ey<0||ey>=h)continue;if(range(k).every(i=>b[(y+i*dy)*w+x+i*dx]===p))return true;}return false;}
function gridMoves(s){if(s.g==='c4')return range(7).filter(c=>s.b[c]===-1);return range(s.b.length).filter(i=>s.b[i]===-1);}
function drop(s,i,p){let b=s.b.slice();if(s.g==='c4'){for(let y=5;y>=0;y--)if(b[y*7+i]===-1){b[y*7+i]=p;return b;}}else if(b[i]===-1){b[i]=p;return b;}throw Error('Kotak tidak tersedia.');}
function boardBot(s,d){let m=gridMoves(s), w=s.g==='c4'?7:11,h=s.g==='c4'?6:11,k=s.g==='c4'?4:5;if(d==='easy')return pick(m);let win=m.find(i=>lines(drop(s,i,1),w,h,k,1));if(win!==undefined)return win;let block=m.find(i=>lines(drop(s,i,0),w,h,k,0));if(block!==undefined)return block;if(d==='normal')return pick(m);let safe=m.filter(i=>{let next={...s,b:drop(s,i,1)};return !gridMoves(next).some(j=>lines(drop(next,j,0),w,h,k,0));});if(safe.length)m=safe;let best=-Infinity,at=m[0];for(let i of m){let b=drop(s,i,1),score=0;for(let p=0;p<b.length;p++)if(b[p]===1){let x=p%w,y=Math.floor(p/w);score+=2/(1+Math.abs(x-(w-1)/2));for(let [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){let xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h&&b[yy*w+xx]===1)score+=3;}}if(score>best){best=score;at=i;}}return at;}
function bingoCard(g){if(g==='bingo75')return range(5).flatMap(r=>range(5).map(c=>0)).map((_,i)=>i).reduce((a,_,i)=>{if(i===0){let cols=range(5).map(c=>shuf(range(15).map(n=>n+1+c*15)).slice(0,5));for(let y=0;y<5;y++)for(let x=0;x<5;x++)a.push(cols[x][y]);a[12]=0;}return a;},[]);return shuf(range(25).map(x=>x+1)).slice(0,g==='kilat'?9:25);}
function bingoLines(card,marked){let n=Math.sqrt(card.length);if(!Number.isInteger(n)||n<1)return 0;let hit=i=>card[i]===0||marked.includes(card[i]);let total=0;for(let r=0;r<n;r++){total+=Number(range(n).every(c=>hit(r*n+c)));total+=Number(range(n).every(c=>hit(c*n+r)));}return total+Number(range(n).every(i=>hit(i*n+i)))+Number(range(n).every(i=>hit(i*n+n-1-i)));}
function bingoWin(card,marked,required=1){return bingoLines(card,marked)>=required;}
function start(g,d='normal'){if(!extra.includes(g)||!levels.includes(d))throw Error('Game atau level tidak valid.');let s={g,d,turn:0,score:[0,0],log:''};if(['bingo75','multi','kilat'].includes(g))Object.assign(s,{cards:[bingoCard(g),bingoCard(g)],pool:shuf(range(g==='bingo75'?75:25).map(i=>i+1)),called:[],marked:[[],[]]});if(g==='ular')s.pos=[1,1];if(g==='c4'||g==='gomo')s.b=range(g==='c4'?42:121).map(()=>-1);if(g==='memory')Object.assign(s,{b:shuf(range(8).flatMap(i=>[i,i])),taken:[],open:[],seen:{}});if(g==='tebak')Object.assign(s,{target:1+Math.floor(Math.random()*100),lo:1,hi:100});if(g==='kuis'||g==='emo')Object.assign(s,{questions:shuf(Q[g]),round:0});if(g==='kata')Object.assign(s,{word:pick(words),tries:[],botTries:[]});if(g==='gambar')Object.assign(s,{round:0,word:pick(Object.keys(drawings)),phase:'guess',strokes:[]});return s;}
// Inputs to these decisions exclude the answer index, target word and player response.
function quizChoice(prompt,choices){
 const math=/^(\d+)\s*([×+−])\s*(\d+)\s*=/.exec(prompt);
 if(math){
  const a=Number(math[1]),b=Number(math[3]);
  return choices.indexOf(String(math[2]==='×'?a*b:math[2]==='+'?a+b:a-b));
 }
 const facts=[[/ibu kota jawa barat/i,'Bandung'],[/insang/i,'Ikan'],[/jam berapa menit/i,'60'],
  [/planet terbesar/i,'Jupiter'],[/merah.*kuning/i,'Oranye'],[/tiga sisi/i,'Segitiga'],
  [/benua.*indonesia/i,'Asia'],[/🌧|☂/,'Hujan'],[/🐝|🍯/,'Madu'],[/🌋/,'Gunung berapi'],
  [/🎂/,'Ulang tahun'],[/⚽/,'Sepak bola'],[/🚀/,'Luar angkasa'],[/🍞.*🧀/,'Roti keju'],
  [/🌊/,'Laut'],[/🏖/,'Pantai'],[/🎨/,'Melukis']];
 const match=facts.find(([re])=>re.test(prompt));
 return match?choices.indexOf(match[1]):-1;
}
// A tiny, lazily populated template library. Compare the two sets of drawn
// pixels in both directions so one accidental segment cannot earn a point.
let outlines;
function trace(strokes){
 if(!Array.isArray(strokes)||strokes.length>160)return [];
 let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity,n=0;
 for(const line of strokes){
  if(!Array.isArray(line)||line.length>8192)return [];
  for(const p of line){
   if(++n>16384||!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return [];
   x=Math.min(x,p[0]);y=Math.min(y,p[1]);r=Math.max(r,p[0]);b=Math.max(b,p[1]);
  }
 }
 if(r-x<18||b-y<18)return [];
 const seen=new Set(),points=[];
 for(const line of strokes){
  let prev;
  for(const [a,c] of line){
   const X=22*(a-x)/(r-x),Y=22*(c-y)/(b-y);
   if(prev){
    const dx=X-prev[0],dy=Y-prev[1],steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
    for(let j=0;j<=steps;j++){
     const u=Math.round(prev[0]+j*dx/steps),v=Math.round(prev[1]+j*dy/steps),key=u+v*23;
     if(!seen.has(key)){seen.add(key);points.push([u,v]);}
    }
   }
   prev=[X,Y];
  }
 }
 return points;
}
function sketchChoice(strokes){
 const input=trace(strokes);
 if(input.length<28||input.length>340)return '';
 outlines??=Object.entries(drawings).map(([k,v])=>[k,trace(v)]);
 function distance(a,b){
  let total=0;
  for(const [x,y] of a){
   let min=64;
   for(const [u,v] of b){min=Math.min(min,(x-u)**2+(y-v)**2);if(!min)break;}
   total+=min;
  }
  return total/a.length;
 }
 const ranked=outlines.map(([k,v])=>[k,distance(input,v)+distance(v,input)]).sort((a,b)=>a[1]-b[1]);
 return ranked[0][1]<=12&&ranked[0][1]<ranked[1][1]*.92?ranked[0][0]:'';
}
function wordChoice(history){
 const pool=words.filter(w=>history.every(t=>t.v!==w&&wordClue(t.v,w)===t.c));
 let best='',cost=Infinity;
 for(const w of pool){
  const groups=new Map();
  for(const candidate of pool){
   const clue=wordClue(w,candidate);
   groups.set(clue,(groups.get(clue)||0)+1);
  }
  const risk=Array.from(groups.values()).reduce((total,n)=>total+n*n,0);
  if(risk<cost){cost=risk;best=w;}
 }
 return best;
}
function finishScore(s){s.winner=s.score[0]===s.score[1]?-1:s.score[0]>s.score[1]?0:1;}
function wordClue(guess,word){let a=range(5).map(()=>'-'),counts={};for(let i=0;i<5;i++)if(guess[i]===word[i])a[i]='g';else counts[word[i]]=(counts[word[i]]||0)+1;for(let i=0;i<5;i++)if(a[i]!=='g'&&counts[guess[i]]>0){a[i]='y';counts[guess[i]]--;}return a.join('');}
function gridStep(s,i){
 if(s.winner!==undefined||!['c4','gomo'].includes(s.g)||!gridMoves(s).includes(i))throw Error('Langkah tidak sah.');
 const c4=s.g==='c4',next={...s,b:drop(s,i,s.turn),turn:1-s.turn};
 if(lines(next.b,c4?7:11,c4?6:11,c4?4:5,s.turn))next.winner=s.turn;
 else if(!gridMoves(next).length)next.winner=-1;
 return next;
}
function action(raw,a){let s=copy(raw),g=s.g,d=s.d;const fail=()=>{throw Error('Langkah tidak sah.');};if(s.winner!==undefined)fail();if(['bingo75','multi','kilat'].includes(g)){if(a.type==='mark'){let n=Number(a.i);if(!s.cards[0].includes(n)||!s.called.includes(n)||s.marked[0].includes(n))fail();s.marked[0].push(n);if(bingoWin(s.cards[0],s.marked[0],g==='multi'?5:1))s.winner=0;}else if(a.type==='call'){if(s.pool.length){let n=s.pool.pop();s.called.push(n);s.log='Angka '+n;if(s.cards[1].includes(n)&&Math.random()<chance(d))s.marked[1].push(n);if(d==='hard'&&Math.random()<.25){let m=s.called.find(x=>s.cards[1].includes(x)&&!s.marked[1].includes(x));if(m!==undefined)s.marked[1].push(m);}if(bingoWin(s.cards[1],s.marked[1],g==='multi'?5:1))s.winner=1;}else{s.winner=bingoWin(s.cards[0],s.marked[0],g==='multi'?5:1)?0:bingoWin(s.cards[1],s.marked[1],g==='multi'?5:1)?1:-1;}}else fail();}
else if(g==='ular'){if(a.type!=='roll')fail();for(let i of [0,1]){let n=1+Math.floor(Math.random()*6),to=s.pos[i]+n;if(to<=100)s.pos[i]=snakes[to]||to;s.log+=(i?' · Bot':'Kamu')+' dadu '+n+' → '+s.pos[i];if(s.pos[i]===100){s.winner=i;break;}}s.log=s.log.slice(-120);}
else if(g==='c4'||g==='gomo'){if(a.type!=='place')fail();s=gridStep(s,a.i);if(s.winner===undefined)s=gridStep(s,boardBot(s,d));}
else if(g==='memory'){if(a.type!=='flip'||!Number.isInteger(a.i)||a.i<0||a.i>=16||s.taken.includes(a.i)||s.open.includes(a.i)||s.open.length===2)fail();s.open.push(a.i);s.seen[a.i]=s.b[a.i];if(s.open.length===2&&s.b[s.open[0]]===s.b[s.open[1]]){s.taken.push(...s.open);s.score[0]++;if(s.taken.length===16)finishScore(s);}} 
else if(g==='tebak'){let n=Number(a.i);if(a.type!=='guess'||!Number.isInteger(n)||n<s.lo||n>s.hi)fail();for(let i of [0,1]){let x=i?(d==='hard'?Math.floor((s.lo+s.hi)/2):d==='normal'&&Math.random()<.65?Math.floor((s.lo+s.hi)/2):s.lo+Math.floor(Math.random()*(s.hi-s.lo+1))):n;if(x===s.target){s.winner=i;s.log='Angka rahasia: '+x;break;}if(x<s.target)s.lo=x+1;else s.hi=x-1;s.log=(i?'Bot':'Kamu')+' menebak '+x+'; batas '+s.lo+'–'+s.hi;}}
else if(g==='kuis'||g==='emo'){let q=s.questions[s.round];if(a.type!=='answer'||!Number.isInteger(a.i)||a.i<0||a.i>3)fail();const answer=quizChoice(q[0],q[1]),choice=d==='hard'||Math.random()<chance(d)?answer:Math.floor(Math.random()*q[1].length);s.score[0]+=Number(a.i===q[2]);s.score[1]+=Number(choice===q[2]);s.log='Bot memilih '+(q[1][choice]||'lewat')+' · Jawaban: '+q[1][q[2]];if(++s.round===s.questions.length)finishScore(s);}
else if(g==='kata'){let v=String(a.text||'').trim().toUpperCase();if(a.type!=='word'||!/^[A-Z]{5}$/.test(v)||s.tries.some(t=>t.v===v))fail();s.tries.push({v,c:wordClue(v,s.word)});if(v===s.word)s.winner=0;else{let options=words.filter(w=>!s.botTries.some(t=>t.v===w)&&(d==='easy'||s.botTries.every(t=>wordClue(t.v,w)===t.c)));let w=pick(options.length?options:words);if(d==='hard')w=wordChoice(s.botTries)||w;s.botTries.push({v:w,c:wordClue(w,s.word)});if(w===s.word)s.winner=1;else if(s.tries.length===6)s.winner=-1;}if(s.winner!==undefined)s.log='Kata: '+s.word;}
else if(g==='gambar'){if(s.phase==='guess'){if(a.type!=='guess'||!String(a.text||'').trim())fail();s.score[0]+=Number(String(a.text).trim().toLowerCase()===s.word);s.log='Gambar bot: '+s.word;s.phase='draw';s.word=pick(Object.keys(drawings));}else{if(a.type!=='draw'||!Array.isArray(a.strokes)||!a.strokes.length)fail();const guess=sketchChoice(a.strokes);s.score[1]+=Number(guess===s.word);s.log=guess?'Bot menebak '+guess+' · Gambar '+s.word:'Bentuk belum dikenali · Gambar '+s.word;s.round++;if(s.round===3)finishScore(s);else{s.phase='guess';s.word=pick(Object.keys(drawings));}}}
else fail();return s;}
function memoryNext(raw){let s=copy(raw);if(s.g!=='memory'||s.open.length!==2||s.winner!==undefined)return s;let matched=s.b[s.open[0]]===s.b[s.open[1]];s.open=[];if(matched)return s;let free=range(16).filter(i=>!s.taken.includes(i));if(free.length<2){finishScore(s);return s;}let pair=null;if(s.d==='hard'||Math.random()<chance(s.d)){for(let i of free){let j=free.find(k=>k!==i&&s.seen[k]!==undefined&&s.seen[k]===s.seen[i]);if(j!==undefined&&s.seen[i]!==undefined){pair=[i,j];break;}}}if(!pair&&s.d==='hard'){
 const unknown=shuf(free.filter(i=>s.seen[i]===undefined));
 const i=unknown.shift()??free[0];
 const shown=s.b[i];
 const j=free.find(k=>k!==i&&s.seen[k]===shown)??unknown[0]??free.find(k=>k!==i);
 pair=[i,j];
}
if(!pair)pair=shuf(free).slice(0,2);pair.forEach(i=>s.seen[i]=s.b[i]);s.log='Bot membuka '+pair.map(i=>s.b[i]+1).join(' dan ');if(s.b[pair[0]]===s.b[pair[1]]){s.taken.push(...pair);s.score[1]++;}if(s.taken.length===16)finishScore(s);return s;}
function chooseExisting(g,s,opts,d){if(!opts.length)return null;if(d==='easy')return pick(opts);let E=root.XMS132;if(g==='ttt')return root.XMS134.tttBest(s);let score=a=>{if(g==='ludo')return a.type==='piece'?(s.p[s.turn][a.i]<0?20:s.p[s.turn][a.i]+s.die===57?100:s.p[s.turn][a.i]):0;if(g==='gaple')return a.type==='tile'?Math.floor(s.hands[s.turn][a.i]/7)+s.hands[s.turn][a.i]%7:0;if(g==='warna')return a.type==='card'?(['D','S','R'].includes(s.hands[s.turn][a.i].v)?8:s.hands[s.turn][a.i].c===-1?2:4):0;if(g==='kapal'){let hit=s.shots[s.turn].filter(i=>s.fleet[1-s.turn].includes(i));return hit.some(i=>Math.abs(i-a.i)===7||Math.floor(i/7)===Math.floor(a.i/7)&&Math.abs(i-a.i)===1)?5:(a.i%2===0?1:0);}if(g==='kotak'){let n=E.move(g,s,s.turn,2,a);return n.boxes.filter(x=>x===s.turn).length*10-n.edges.filter(x=>x!==-1).length;}if(g==='reversi'){let n=E.move(g,s,s.turn,2,a);return ([0,7,56,63].includes(a.i)?40:0)+n.b.split(String(s.turn)).length;}if(g==='catur'){let val={p:1,n:3,b:3,r:5,q:9,k:0},n=E.move(g,s,s.turn,2,a);if(n.winner===s.turn)return 1000;if(n.winner===1-s.turn)return -1000;let material=Array.from(n.chess.b).reduce((v,p)=>v+(val[p.toLowerCase()]||0)*(p===p.toLowerCase()?1:-1),0);return material*(s.turn===1?1:-1)+(a.t%16>=2&&a.t%16<=5?.1:0);}return 0;};if(d==='normal'&&Math.random()<.35)return pick(opts);let rated=opts.map(a=>({a,v:score(a)})),best=Math.max(...rated.map(x=>x.v));return pick(rated.filter(x=>x.v===best)).a;}
// Serialize only the acting player's observation, never the opponent's hand,
// unused deck or any unobserved ship. Dice are rolled by the engine alone.
function visibleState(g,s,options){
 const p=s.turn;
 if(g==='kapal'){
  const shots=s.shots[p].slice();
  return {shots,hits:shots.filter(i=>s.fleet[1-p].includes(i)),options};
 }
 if(g==='gaple'||g==='warna'){
  const hand=s.hands[p].slice(),other=s.hands[1-p].length;
  return g==='gaple'?{hand,other,chain:s.chain,options}:{hand,other,options};
 }
 if(g==='ludo')return {p:s.p,die:s.die,turn:p,options};
 if(['c4','gomo','reversi','kotak','catur','ttt'].includes(g))return s;
 throw Error('Papan tidak didukung.');
}
const pure={sketchChoice,quizChoice,wordChoice,templates:drawings,visibleState,gridStep,gridMoves,drop,extra,levels,start,action,memoryNext,wordClue,lines,bingoWin,bingoLines,boardBot,chooseExisting};if(typeof module!=='undefined'&&module.exports){module.exports=pure;return;}
let active=null,timeout=null;function stop(){clearTimeout(timeout);active=null;}
function render(el,s,on){active=s;clearTimeout(timeout);let h='',g=s.g,done=s.winner!==undefined;const btn=(t,a,disabled=false)=>'<button type="button" '+(disabled||done?'disabled ':'')+'data-bot="'+encodeURIComponent(JSON.stringify(a))+'">'+t+'</button>';const grid=(arr,n)=>'<div class="v135grid" style="--cols:'+n+'">'+arr.join('')+'</div>';h='<p role="status">'+(done?(s.winner===0?'Kamu menang!':s.winner===1?'Bot menang.':'Seri.'):'AI Papan • '+s.d)+' | Kamu '+s.score[0]+' : '+s.score[1]+' Bot</p><p>'+s.log+'</p>';
if(['bingo75','multi','kilat'].includes(g)){if(g==='multi')h+='<p>Garis kamu: '+Math.min(5,bingoLines(s.cards[0],s.marked[0]))+'/5 · Bot: '+Math.min(5,bingoLines(s.cards[1],s.marked[1]))+'/5</p>';h+=btn('Panggil angka berikutnya',{type:'call'})+(s.called.length?'<div class="x142-called" aria-label="Angka terakhir">'+s.called.at(-1)+'</div>':'')+'<p>Keluar: '+s.called.join(', ')+'</p>'+grid(s.cards[0].map(n=>btn(n===0?'★':s.marked[0].includes(n)?'✓ '+n:n,{type:'mark',i:n},n===0||!s.called.includes(n)||s.marked[0].includes(n))),Math.sqrt(s.cards[0].length));}
if(g==='ular'){let rolls=Array.from(s.log.matchAll(/(Kamu|Bot) dadu ([1-6])/g));h+=(rolls.length?'<div class="x142-rolls">'+rolls.slice(-2).map(v=>'<span>'+v[1]+' <span data-x142-die="'+v[2]+'">'+v[2]+'</span></span>').join('')+'</div>':'')+btn('🎲 Lempar dadu',{type:'roll'})+grid(range(100).reverse().map(i=>{let n=i+1;return '<span>'+n+(s.pos[0]===n?' 🔵':'')+(s.pos[1]===n?' 🔴':'')+(snakes[n]?' ↪'+snakes[n]:'')+'</span>';}),10);}
if(g==='c4'||g==='gomo'){if(g==='c4')h+=grid(range(7).map(i=>btn('↓',{type:'place',i},s.b[i]!==-1)),7);h+=grid(s.b.map((x,i)=>g==='c4'?'<span>'+(['🔵','🔴'][x]||'·')+'</span>':btn(['⚫','⚪'][x]||'·',{type:'place',i},x!==-1)),g==='c4'?7:11);}
if(g==='memory'){h+=grid(s.b.map((v,i)=>btn(s.taken.includes(i)?'✓':s.open.includes(i)?['🍎','🌙','🎈','🚗','🐱','⭐','🌻','🍉'][v]:'?',{type:'flip',i},s.taken.includes(i)||s.open.includes(i)||s.open.length===2)),4);if(s.open.length===2&&!done)timeout=setTimeout(()=>{if(active===s&&el.isConnected&&root.XMSOnline?.allowed())on(memoryNext(s));},850);}
if(g==='tebak')h+='<p>Tebak antara '+s.lo+' dan '+s.hi+'</p><input id="v135input" type="number" min="'+s.lo+'" max="'+s.hi+'" placeholder="Angka">'+btn('Tebak',{type:'guess'});
if(g==='kuis'||g==='emo'){let q=s.questions[s.round];if(q)h+='<h3>Soal '+(s.round+1)+': '+q[0]+'</h3>'+q[1].map((v,i)=>btn(v,{type:'answer',i})).join('');}
if(g==='kata'){h+=s.tries.map(t=>grid(t.v.split('').map((x,i)=>'<span class="clue-'+t.c[i]+'">'+x+'</span>'),5)).join('')+'<p>Percobaan '+s.tries.length+'/6. Hijau tepat, kuning salah posisi.</p><input id="v135input" maxlength="5" placeholder="Kata 5 huruf">'+btn('Tebak',{type:'word'});}
if(g==='gambar'){h+='<p>Ronde '+Math.min(s.round+1,3)+'/3. '+(s.phase==='draw'?'Gambar: '+s.word:'Tebak gambar bot.')+' Bot mencocokkan goresan dengan enam pola lokal.</p><canvas id="v135canvas" width="400" height="280"></canvas>';h+=s.phase==='guess'?'<input id="v135input" maxlength="40" placeholder="Tebakan">'+btn('Tebak',{type:'guess'}):btn('Kirim gambar',{type:'draw'})+btn('Hapus',{type:'clear'});}
el.innerHTML=h;root.XMS142?.decorate(el,g,done&&s.winner===0);let strokes=[];let cv=el.querySelector('canvas');if(cv){let c=cv.getContext('2d');const draw=()=>{c.fillStyle='#fff';c.fillRect(0,0,400,280);c.strokeStyle='#111';c.lineWidth=3;for(let l of strokes){c.beginPath();l.forEach((p,i)=>i?c.lineTo(p[0]*.4,p[1]*.28):c.moveTo(p[0]*.4,p[1]*.28));c.stroke();}};if(s.phase==='guess')strokes=drawings[s.word];else if(!done){let down=false,pt=e=>{let r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*1000,(e.clientY-r.top)/r.height*1000];};cv.onpointerdown=e=>{if(active!==s||!root.XMSOnline?.allowed()||strokes.length>=64)return;down=true;cv.setPointerCapture(e.pointerId);strokes.push([pt(e)]);};cv.onpointermove=e=>{if(down&&active===s&&root.XMSOnline?.allowed()&&strokes.at(-1)?.length<1024){strokes.at(-1).push(pt(e));draw();}};cv.onpointerup=cv.onpointercancel=()=>{down=false;};}draw();el.querySelectorAll('[data-bot]').forEach(b=>b.onclick=()=>{let a=JSON.parse(decodeURIComponent(b.dataset.bot));if(active!==s||!root.XMSOnline?.allowed())return;if(a.type==='clear'){strokes=[];draw();}else try{if(a.type==='draw')a.strokes=strokes;else if(a.type==='guess')a.text=el.querySelector('input').value;on(action(s,a));}catch(e){root.pesan('pesanRoom',e.message);}});return;}
el.querySelectorAll('[data-bot]').forEach(b=>b.onclick=()=>{let a=JSON.parse(decodeURIComponent(b.dataset.bot));let input=el.querySelector('input');if(input){a.i=Number(input.value);a.text=input.value;}try{
 if(!root.XMSOnline?.allowed()||active!==s)return;
 if(g==='c4'||g==='gomo'){if(s.turn===0)on(gridStep(s,a.i));}
 else on(action(s,a));
}catch(e){root.pesan('pesanRoom',e.message);}});}
root.XMSBot135={...pure,render,stop};})(typeof window!=='undefined'?window:globalThis);
