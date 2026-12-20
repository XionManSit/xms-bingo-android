/* V134: social lobby, opt-in public room directory, aiBoard and progress. */
(function(root){'use strict';
const names={bingo75:'Bingo 75',multi:'Bingo Multiplayer',ttt:'Tic Tac Toe',ular:'Ular Tangga',c4:'Connect Four',suit:'Suit',memory:'Memory Match',tebak:'Tebak Angka',kuis:'Kuis Cepat',kata:'Tebak Kata',gomo:'Gomoku',kilat:'Bingo Kilat',emo:'Tebak Emoji',ludo:'Ludo',gaple:'Domino Gaple',warna:'Kartu Warna',kapal:'Perang Kapal',kotak:'Sambung Kotak',reversi:'Reversi',catur:'Catur',gambar:'Tebak Gambar'};
const caps={bingo75:24,multi:4,ttt:2,ular:4,c4:2,suit:2,memory:4,tebak:4,kuis:6,kata:4,gomo:2,kilat:6,emo:6,ludo:4,gaple:4,warna:6,kapal:2,kotak:4,reversi:2,catur:2,gambar:6};
const playable=g=>root.XMSCatalog156?.permitsMode(g,'multi')===true;
const tourGames=['kapal','catur'];
const botGames=Object.keys(names).filter(g=>root.XMSCatalog156?.permitsMode(g,'ai','extreme'));
const pathType=g=>g==='bingo75'?'rooms':g==='multi'?'rooms-multi':'rooms-papan';
const viewType=g=>g==='bingo75'?'bingo75':g==='multi'?'multi':'papan';
const safe=(x)=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayAt=t=>Math.floor((t+25200000)/86400000);
const progress=(s={},d={})=>{let m=Math.max(0,Number(s.main)||0),w=Math.max(0,Math.min(m,Number(s.menang)||0)),xp=m*20+w*30;return {xp,level:Math.floor(xp/250)+1,coins:m*5+w*10+Math.max(0,Number(d.count)||0)*25,within:xp%250};};
function roomMeta(g,c,r,t){if(!r||!caps[g]||!r.hostUid||r.hostKeluar||r.status==='ditutup')return null;let session=r.createdAt||r.dibuat;if(!session)return null;let n=Object.keys(r.pemain||{}).length,waiting=g==='bingo75'?r.status==='menunggu'&&!(r.riwayat||[]).length:r.status==='tunggu';return {game:g,type:pathType(g),code:c,hostUid:r.hostUid,session,players:n,capacity:caps[g],waiting:!!waiting,status:r.pemenang?'selesai':String(r.status||'tunggu'),updated:t};}
// Do not silently join or watch a different room after its code is reused.
function sameDirectorySession(ref,current,t){return !!(ref&&current&&ref.code===current.code&&ref.game===current.game&&ref.type===current.type&&Number.isFinite(ref.session)&&ref.session>0&&ref.session===current.session&&Number.isFinite(current.updated)&&current.updated<=t+30000&&t-current.updated<120000);}
function candidates(rows,g,t){return Object.values(rows||{}).filter(r=>r&&r.game===g&&r.waiting&&r.players<r.capacity&&r.updated<=t+30000&&t-r.updated<120000).sort((a,b)=>b.players-a.players||a.updated-b.updated);}
function history(s){return Object.values(s&&s.history134||{}).sort((a,b)=>b.time-a.time).slice(0,50);}
function nextDaily(old,t){let day=dayAt(t);if(old&&old.day>=day)return undefined;return {day,count:(old&&old.count||0)+1};}
function matchWinner(t,idx,r){let pair=t.matches&&t.matches[idx];if(!pair||!pair.a||!pair.b||pair.winner||!r||r.game!==t.game||r.status!=='selesai'||!r.pemenang||![pair.a,pair.b].includes(r.pemenang)||!r.pemain||Object.keys(r.pemain).length!==2||!r.pemain[pair.a]||!r.pemain[pair.b]||Number(r.dibuat)<Number(t.started))throw Error('Hasil room tidak cocok, belum selesai, seri, atau berasal dari sebelum turnamen.');return r.pemenang;}
function seedTournament(t,rows,now){if(t.status!=='open')throw Error('Pendaftaran ditutup.');let a=Object.values(rows||{}).filter(x=>x&&x.name).sort((x,y)=>x.time-y.time||x.name.localeCompare(y.name));let n=[...new Set(a.map(x=>x.name))].slice(0,4);if(n.length<4)throw Error('Diperlukan empat peserta.');return {...t,status:'playing',started:now,matches:{s1:{a:n[0],b:n[1]},s2:{a:n[2],b:n[3]}}};}
function advanceTournament(t,idx,w,code){let p=t.matches&&t.matches[idx];if(t.status!=='playing'||!p||p.winner||![p.a,p.b].includes(w)||Object.values(t.matches).some(m=>m.code===code))throw Error('Pertandingan tidak sah atau room telah dipakai.');let out=JSON.parse(JSON.stringify(t));out.matches[idx]={...p,winner:w,code};if(idx==='final'){out.status='done';out.champion=w;}else if(out.matches.s1.winner&&out.matches.s2.winner&&!out.matches.final)out.matches.final={a:out.matches.s1.winner,b:out.matches.s2.winner};return out;}
function tttWin(b){for(let a of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])if(b[a[0]]&&a.every(i=>b[i]===b[a[0]]))return b[a[0]];return b.every(Boolean)?'seri':'';}
function tttBest(b){function score(v,turn,d){let w=tttWin(v);if(w)return w==='O'?10-d:w==='X'?d-10:0;let z=v.map((x,i)=>{if(x)return null;let n=v.slice();n[i]=turn;return score(n,turn==='O'?'X':'O',d+1);}).filter(x=>x!==null);return turn==='O'?Math.max(...z):Math.min(...z);}let best=-Infinity,idx=-1;b.forEach((v,i)=>{if(v)return;let n=b.slice();n[i]='O';let q=score(n,'X',0);if(q>best){best=q;idx=i;}});return idx;}
function suitRound(raw,a,d='normal',random=Math.random){if(!Number.isInteger(a)||a<0||a>2||!['easy','normal','hard'].includes(d)||raw.you>=2||raw.bot>=2)throw Error('Langkah tidak sah.');const s={...raw,counts:(raw.counts||[0,0,0]).slice()};let h=s.counts,z=Math.floor(random()*3);if(d!=='easy'&&h.reduce((p,c)=>p+c,0)>=2&&(d==='hard'||random()<.5)){let peak=Math.max(...h),opts=h.flatMap((v,i)=>v===peak?[i]:[]),guess=opts[Math.floor(random()*opts.length)];z=(guess+2)%3;}h[a]++;if(a!==z){if((a+1)%3===z)s.you++;else s.bot++;}s.log='Bot memilih '+['Batu','Gunting','Kertas'][z];return s;}
const pure={suitRound,names,caps,dayAt,progress,roomMeta,sameDirectorySession,candidates,history,nextDaily,seedTournament,advanceTournament,matchWinner,tttWin,tttBest,botActions};if(typeof module!=='undefined'&&module.exports){module.exports=pure;return;}
if(typeof document==='undefined'&&typeof importScripts==='function'){root.XMS134=pure;return;}
const api=(m,p,b)=>root.xmsApi(m,p,b),txn=(p,f)=>root.xmsTransaksi(p,f,true),now=()=>root.xmsServerNow();
let identityKey='',identityPromise=null,modal=null,body=null,msg=null,refreshTimer=null,screen=0,bot=null,botTimer=null,roomRef=null,inviteSeen=new Set(),inviteAccount='',busy=false,aiWorkerSession=null,aiWorkerSequence=0,aiRequestSequence=0;
const me=()=>root.getAuthUser(),uid=()=>root.xmsUid();const requireUser=()=>{let a=me();if(!a||!a.username||!uid())throw Error('Masuk ke akun terlebih dahulu.');return a.username;};
async function identity(){let u=requireUser(),id=uid(),k=id+'|'+u;if(identityKey===k)return;if(identityPromise&&identityPromise.k===k)return identityPromise.p;let p=(async()=>{await api('PUT','/xms134/identity/'+encodeURIComponent(id)+'.json',u);if(uid()!==id||me()?.username!==u)throw Error('Sesi berubah.');identityKey=k;})();identityPromise={k,p};try{await p;}finally{if(identityPromise?.p===p)identityPromise=null;}}
const base='/xms134/';const own=(n)=>base+n+'/'+encodeURIComponent(uid())+'.json';
const q=(s)=>body.querySelector(s);const select=(id,opts)=>'<select id="'+id+'">'+opts.map(k=>'<option value="'+k+'">'+safe(names[k])+'</option>').join('')+'</select>';
function close(){stopAiWorkerSession('board-close');root.XMSBot135?.stop();screen++;if(refreshTimer)clearInterval(refreshTimer);refreshTimer=null;if(botTimer)clearTimeout(botTimer);botTimer=null;bot=null;roomRef=null;modal?.remove();modal=body=msg=null;}
function open(title){close();let d=document.createElement('div');d.id='xms134Modal';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.innerHTML='<section><header><b>'+safe(title)+'</b><div><button data-home aria-label="Kembali ke Arena">⌂</button> <button data-close aria-label="Tutup">✕</button></div></header><div class="v134body"></div><p class="v134msg" role="status"></p></section>';document.body.append(d);modal=d;root.XMS154?.section(d,title);root.XMS137?.arm();body=d.querySelector('.v134body');msg=d.querySelector('.v134msg');d.querySelector('[data-close]').onclick=close;d.querySelector('[data-home]').onclick=dashboard;d.addEventListener('click',e=>{if(e.target===d)close();});return screen;}
function note(s){if(msg)msg.textContent=s||'';}
function action(fn){return async(e)=>{if(busy)return;let at=screen;busy=true;try{note('Memproses…');await fn(e);if(at===screen&&msg?.textContent==='Memproses…')note('');}catch(err){if(msg)note(err.message||String(err));else alert(err.message||String(err));}finally{busy=false;}};}
function btn(id,label){return '<button id="'+id+'" type="button">'+safe(label)+'</button>';}
function bind(id,f){let el=q('#'+id);if(el)el.onclick=action(f);}
function view(){let v=root.xmsViewAktif||document.documentElement.dataset.view;let f=root.frameWindow('frame-'+v);try{return f&&typeof f.xms134Room==='function'?f.xms134Room():null;}catch(e){return null;}}
async function fetchRoom(ref){return api('GET','/'+ref.type+'/'+encodeURIComponent(ref.code)+'.json');}
async function directory(){await identity();return await api('GET',base+'directory.json?orderBy=%22updated%22&limitToLast=80')||{};}
function roomRefFrom(g,c){return {game:g,type:pathType(g),code:c};}
async function publish(ref,enable){await identity();let r=await fetchRoom(ref);if(!r||r.hostUid!==uid())throw Error('Hanya host room yang bisa mengatur publik/privat.');if(root.XMSRoom.game(ref.code)!==ref.game)throw Error('Room lama tetap privat; gunakan kode V133 baru.');if(!enable){await api('DELETE',base+'directory/'+ref.code+'.json');return;}let meta=roomMeta(ref.game,ref.code,r,now());if(!meta)throw Error('Room tidak aktif.');await api('PUT',base+'directory/'+ref.code+'.json',meta);}
async function join(ref){let active=root.frameWindow('frame-'+viewType(ref.game))?.xms134Room?.();if(view()?.code||active?.code)throw Error('Keluar dari room aktif sebelum bergabung.');await enabled(ref.game);let d=await api('GET',base+'directory/'+ref.code+'.json');let r=await fetchRoom(ref),m=roomMeta(ref.game,ref.code,r,now());if(!sameDirectorySession(ref,d,now())||!m||!sameDirectorySession(d,m,now())||!m.waiting||m.players>=m.capacity)throw Error('Room sudah dimulai, penuh, atau ditutup. Muat ulang daftar.');close();if(ref.game==='bingo75')root.openBingo75Player(ref.code);else if(ref.game==='multi')root.openMultiPlayer(ref.code);else root.openPapan(ref.code,ref.game);}
async function enabled(g){if(!playable(g))throw Error('Game ini tidak aktif di katalog V156.');let p=await api('GET','/config/pengaturan.json')||{};if(p.pemeliharaan?.aktif&&me()?.role!=='admin')throw Error('Game sedang dalam pemeliharaan.');if(p.gameOff?.[g])throw Error('Game sedang dinonaktifkan admin.');return p;}
async function createPublic(g){await enabled(g);if(g==='bingo75'){close();root.openBingo75Home();alert('Belum ada room publik Bingo 75. Buat room sebagai host, lalu pilih Publik di tombol Room+.');return;}let v=viewType(g);close();root.switchView(v);if(root.xmsViewAktif!==v)throw Error('Game tidak tersedia.');await root.xmsMuatFrame(v);let f=root.frameWindow('frame-'+v);if(!f||!f.xms134Create)throw Error('Halaman game belum siap.');let r=await f.xms134Create(g);if(r&&r.code)try{await publish(r,true);}catch(e){alert('Room dibuat, tetapi belum masuk daftar publik: '+e.message);}}
function dashboard(){let t=open('XMS Arena · ' + (root.VERSI_SHELL || 'V155'));body.innerHTML='<div class="v134hero"><b>Arena bersama</b><p>Temukan lawan, kumpulkan EXP, dan main bersama teman.</p></div><div class="v134tiles">'+[['rooms','⚡ Main cepat & room aktif'],['resume','🔄 Lanjutkan room'],['aiBoard','🤖 AI Papan'],['progress','⭐ Level, koin & hadiah'],['rank','🏆 Ranking per game'],['history','🕘 Riwayat pertandingan'],['fav','❤️ Game favorit'],['tour','🏅 Turnamen'],['invite','🔔 Undangan'],['health','🛡 Keamanan & kesehatan'],['premium','🏆 Kompetisi & komunitas']].map(([k,l])=>btn('v134_'+k,l)).join('')+'</div>';root.XMS154?.tiles(q('.v134tiles'),'arena');for(let [k,f] of Object.entries({rooms:rooms,resume:resume,aiBoard:aiBoard,progress:profile,rank:rankings,history:hist,fav:favorites,tour:tournaments,invite:invitations,health:()=>root.XMS135.monitor(),premium:()=>{close();root.XMS138.home();}}))bind('v134_'+k,f);}
async function rooms(){open('Room publik & main cepat');body.innerHTML='<p>Room privat hanya dibagikan lewat kode; room publik muncul di daftar. Ini bukan perlindungan data rahasia.</p>'+select('v134Game',Object.keys(names).filter(playable))+'<div class="v134row">'+btn('v134Find','⚡ Cari lawan')+btn('v134Create','＋ Buat room publik')+btn('v134Reload','Muat ulang')+'</div><div id="v134List">Memuat…</div>';let filter=q('#v134Game');filter.value='multi';root.XMS154?.roomSelect(filter);root.XMS154?.tiles(q('.v134row'),'room');let load=async()=>{let token=screen,g=filter.value,rows=await directory();if(token!==screen||filter.value!==g)return;let el=q('#v134List');el.innerHTML='';let rs=Object.values(rows).filter(x=>x&&x.game===g&&now()-x.updated<120000&&x.updated<=now()+30000).sort((a,b)=>b.updated-a.updated);if(!rs.length)el.textContent='Belum ada room publik aktif untuk game ini.';rs.forEach(r=>{let item=document.createElement('div');item.className='v134item';item.innerHTML='<b>'+safe(r.code)+'</b> <span>'+safe(r.status)+' · '+r.players+'/'+r.capacity+'</span><div class="v134row">'+(r.waiting&&r.players<r.capacity?'<button data-join>Gabung</button>':'')+'<button data-watch>👁 Tonton</button></div>';el.append(item);let b=item.querySelector('[data-join]');if(b)b.onclick=action(()=>join(r));item.querySelector('[data-watch]').onclick=action(()=>watch(r));});};filter.onchange=action(load);bind('v134Reload',load);bind('v134Create',()=>createPublic(filter.value));bind('v134Find',async()=>{let g=filter.value;await enabled(g);let r=candidates(await directory(),g,now());for(let a of r){let real=await fetchRoom(a);let m=roomMeta(g,a.code,real,now());if(sameDirectorySession(a,m,now())&&m.waiting&&m.players<m.capacity&&!real.pemain?.[me().username]&&real.hostUid!==uid())return join(a);}return createPublic(g);});await load();}
async function resume(only){
 if(!root.XMSOnline?.allowed())throw Error('Periksa sesi.');
 const actor=uid(),a=requireUser();let refs=[];try{let p=JSON.parse(localStorage.getItem('xms_last_player')||'null');if(p?.nama===a)refs.push(roomRefFrom('bingo75',p.roomId));let h=localStorage.getItem('xms_host_room');if(h&&localStorage.getItem('xms_host_user')===a)refs.push({...roomRefFrom('bingo75',h),host:true});let m=JSON.parse(localStorage.getItem('xms_last_multi')||'null');if(m?.nama===a)refs.push(roomRefFrom('multi',m.roomId));let b=localStorage.getItem('xms_last_papan');if(b)refs.push(roomRefFrom(root.XMSRoom.game(b)||'ttt',b));}catch(e){}
 refs=refs.filter(r=>r&&root.XMSRoom.valid(r.code,r.game)&&(typeof only!=='string'||r.code===only));
 open('Lanjutkan room');if(!refs.length){body.textContent='Tidak ada sesi room tersimpan.';return;}for(let r of refs){let row=document.createElement('button');row.textContent='Lanjutkan '+r.code;body.append(row);row.onclick=action(async()=>{let data=await fetchRoom(r);
 if(!root.XMSOnline.allowed()||actor!==uid()||requireUser()!==a)throw Error('Sesi berubah.');
 if(!data||!playable(data.game||r.game)||data.hostKeluar||data.status==='ditutup'||!(data.hostUid===uid()||data.pemain?.[a]||data.pending?.[a]))throw Error('Sesi sudah berakhir atau bukan milik akun ini.');let v=r.type==='rooms'?'bingo75':r.type==='rooms-multi'?'multi':'papan';close();root.switchView(v);await root.xmsMuatFrame(v);let f=root.frameWindow('frame-'+v);if(f?.xmsSambungUlang)f.xmsSambungUlang();});}}
async function watch(ref){let r=await api('GET',base+'directory/'+ref.code+'.json');if(!sameDirectorySession(ref,r,now()))throw Error('Room bukan publik atau sudah berubah. Muat ulang daftar.');let t=open('Penonton · '+ref.code);body.innerHTML='<p>Mode baca saja — status, peserta, skor dan papan terbuka. Kartu/kapal/jawaban rahasia tidak ditampilkan.</p><div id="v134Watch">Memuat…</div>';async function read(){if(t!==screen)return;let d=await api('GET',base+'directory/'+ref.code+'.json');if(t!==screen)return;if(!sameDirectorySession(ref,d,now())){q('#v134Watch').textContent='Room tidak lagi publik atau aktif.';clearInterval(refreshTimer);return;}let x=await fetchRoom(ref);if(t!==screen)return;if(!x||x.hostKeluar||x.status==='ditutup'||!sameDirectorySession(d,roomMeta(ref.game,ref.code,x,now()),now())){q('#v134Watch').textContent='Room selesai/ditutup.';clearInterval(refreshTimer);return;}let board='';if(['ttt','c4','gomo'].includes(ref.game)&&typeof x.papan==='string'){let n=ref.game==='ttt'?3:ref.game==='c4'?7:11;board='<div class="v134board" style="grid-template-columns:repeat('+n+',1fr)">'+[...x.papan].map(v=>'<span>'+safe(v==='-'?'·':v)+'</span>').join('')+'</div>';}else if(ref.game==='reversi'&&x.baru?.b)board='<div class="v134board" style="grid-template-columns:repeat(8,1fr)">'+[...x.baru.b].map(v=>'<span>'+(v==='0'?'●':v==='1'?'○':'·')+'</span>').join('')+'</div>';else if(ref.game==='catur'&&x.baru?.chess?.b){let b=x.baru.chess.b,glyph={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};board='<div class="v134board" style="grid-template-columns:repeat(8,1fr)">'+Array.from({length:64},(_,i)=>'<span style="background:'+((i%8+(i>>3))%2?'#b58863':'#f0d9b5')+';color:#111">'+(glyph[b[(i>>3)*16+i%8]]||'·')+'</span>').join('')+'</div>';}else if(['bingo75','multi','kilat'].includes(ref.game))board='<p>Angka terakhir: '+safe(x.angkaTerakhir||'–')+' · Angka ditarik: '+(x.riwayat||[]).length+'</p>';let scores='';if(x.skor&&typeof x.skor==='object')scores='<p>Skor: '+Object.entries(x.skor).filter(([k,v])=>typeof v==='number').map(([k,v])=>safe(k)+': '+v).join(' · ')+'</p>';else if(x.baru&&Array.isArray(x.baru.score))scores='<p>Skor: '+x.baru.score.map((v,i)=>safe((x.urutan||[])[i]||'P'+(i+1))+': '+safe(v)).join(' · ')+'</p>';else if(x.baru&&Array.isArray(x.baru.hands))scores='<p>Sisa kartu: '+x.baru.hands.map((v,i)=>safe((x.urutan||[])[i]||'P'+(i+1))+': '+Object.keys(v||{}).length).join(' · ')+'</p>';q('#v134Watch').innerHTML='<h3>'+safe(names[ref.game])+'</h3><p>Status: '+safe(x.status)+' · Giliran: '+safe(x.giliran||'–')+'</p><p>Peserta: '+Object.keys(x.pemain||{}).map(safe).join(', ')+'</p>'+(x.pemenang?'<p>Hasil: '+safe(x.pemenang)+'</p>':'')+scores+board;}await read();refreshTimer=setInterval(()=>{if(!document.hidden)read().catch(e=>note(e.message));},5000);}
async function roomTools(){let ref=view();if(!ref||!ref.code)throw Error('Masuk room terlebih dahulu.');await identity();let r=await fetchRoom(ref);if(!r)throw Error('Room tidak ada.');let host=r.hostUid===uid(),session=r.createdAt||r.dibuat;if(!session)throw Error('Room lama ini tidak memiliki ID sesi.');let t=open('Room+ · '+ref.code);roomRef=ref;body.innerHTML='<p>'+safe(names[ref.game])+' · '+safe(ref.code)+'</p>'+(host&&root.XMSRoom.game(ref.code)?'<div class="v134row">'+btn('v134Pub','🌐 Jadikan publik')+btn('v134Priv','🔒 Jadikan privat')+'</div><p id="v134Visibility"></p>':'')+btn('v135Safety','🛡 Lapor / blokir pemain')+'<h3>Undang teman</h3><div class="v134row"><input id="v134InviteName" maxlength="40" placeholder="Username teman">'+btn('v134InviteSend','Undang')+'</div><h3>Chat room</h3><div id="v134Chat" aria-live="polite">Memuat…</div><div class="v134row"><input id="v134Text" maxlength="240" placeholder="Pesan (maks. 240 karakter)">'+btn('v134Send','Kirim')+'</div><p class="v134small">Jangan kirim kata sandi atau data pribadi.</p>';let chat=base+'chat/'+ref.type+'/'+ref.code+'/'+session;let last=0;bind('v135Safety',()=>root.XMS135.safety(ref));await root.XMS135?.loadBlocks();async function messages(){let rows=await api('GET',chat+'.json?orderBy=%22%24key%22&limitToLast=30')||{};if(t!==screen)return;let el=q('#v134Chat');el.innerHTML=Object.values(rows).filter(x=>!root.XMS135?.blocked(x.name)&&(!root.XMS139||root.XMS139.moderate(x.text).ok)).sort((a,b)=>a.time-b.time).map(x=>'<div><b>'+safe(x.name)+'</b> '+safe(x.text)+'</div>').join('')||'<p>Belum ada pesan.</p>';el.scrollTop=el.scrollHeight;}async function vis(){if(t!==screen||!q('#v134Visibility'))return;let d=await api('GET',base+'directory/'+ref.code+'.json');if(t===screen)q('#v134Visibility').textContent=d&&d.session===session?'🌐 Publik (dapat dicari dan ditonton)':'🔒 Privat (hanya kode, bukan akses rahasia)';}bind('v134Pub',async()=>{await publish(ref,true);await vis();});bind('v134Priv',async()=>{await publish(ref,false);await vis();});bind('v134InviteSend',async()=>{let i=q('#v134InviteName'),n=i.value.trim().toLowerCase();if(!n||n===requireUser()||/[.#$\[\]\/]/.test(n))throw Error('Masukkan username teman yang valid.');let exists=await api('GET','/config/users/'+encodeURIComponent(n)+'/role.json');if(!exists)exists=await api('GET','/config/hosts/'+encodeURIComponent(n)+'/role.json');if(!exists)throw Error('Username tidak ditemukan.');await api('POST','/undangan/'+encodeURIComponent(n)+'.json',{dari:requireUser(),kode:ref.code,game:ref.game,waktu:{'.sv':'timestamp'}});i.value='';note('Undangan terkirim.');});bind('v134Send',async()=>{let input=q('#v134Text'),text=input.value.trim();if(!text)return;let checked=root.XMS139?.moderate(text);if(checked&&!checked.ok)throw Error(checked.reason);if(Date.now()-last<1500)throw Error('Tunggu sebentar sebelum mengirim.');last=Date.now();await api('POST',chat+'.json',{uid:uid(),name:requireUser(),text,time:{'.sv':'timestamp'}});input.value='';await messages();});await vis();try{await messages();}catch(e){note(e.message);}refreshTimer=setInterval(()=>{if(!document.hidden&&navigator.onLine&&(!root.XMS137?.battery()||Date.now()-last>8000))messages().catch(e=>note(e.message));},6000);}
async function profile(){let name=requireUser();await identity();let t=open('Level, EXP & hadiah');async function load(){let [s,d]=await Promise.all([api('GET','/statistik/'+encodeURIComponent(name)+'.json'),api('GET',own('daily'))]);if(t!==screen)return;let p=progress(s||{},d||{});body.innerHTML='<div class="v134hero"><h2>Level '+p.level+'</h2><p>'+p.xp+' EXP · '+p.within+'/250 menuju level berikutnya</p><progress max="250" value="'+p.within+'"></progress><h3>🪙 '+p.coins+' koin virtual</h3></div><p>20 EXP setiap permainan, 30 bonus kemenangan. Koin: 5 per main, 10 bonus kemenangan, 25 hadiah harian. Tidak bisa diuangkan atau dipertaruhkan.</p>'+btn('v134Daily',d?.day===dayAt(now())?'Hadiah hari ini sudah diambil':'🎁 Klaim 25 koin hari ini')+'<p class="v134small">Progres berasal dari statistik permainan santai; bukan saldo uang atau peringkat kompetitif terverifikasi.</p>';q('#v134Daily').disabled=d?.day===dayAt(now());bind('v134Daily',async()=>{let ok=await txn(own('daily'),old=>nextDaily(old,now()));await load();note(ok?'Hadiah harian berhasil diklaim.':'Sudah diklaim.');});}await load();}
async function rankings(){requireUser();let t=open('Ranking setiap game');body.innerHTML=select('v134RankGame',Object.keys(names))+'<p class="v134small">50 kemenangan terbanyak per game · skor santai.</p><div id="v134Ranking">Memuat…</div>';root.XMS154?.roomSelect(q('#v134RankGame'));let serial=0;async function render(){let g=q('#v134RankGame').value,request=++serial;let out=q('#v134Ranking');out.textContent='Memuat…';try{let rows=await api('GET','/statistik.json?orderBy='+encodeURIComponent(JSON.stringify('game/'+g+'/w'))+'&limitToLast=50')||{};if(t!==screen||request!==serial)return;let a=Object.entries(rows).map(([n,x])=>({name:n,w:Number(x.game?.[g]?.w)||0,m:Number(x.game?.[g]?.m)||0})).filter(x=>x.m>0).sort((a,b)=>b.w-a.w||b.m-a.m||a.name.localeCompare(b.name));out.innerHTML=a.map((x,i)=>'<div class="v134item">#'+(i+1)+' <b>'+safe(x.name)+'</b> · '+x.w+' menang / '+x.m+' main</div>').join('')||'Belum ada hasil.';}catch(e){if(t===screen&&request===serial)out.textContent=e.message;}}q('#v134RankGame').onchange=render;await render();}
async function hist(){let name=requireUser(),t=open('Riwayat pertandingan');let raw=await api('GET',own('history')),s={history134:raw||{}};if(t!==screen)return;body.innerHTML='<p>50 hasil terakhir yang tercatat sejak V134.</p>'+history(s).map(x=>'<div class="v134item"><b>'+safe(names[x.game]||x.game)+'</b> · '+safe(x.result)+'<br>'+safe(x.code)+' · '+safe(new Date(x.time).toLocaleString('id-ID'))+'</div>').join('');if(!history(s).length)body.innerHTML+='<p>Belum ada pertandingan yang tercatat.</p>';}
async function favorites(){await identity();let t=open('Game favorit');let f=await api('GET',own('favorites'))||{};if(t!==screen)return;body.innerHTML='<p>Pilih bintang untuk menyimpan atau menghapus favorit akun.</p>';Object.keys(names).sort((a,b)=>Number(!!f[b])-Number(!!f[a])).forEach(g=>{let r=document.createElement('div');r.className='v134item v134row';let star=document.createElement('button'),play=document.createElement('button');star.textContent=(f[g]?'★ ':'☆ ')+names[g];play.textContent='Main';
const src=root.XMSArt143?.['icon-'+g];
if(src){
 const icon=document.createElement('img');
 icon.alt='';icon.className='x142-choice-icon';icon.src=src;icon.loading='lazy';
 r.append(icon);
}
r.append(star,play);body.append(r);star.onclick=action(async()=>{await api(f[g]?'DELETE':'PUT',base+'favorites/'+uid()+'/'+g+'.json',f[g]?undefined:true);f[g]=!f[g];star.textContent=(f[g]?'★ ':'☆ ')+names[g];});play.onclick=()=>{close();if(g==='bingo75')root.openBingo75Home();else if(g==='multi')root.openMultiPlayer();else root.openPapan('',g);};});}
async function invitations(){let n=requireUser(),t=open('Notifikasi undangan');let rows=await api('GET','/undangan/'+encodeURIComponent(n)+'.json')||{};if(t!==screen)return;let entries=Object.entries(rows).filter(([k,v])=>now()-v.waktu<600000&&!root.XMS135?.blocked(v.dari)).sort((a,b)=>b[1].waktu-a[1].waktu);if(!entries.length)body.textContent='Tidak ada undangan aktif.';for(let [k,v] of entries){let g=root.XMSRoom.game(v.kode)||v.game||'ttt',r=document.createElement('div');r.className='v134item';r.innerHTML='<b>'+safe(v.dari)+'</b> · '+safe(names[g]||g)+' · '+safe(v.kode)+'<div class="v134row"><button data-ok>Gabung</button><button data-no>Abaikan</button></div>';body.append(r);let path='/undangan/'+encodeURIComponent(n)+'/'+encodeURIComponent(k)+'.json';r.querySelector('[data-no]').onclick=action(async()=>{await api('DELETE',path);r.remove();});r.querySelector('[data-ok]').onclick=action(async()=>{await api('DELETE',path);close();if(g==='bingo75')root.openBingo75Player(v.kode);else if(g==='multi')root.openMultiPlayer(v.kode);else root.openPapan(v.kode,g);});}}
async function pollInvites(){if(!uid()||!me()?.username){let b=document.getElementById('v134InviteAlert');if(b)b.hidden=true;return;}if(document.hidden||!navigator.onLine)return;await root.XMS135?.loadBlocks();let n=me().username;if(inviteAccount!==uid()){inviteSeen.clear();inviteAccount=uid();}try{let rows=await api('GET','/undangan/'+encodeURIComponent(n)+'.json')||{},items=Object.entries(rows).filter(([k,v])=>now()-v.waktu<600000&&!root.XMS135?.blocked(v.dari));if(me()?.username!==n||inviteAccount!==uid()||document.hidden)return;let b=document.getElementById('v134InviteAlert');if(!b){b=document.createElement('button');b.id='v134InviteAlert';b.onclick=()=>action(invitations)();document.body.append(b);}b.textContent='🔔 '+items.length+' undangan';b.hidden=!items.length;for(let [k,v] of items){if(!inviteSeen.has(k))root.XMS137?.notify('invite',inviteAccount+'|'+k);inviteSeen.add(k);}}catch(e){}}
// One unfinished board in memory only. Never serialize private hands or put them into Firebase.
let paused=null,expiry=0;
function forgetBoard(){
 clearTimeout(expiry);paused=null;
 document.getElementById('v155ContinueAI')?.remove();
}
function suspend(owner,name){
 if(bot&&owner===uid()&&name===me()?.username){
  const {g,d,s}=bot;
  const ended=g==='ttt'?!!tttWin(s):g==='suit'?s.you>=2||s.bot>=2:s.winner!==undefined;
  forgetBoard();
  if(!ended){
   paused={owner,name,g,d,s,until:Date.now()+300000,
    history:Array.from(document.querySelectorAll('#aiHistory155 li'),li=>li.textContent).slice(0,80)};
   expiry=setTimeout(forgetBoard,300000);
  }
 }
 if(paused&&(paused.owner!==uid()||paused.name!==me()?.username))forgetBoard();
 close();
}
function canContinue(){
 return paused&&paused.until>Date.now()&&paused.owner===uid()&&paused.name===me()?.username&&root.XMSOnline?.allowed();
}
root.addEventListener('xms-ready',()=>{if(!canContinue())forgetBoard();});
function aiBoard(){
 if(!root.XMSOnline?.allowed())return root.XMS155?.notify('Periksa login dan koneksi.',true);
 open('AI Papan');body.innerHTML='<p>AI lokal untuk enam game papan aktif. Hasil latihan AI tidak masuk ranking.</p>'+select('v134BotGame',botGames)+
  '<label>Tingkat AI <select id="v156Difficulty"><option value="easy">Mudah</option><option value="normal">Normal</option><option value="hard">Sulit</option><option value="extreme" selected>Extreme</option></select></label>'+
  '<p class="v134small">Ular Tangga memakai dadu yang sama di semua tingkat.</p>'+btn('v134BotStart','Mulai')+'<div id="v134BotInfo" role="status"></div><div id="v134BotBoard"></div><details hidden id="aiHistory155"><summary>Riwayat langkah</summary><ol></ol></details>';
 if(canContinue()){
  const button=document.createElement('button');button.id='v155ContinueAI';
  button.textContent='Lanjutkan '+names[paused.g];
  button.onclick=()=>{
   if(!canContinue()){forgetBoard();return;}
   const saved=paused;forgetBoard();
   q('#v134BotGame').value=saved.g;q('#v156Difficulty').value=saved.d;
   startBot(saved.g,saved.d,saved);
  };
  q('#v134BotGame').before(button);
 }
 bind('v134BotStart',()=>startBot(q('#v134BotGame').value,q('#v156Difficulty').value));root.XMS142?.picker();
}
function recordStep155(b,actor,action){
 if(b!==bot)return;
 const host=q('#aiHistory155');
 if(!host)return;
 const ol=host.querySelector('ol'),item=document.createElement('li');
 const cell=i=>String.fromCharCode(97+i%16)+(8-Math.floor(i/16));
 const labels={roll:'Lempar dadu',piece:'Bidak',draw:'Ambil',pass:'Lewati',card:'Kartu',tile:'Domino',edge:'Sisi',rev:'Petak',shot:'Target',place:'Posisi'};
 const text=action.summary||(action.type==='chess'?cell(action.f)+' → '+cell(action.t):
  (labels[action.type]||'Langkah')+(Number.isInteger(action.i)?' '+(action.i+1):''));
 item.textContent=(actor?'Bot':'Kamu')+' · '+text;
 ol.prepend(item);host.hidden=false;
 if(ol.childElementCount>80)ol.lastElementChild.remove();
}
function startBot(g,d='extreme',saved){stopAiWorkerSession('board-replaced');forgetBoard();if(!root.XMSOnline?.allowed()||!root.XMSCatalog156?.permitsMode(g,'ai',d))return;const log=q('#aiHistory155');if(log){log.hidden=true;log.open=false;log.querySelector('ol').replaceChildren();}
if(saved?.history.length&&log){
 for(const t of saved.history){const li=document.createElement('li');li.textContent=t;log.querySelector('ol').append(li);}
 log.hidden=false;
}
q('#v134BotBoard').inert=false;root.XMS144?.reset(q('#v134BotBoard'));root.XMS142?.setGame(g,q('#v134BotBoard'));clearTimeout(botTimer);root.XMSBot135?.stop();let ur=['Kamu','Bot'];if(root.XMSBot135.extra.includes(g)){let b={g,d,s:saved?.s??root.XMSBot135.start(g,g==='ular'&&d==='extreme'?'hard':d)};bot=b;let el=q('#v134BotBoard');q('#v134BotInfo').textContent='AI · '+names[g];const paint=async()=>{
 const state=b.s,thinking=['gomo','c4'].includes(g)&&state.turn===1&&state.winner===undefined;
 root.XMSBot135.render(el,state,s=>{if(!root.XMSOnline?.allowed()||bot!==b)return;
  if(['gomo','c4'].includes(g)){
   const index=state.b.findIndex((v,i)=>v!==s.b[i]);
   if(index>=0)recordStep155(b,0,{type:'place',i:g==='c4'?index%7:index});
  }else if(s.log&&s.log!==state.log)recordStep155(b,1,{summary:s.log.slice(-120)});
  b.s=s;paint();});
 el.inert=thinking;
 q('#v134BotInfo').textContent=thinking?'AI berpikir…':'AI · '+names[g];
 if(!thinking)return;
 try{
  const a=await aiMove(g,b);
  if(root.XMSOnline?.allowed()&&bot===b&&b.s===state){b.s=root.XMSBot135.gridStep(state,a.i);recordStep155(b,1,a);paint();}
 }catch(e){if(bot===b)note(e.message);}
};paint();return;}bot={g,d,ur,id:Date.now()+Math.random(),s:saved?.s??(g==='ttt'?Array(9).fill(''):g==='suit'?{you:0,bot:0}:root.XMS132.init(g,ur))};paintBot();}
function botActions(k,s,strategic=false){let i=s.turn;switch(k){case'ludo':return s.die?root.XMS132.ludoMoves(s).map(i=>({type:'piece',i})):[{type:'roll'}];case'gaple':{let a=s.hands[i].flatMap((v,i)=>root.XMS132.gapOptions(s,v).map(end=>({type:'tile',i,end})));return a.length?a:[{type:s.stock.length?'draw':'pass'}];}case'warna':{let t=s.pile[s.pile.length-1],a=s.hands[i].flatMap((v,i)=>v.c===-1?[{type:'card',i,color:strategic?0:Math.floor(Math.random()*4)}]:v.c===s.color||v.v===t.v?[{type:'card',i}]:[]);return a.length?a:[{type:'draw'}];}case'kapal':return Array.from({length:49},(_,i)=>i).filter(i=>!s.shots[s.turn].includes(i)).map(i=>({type:'shot',i}));case'kotak':return s.edges.flatMap((v,i)=>v===-1?[{type:'edge',i}]:[]);case'reversi':return root.XMS132.revMoves(s.b,s.turn).map(i=>({type:'rev',i}));case'catur':return root.XMS132.chLegal(s.chess).map(m=>({type:'chess',f:m.f,t:m.t,p:m.p}));default:return [];}}
function workerDiagnostic(session,phase,requestId=null,extra={}){
 const detail={instanceId:session?.id||null,sessionId:session?.id||null,requestId,game:session?.game||null,
  phase,elapsedMs:session?Math.max(0,Math.round(performance.now()-session.startedAt)):0,...extra};
 try{root.dispatchEvent(new root.CustomEvent('xms-ai-worker',{detail}));}catch(e){}
 if(['error','worker-error','message-error','protocol-error','startup-error','startup-timeout','request-error','request-timeout','cancelled'].includes(phase))
  console.warn('XMS AI Worker',JSON.stringify(detail));
}
function closeAiWorkerSession(session,error,reason='cancelled'){
 if(!session||session.closed)return;
 session.closed=true;clearTimeout(session.startupTimer);clearTimeout(session.requestTimer);
 if(!session.readySettled){session.readySettled=true;session.rejectReady(error);}
 const pending=session.pending;session.pending=null;
 if(pending)pending.reject(error);
 if(aiWorkerSession===session)aiWorkerSession=null;
 try{session.worker?.terminate();}catch(e){}
 workerDiagnostic(session,'terminated',pending?.requestId??null,{reason});
}
function failAiWorkerSession(session,phase,message,event){
 if(!session||session.closed)return;
 const extra={message:String(message||'AI Worker gagal.').slice(0,200)};
 if(event){extra.workerMessage=String(event.message||'').slice(0,200);
  if(event.filename)extra.filename=String(event.filename).slice(-160);
  if(Number.isFinite(event.lineno))extra.line=event.lineno;}
 workerDiagnostic(session,phase,session.pending?.requestId??null,extra);
 closeAiWorkerSession(session,new Error(extra.message),phase);
}
function stopAiWorkerSession(reason='cancelled'){
 const session=aiWorkerSession;
 if(session)closeAiWorkerSession(session,new Error('AI Worker dibatalkan.'),reason);
}
function createAiWorkerSession(b){
 let resolveReady,rejectReady;
 const session={id:'ai-'+Date.now().toString(36)+'-'+(++aiWorkerSequence),game:b.g,board:b,
  startedAt:performance.now(),worker:null,ready:false,readySettled:false,closed:false,pending:null,
  startupTimer:null,requestTimer:null,
  readyPromise:new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;}),
  resolveReady,rejectReady};
 aiWorkerSession=session;
 workerDiagnostic(session,'create');
 try{
  session.worker=new Worker('xms-extreme155.js?v=15601');
  session.worker.onmessage=({data})=>{
   if(session.closed||aiWorkerSession!==session){workerDiagnostic(session,'stale-message',data?.requestId??null);return;}
   if(!data||typeof data!=='object'||data.sessionId!==session.id){
    workerDiagnostic(session,'stale-message',data?.requestId??null,{message:'Session ID tidak cocok.'});return;
   }
   if(data.type==='ready'){
    if(session.ready){workerDiagnostic(session,'duplicate-ready');return;}
    session.ready=true;clearTimeout(session.startupTimer);session.readySettled=true;
    workerDiagnostic(session,'ready');session.resolveReady();return;
   }
   const pending=session.pending;
   if(!pending||data.requestId!==pending.requestId){
    workerDiagnostic(session,'stale-message',data.requestId??null,{message:'Request ID tidak aktif.'});return;
   }
   if(data.type==='error'){
    failAiWorkerSession(session,'worker-error',data.error?.message||'Worker menolak permintaan.');return;
   }
   if(data.type!=='result'||!data.result?.action){
    failAiWorkerSession(session,'protocol-error','Respons Worker tidak valid.');return;
   }
   clearTimeout(session.requestTimer);session.pending=null;
   workerDiagnostic(session,'response',pending.requestId,{responseMs:Math.max(0,Math.round(performance.now()-pending.startedAt)),computeMs:data.result.ms??null});
   pending.resolve(data.result.action);
  };
  session.worker.onerror=event=>failAiWorkerSession(session,'worker-error',
   event.message||'Worker gagal menjalankan skrip.',event);
  session.worker.onmessageerror=event=>failAiWorkerSession(session,'message-error',
   'Pesan Worker tidak dapat dibaca.',event);
  session.startupTimer=setTimeout(()=>failAiWorkerSession(session,'startup-timeout',
   'AI Worker tidak siap dalam 6000 ms.'),6000);
  session.worker.postMessage({type:'init',sessionId:session.id});
 }catch(error){failAiWorkerSession(session,'startup-error',error.message||error);}
 return session;
}
async function readyAiWorkerSession(b){
 let session=aiWorkerSession;
 if(session&&(session.closed||session.board!==b)){
  closeAiWorkerSession(session,new Error('Sesi AI diganti.'),'board-replaced');session=null;
 }
 if(!session)session=createAiWorkerSession(b);
 if(!session.ready)await session.readyPromise;
 if(session.closed||aiWorkerSession!==session||session.board!==b||bot!==b)
  throw Error('Sesi AI sudah berubah.');
 return session;
}
function requestAiWorkerMove(session,b,g,state,budget){
 if(session.closed||!session.ready||aiWorkerSession!==session)return Promise.reject(Error('AI Worker belum siap.'));
 if(session.pending)return Promise.reject(Error('AI Worker sudah memiliki permintaan aktif.'));
 const requestId=++aiRequestSequence,startedAt=performance.now();
 return new Promise((resolve,reject)=>{
  session.pending={requestId,startedAt,resolve,reject};
  session.requestTimer=setTimeout(()=>failAiWorkerSession(session,'request-timeout',
   'AI Worker tidak membalas permintaan dalam '+(budget+1500)+' ms.'),budget+1500);
  workerDiagnostic(session,'request',requestId,{budget});
  try{session.worker.postMessage({type:'move',sessionId:session.id,requestId,g,state,budget,difficulty:b.d});}
  catch(error){failAiWorkerSession(session,'request-error',error.message||error);}
 });
}
async function aiMove(g,b,opts){
 if(!['ttt','kotak','reversi','catur','c4','gomo','ludo','gaple','warna','kapal'].includes(g))
  return root.XMSBot135.chooseExisting(g,b.s,opts,b.d);
 const state=b.s,view=root.XMSBot135.visibleState(g,state,opts);
 const ceiling=navigator.hardwareConcurrency>=6&&!root.XMS137?.battery()?450:200;
 const budget=Math.min(ceiling,({easy:20,normal:70,hard:160,extreme:450})[b.d]||200);
 const session=await readyAiWorkerSession(b);
 if(bot!==b||b.s!==state)throw Error('State papan berubah sebelum AI siap.');
 return requestAiWorkerMove(session,b,g,view,budget);
}

function paintBot(){if(!bot||!body)return;let b=bot,g=b.g,el=q('#v134BotBoard'),info=q('#v134BotInfo');if(!el)return;clearTimeout(botTimer);if(g==='ttt'){let w=tttWin(b.s);info.textContent=w?(w==='seri'?'Seri':w==='X'?'Kamu menang!':'Bot menang.'):'Giliran kamu (X)';el.innerHTML='<div class="v134board" style="grid-template-columns:repeat(3,1fr)">'+b.s.map((v,i)=>'<button data-i="'+i+'" '+(v||w?'disabled':'')+'>'+safe(v||'·')+'</button>').join('')+'</div>';el.querySelectorAll('[data-i]').forEach(x=>x.onclick=async()=>{
 if(!root.XMSOnline?.allowed()||bot!==b||el.inert||tttWin(b.s)||b.s[+x.dataset.i])return;
 const pos=+x.dataset.i;
 b.s[pos]='X';x.textContent='X';recordStep155(b,0,{type:'place',i:pos});
 paintBot();
});
 if(!w&&b.s.filter(Boolean).length%2===1){
  el.inert=true;info.textContent='AI berpikir…';
  aiMove(g,b).then(move=>{
   if(bot!==b||!root.XMSOnline?.allowed())return;
   if(!Number.isInteger(move.i)||b.s[move.i]!=='')throw Error('Langkah tidak sah.');
   b.s[move.i]='O';recordStep155(b,1,move);el.inert=false;paintBot();
  }).catch(e=>{if(bot===b)note(e.message);});
 }
 root.XMS142?.decorate(el,g,w==='X');return;}if(g==='suit'){let s=b.s,done=s.you>=2||s.bot>=2;info.textContent='Kamu '+s.you+' — '+s.bot+' Bot'+(done?(s.you>=2?' · Kamu menang!':' · Bot menang.'):'')+(s.log?' · '+s.log:'');el.innerHTML=['Batu','Gunting','Kertas'].map((x,i)=>'<button data-i="'+i+'" '+(done?'disabled':'')+'>'+x+'</button>').join('');el.querySelectorAll('[data-i]').forEach(x=>x.onclick=()=>{if(!root.XMSOnline?.allowed()||bot!==b||s.you>=2||s.bot>=2)return;Object.assign(s,suitRound(s,+x.dataset.i,b.d));recordStep155(b,0,{summary:x.textContent});recordStep155(b,1,{summary:s.log});paintBot();});root.XMS142?.decorate(el,g,done&&s.you>=2);return;}let s=b.s,done=s.winner!==undefined;info.textContent=done?(s.winner<0?'Seri':s.winner===0?'Kamu menang!':'Bot menang.'):(s.turn===0?'Giliran kamu':'Bot berpikir…');root.XMS132.render(el,g,s,b.ur,'Kamu','aiBoard-'+b.id,done);if(!done&&s.turn===1)botTimer=setTimeout(async()=>{if(!root.XMSOnline?.allowed()||bot!==b)return;try{let opts=botActions(g,b.s,true);if(!opts.length)throw Error('Bot tidak memiliki langkah.');let a=await aiMove(g,b,opts);if(!root.XMSOnline?.allowed()||bot!==b)return;b.s=root.XMS132.move(g,b.s,1,2,a);recordStep155(b,1,a);paintBot();}catch(e){if(bot===b)note(e.message);}},200);}
root.xmsGame132Action=async a=>{if(!root.XMSOnline?.allowed()||!bot||!root.XMS132)throw Error('Permainan belum dimulai.');bot.s=root.XMS132.move(bot.g,bot.s,0,2,a);recordStep155(bot,0,a);paintBot();};root.pesan=(id,s)=>note(s);
async function tournaments(){await identity();let t=open('Turnamen 4 pemain');body.innerHTML='<p>Turnamen eliminasi 4 pemain. Bagan otomatis saat penyelenggara membuka bagan dengan 4 peserta (atau backend aktif). Hasil diperiksa penyelenggara dari room selesai; seri harus diulang. Tidak ada biaya atau hadiah uang.</p><input id="v134TourName" maxlength="50" placeholder="Nama turnamen">'+select('v134TourGame',tourGames)+btn('v134TourCreate','Buat turnamen')+btn('v134TourReload','Muat ulang')+'<div id="v134Tours">Memuat…</div>';root.XMS154?.roomSelect(q('#v134TourGame'));bind('v134TourCreate',async()=>{let title=q('#v134TourName').value.trim(),game=q('#v134TourGame').value;if(!title)throw Error('Isi nama turnamen.');await api('POST',base+'tournaments.json',{title,game,owner:uid(),host:requireUser(),status:'open',created:{'.sv':'timestamp'}});await load();});bind('v134TourReload',()=>load());async function load(){let rows=await api('GET',base+'tournaments.json?orderBy=%22created%22&limitToLast=40')||{};if(t!==screen)return;let el=q('#v134Tours');el.innerHTML='';for(let [id,x] of Object.entries(rows).sort((a,b)=>b[1].created-a[1].created)){let item=document.createElement('div');item.className='v134item';item.innerHTML='<b>'+safe(x.title)+'</b><p>'+safe(names[x.game])+' · '+safe(x.status)+'</p><button>Buka bagan</button>';el.append(item);item.querySelector('button').onclick=action(()=>tournament(id));}if(!Object.keys(rows).length)el.textContent='Belum ada turnamen.';}await load();}
async function tournament(id){let token=open('Bagan turnamen');let p=base+'tournaments/'+id+'.json',signup=base+'signup/'+id;async function load(){let [t,rows]=await Promise.all([api('GET',p),api('GET',signup+'.json')]);if(token!==screen)return;if(!t)throw Error('Turnamen tidak ada.');let roster=Object.values(rows||{}).sort((a,b)=>a.time-b.time),owner=t.owner===uid();if(owner&&t.status==='open'&&new Set(roster.map(x=>x.name)).size>=4){let ok=await txn(p,old=>old?.status==='open'?seedTournament(old,rows,now()):undefined);if(token!==screen)return;if(ok)return load();}body.innerHTML='<h3>'+safe(t.title)+'</h3><p>'+safe(names[t.game])+' · '+safe(t.status)+'</p><p>Peserta: '+roster.map(x=>safe(x.name)).join(', ')+'</p>'+btn('v134TourRefresh','Muat ulang');bind('v134TourRefresh',load);if(t.status==='open'){body.innerHTML+=btn('v134TourJoin',rows?.[uid()]?'Sudah terdaftar':'Daftar (4 pertama masuk bagan)')+(owner?btn('v134TourStart','Mulai semifinal'):'');bind('v134TourRefresh',load);q('#v134TourJoin').disabled=!!rows?.[uid()];bind('v134TourJoin',async()=>{await api('PUT',signup+'/'+uid()+'.json',{name:requireUser(),time:{'.sv':'timestamp'}});await load();});if(owner)bind('v134TourStart',async()=>{await txn(p,old=>seedTournament(old,rows,now()));await load();});return;}for(let [k,m] of Object.entries(t.matches||{})){let item=document.createElement('div');item.className='v134item';item.innerHTML='<b>'+safe(k==='final'?'Final':k==='s1'?'Semifinal 1':'Semifinal 2')+'</b><p>'+safe(m.a)+' vs '+safe(m.b)+'</p>'+(m.winner?'<p>Menang: '+safe(m.winner)+' · '+safe(m.code)+'</p>':owner&&t.status==='playing'?'<input maxlength="8" placeholder="Kode room hasil"><button>Konfirmasi hasil</button>':'<p>Menunggu hasil pertandingan.</p>');body.append(item);if(item.querySelector('button'))item.querySelector('button').onclick=action(async()=>{let code=root.XMSRoom.normalize(item.querySelector('input').value);if(root.XMSRoom.game(code)!==t.game)throw Error('Kode room tidak sesuai game turnamen.');let r=await fetchRoom(roomRefFrom(t.game,code)),w=matchWinner(t,k,r);await txn(p,old=>{let w2=matchWinner(old,k,r);if(w2!==w)throw Error('Bagan berubah.');return advanceTournament(old,k,w,code);});await load();});}if(t.champion)body.innerHTML+='<h2>🏆 '+safe(t.champion)+'</h2>';bind('v134TourRefresh',load);}await load();}
let heartbeatBusy=false;async function heartbeat(){if(document.hidden||!navigator.onLine||heartbeatBusy||!uid())return;let ref=view();let roomBtn=document.getElementById('v134RoomTools');roomBtn.hidden=!ref||!ref.code;if(!ref||!ref.code||!root.XMSRoom.game(ref.code))return;heartbeatBusy=true;try{let d=await api('GET',base+'directory/'+ref.code+'.json');if(d&&d.hostUid===uid()){let r=await fetchRoom(ref);if(!r||r.hostKeluar||r.status==='ditutup'||d.session!==(r.createdAt||r.dibuat)){await api('DELETE',base+'directory/'+ref.code+'.json');return;}let m=roomMeta(ref.game,ref.code,r,now());if(m)await api('PUT',base+'directory/'+ref.code+'.json',m);}}catch(e){}finally{heartbeatBusy=false;}}
function mount(){let b=document.createElement('button');b.id='v134RoomTools';b.textContent='💬 Room+';b.hidden=true;b.onclick=action(roomTools);document.body.append(b);setInterval(()=>{if(document.hidden)return;let r=view();b.hidden=!r||!r.code;},2500);setInterval(heartbeat,45000);setInterval(pollInvites,45000);window.addEventListener('online',()=>{pollInvites();heartbeat();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){let f=root.frameWindow('frame-'+(root.xmsViewAktif||'landing'));try{f?.xmsSambungUlang?.();}catch(e){}pollInvites();heartbeat();}});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal)close();});}
root.XMS134={...pure,suspend,forgetBoard,identity,dashboard,resume,rooms,roomTools,aiBoard,profile,rankings,hist,favorites,tournaments,invitations,close,join,publish};root.xms134Open=()=>action(dashboard)();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})(typeof window!=='undefined'?window:globalThis);
