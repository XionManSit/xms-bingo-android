const fs=require('node:fs');
const {initializeTestEnvironment,assertFails:expectDenied,assertSucceeds:expectAllowed}=require('@firebase/rules-unit-testing');
let allowedChecks=0,deniedChecks=0;
async function assertFails(operation){const result=await expectDenied(operation);deniedChecks++;return result;}
async function assertSucceeds(operation){const result=await expectAllowed(operation);allowedChecks++;return result;}
const {ref,get,set,remove,update}=require('firebase/database');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-xms-v153',database:{host:'127.0.0.1',port:9000,rules:fs.readFileSync('database.rules.json','utf8')}});
try{
await env.withSecurityRulesDisabled(async c=>set(ref(c.database()),{config:{admin:{email:'admin@example.test'},users:{alice:{email:'alice@example.test',username:'alice',authUid:'alice',role:'player'}}}}));
const anon=env.unauthenticatedContext().database();
const player=env.authenticatedContext('alice',{email:'alice@example.test',email_verified:true}).database();
const admin=env.authenticatedContext('admin',{email:'admin@example.test',email_verified:true}).database();
const unverified=env.authenticatedContext('fake',{email:'admin@example.test',email_verified:false}).database();
await assertFails(get(ref(anon)));
await assertFails(set(ref(anon,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertFails(set(ref(player,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertFails(set(ref(unverified,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertSucceeds(set(ref(admin,'config/admin/pin'),'sha256:'+'a'.repeat(64)));
await assertFails(set(ref(admin,'config/admin/pin'),'1234'));
await assertFails(remove(ref(admin,'config/admin/pin')));
await assertFails(remove(ref(player,'config/admin/pin')));
await assertFails(get(ref(player,'config/admin/pin')));
await assertSucceeds(get(ref(admin,'config/admin/pin')));
await assertFails(get(ref(anon,'log/test')));
await assertFails(get(ref(player,'log/test')));
await assertFails(set(ref(player,'log/test'),{t:1,teks:'fake'}));
await assertSucceeds(set(ref(admin,'log/test'),{t:1,teks:'audit'}));
await assertFails(set(ref(admin,'log/test'),{t:2,teks:'rewrite'}));
await assertFails(remove(ref(admin,'log/test')));
await assertFails(set(ref(player,'xms138/wallet/other'),{crown:true}));
await assertFails(set(ref(player,'xms138/wallet/alice'),{crown:true}));
// Exercise moderation boundaries using synthetic accounts only.
await env.withSecurityRulesDisabled(async c=>{
 const db=c.database();
 await set(ref(db,'config/users/bob'),{username:'bob',authUid:'bob',email:'bob@example.test',role:'player'});
 await set(ref(db,'config/users/mod'),{username:'mod',authUid:'mod',email:'mod@example.test',role:'player'});
 await set(ref(db,'config/moderator/mod'),'mod');
});
const mod=env.authenticatedContext('mod',{email:'mod@example.test',email_verified:true}).database();
const block={sampai:Date.now()+86400000,alasan:'test only',oleh:'moderator'};
await assertFails(set(ref(player,'config/blokir/bob'),block));
await assertFails(set(ref(player,'config/moderator/alice'),'alice'));
await assertFails(set(ref(mod,'config/blokir/admin'),block));
await assertFails(set(ref(mod,'config/blokir/missing'),block));
await assertFails(set(ref(mod,'config/blokir/bob'),{...block,oleh:'admin'}));
await assertFails(set(ref(mod,'config/blokir/bob'),{...block,sampai:'tomorrow'}));
await assertSucceeds(set(ref(mod,'config/blokir/bob'),block));
await assertFails(remove(ref(mod,'config/blokir/bob')));
await assertSucceeds(set(ref(admin,'config/blokir/bob'),{...block,oleh:'admin'}));
await assertFails(set(ref(mod,'config/blokir/bob'),block));
await assertSucceeds(remove(ref(admin,'config/blokir/bob')));
// Active moderator can handle complaints and private messages; regular players cannot.
const complaint={teks:'QA complaint',dari:'alice',waktu:Date.now(),jenis:'saran'};
await assertSucceeds(set(ref(player,'saran/mod-qa'),complaint));
await assertFails(get(ref(player,'saran')));
await assertSucceeds(get(ref(mod,'saran')));
await assertSucceeds(set(ref(mod,'saran/mod-qa'),{...complaint,teks:'QA handled'}));
await assertSucceeds(set(ref(mod,'pesanPribadi/alice/mod-qa'),{teks:'QA reply'}));
await assertFails(set(ref(player,'pesanPribadi/alice/mod-qa'),{teks:'QA unauthorized'}));
await assertSucceeds(set(ref(admin,'config/users/mod/nonaktif'),true));
await assertFails(get(ref(mod,'saran')));
await assertFails(set(ref(mod,'saran/mod-qa'),complaint));
await assertFails(set(ref(mod,'pesanPribadi/alice/mod-qa'),{teks:'QA disabled mod'}));
await assertSucceeds(get(ref(admin,'saran')));
await assertSucceeds(set(ref(admin,'pesanPribadi/alice/mod-qa'),{teks:'QA admin reply'}));
await assertSucceeds(set(ref(admin,'config/moderator/alice'),'bob'));
await assertFails(get(ref(player,'saran')));
await assertFails(set(ref(player,'pesanPribadi/bob/mod-qa'),{teks:'QA mismatched UID'}));
await assertSucceeds(remove(ref(admin,'config/moderator/alice')));
console.log('PASS active UID-bound moderator checks for complaints and private messages');
await assertFails(set(ref(mod,'config/blokir/bob'),block));
// Verify identity, daily reward and wallet ownership independently.
await assertFails(set(ref(player,'xms134/identity/alice'),'bob'));
await assertSucceeds(set(ref(player,'xms134/identity/alice'),'alice'));
await assertFails(set(ref(player,'xms134/identity/bob'),'alice'));
// Global chat already sends a Firebase server timestamp. Reject client backdating
// to prevent repeatedly bypassing the existing five-second update cooldown.
const globalChat=ref(player,'xms138/chat/alice');
const message={name:'alice',text:'QA global chat',time:{'.sv':'timestamp'}};
await assertFails(set(globalChat,{...message,time:Date.now()-10000}));
await assertFails(set(globalChat,{...message,time:Date.now()+10000}));
await assertSucceeds(set(globalChat,message));
await assertFails(set(globalChat,{...message,text:'Too soon'}));
await assertFails(set(ref(player,'xms138/chat/bob'),{...message,name:'bob'}));
await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),'xms138/chat/alice'),{name:'alice',text:'Old message',time:Date.now()-10000}));
await assertSucceeds(set(globalChat,{...message,text:'After cooldown'}));
await assertSucceeds(remove(globalChat));
console.log('PASS global chat server timestamp, cooldown, account isolation and existing delete feature');
const day=Math.floor((Date.now()+25200000)/86400000);
await assertFails(set(ref(player,'xms134/daily/alice'),{day,count:100}));
await assertFails(set(ref(player,'xms134/daily/alice'),{day:day+1,count:1}));
await assertSucceeds(set(ref(player,'xms134/daily/alice'),{day,count:1}));
await assertFails(set(ref(player,'xms134/daily/alice'),{day,count:2}));
await assertFails(remove(ref(player,'xms134/daily/alice')));
await assertFails(set(ref(player,'xms138/wallet/alice'),{crown:true}));
// Moderator membership is visible only to the member and administrator.
await assertFails(get(ref(anon,'config/moderator/mod')));
await assertFails(get(ref(player,'config/moderator')));
await assertFails(get(ref(player,'config/moderator/mod')));
await assertSucceeds(get(ref(mod,'config/moderator/mod')));
await assertSucceeds(get(ref(admin,'config/moderator')));
// Email index payloads may not contain arbitrary private fields.
await assertFails(set(ref(player,'config/emailIndex/alice_at_example,test'),{username:'alice',uid:'alice',extra:'private'}));
await assertFails(set(ref(player,'config/emailIndex/alice_at_example,test'),{username:'bob',uid:'alice'}));
await assertSucceeds(set(ref(player,'config/emailIndex/alice_at_example,test'),{username:'alice',uid:'alice'}));
await assertFails(set(ref(mod,'config/emailIndex/alice_at_example,test'),{username:'mod',uid:'mod'}));
await assertSucceeds(set(ref(admin,'config/emailIndex/legacy_at_example,test'),{username:'legacy'}));
// Existing email index entries are private; verified legacy records remain accessible.
await assertFails(get(ref(anon,'config/emailIndex/alice_at_example,test')));
await assertFails(get(ref(mod,'config/emailIndex/alice_at_example,test')));
await assertSucceeds(get(ref(player,'config/emailIndex/alice_at_example,test')));
await assertSucceeds(get(ref(admin,'config/emailIndex/alice_at_example,test')));
await assertSucceeds(get(ref(player,'config/emailIndex/new_at_example,test')));
await env.withSecurityRulesDisabled(async c=>{
 const db=c.database();
 await set(ref(db,'config/users/legacy'),{username:'legacy',email:'legacy@example.test',role:'player'});
});
const legacy=env.authenticatedContext('legacy',{email:'legacy@example.test',email_verified:true}).database();
const legacyUnverified=env.authenticatedContext('legacy',{email:'legacy@example.test',email_verified:false}).database();
await assertSucceeds(get(ref(legacy,'config/emailIndex/legacy_at_example,test')));
await assertFails(get(ref(legacyUnverified,'config/emailIndex/legacy_at_example,test')));
await assertFails(get(ref(player,'config/emailIndex/legacy_at_example,test')));
// Bulk account listings are reserved for verified administrators.
await assertFails(get(ref(anon,'config/users')));
await assertFails(get(ref(player,'config/users')));
await assertFails(get(ref(mod,'config/users')));
await assertFails(get(ref(unverified,'config/users')));
await assertSucceeds(get(ref(admin,'config/users')));
await assertFails(get(ref(anon,'config/hosts')));
await assertFails(get(ref(player,'config/hosts')));
await assertSucceeds(get(ref(admin,'config/hosts')));
// Preserve direct account access during legacy login migration.
await assertSucceeds(get(ref(player,'config/users/alice')));
await assertSucceeds(get(ref(anon,'config/users/alice/username')));
// Bingo announcements must come from a participant, pending participant, host or admin.
const bob=env.authenticatedContext('bob',{email:'bob@example.test',email_verified:true}).database();
await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),'rooms/BG654321'),{hostUid:'bob',createdAt:Date.now(),status:'tunggu',pemain:{alice:{nama:'alice'}}}));
const announcement='rooms/BG654321/pengumuman';
const msg={teks:'Kartu baru',waktu:Date.now(),oleh:'alice'};
await assertFails(set(ref(anon,announcement),msg));
await assertFails(set(ref(mod,announcement),msg));
await assertFails(set(ref(mod,announcement),{...msg,oleh:'mod'}));
await assertFails(set(ref(player,announcement),{teks:msg.teks,waktu:msg.waktu}));
await assertSucceeds(set(ref(player,announcement),msg));
await assertFails(remove(ref(player,announcement)));
await assertSucceeds(set(ref(bob,announcement),{teks:'Host',waktu:Date.now()}));
await assertSucceeds(remove(ref(bob,announcement)));
await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),'rooms/BG654321/pending/mod'),{nama:'mod'}));
await assertSucceeds(set(ref(mod,announcement),{...msg,oleh:'mod'}));
// Real RTDB Emulator requests by two independent authenticated clients.
// Exercise lobby lifecycle and authorization, not full match simulation.
await assertSucceeds(set(ref(bob,'xms134/identity/bob'),'bob'));
const sourceRoot=process.env.GITHUB_WORKSPACE||require('node:path').resolve(__dirname,'..');
const Engine=require(require('node:path').join(sourceRoot,'xms-game132.js'));global.XMS132=Engine;
const BotActions=require(require('node:path').join(sourceRoot,'xms-134.js')), BotEngine=require(require('node:path').join(sourceRoot,'xms-bot135.js'));
const modernGame=g=>Object.prototype.hasOwnProperty.call(Engine.defs,g);
let engineOnlineMoves=0;
async function engineMatch(game,room,initial){
 const originalRandom=Math.random;let seed=153;
 Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 try{
  let before=initial,state=Engine.restore(game,initial.baru,2);
  for(let i=0;i<12000;i++){
   let actor=state.turn,action;
   if(game==='catur'){const moves=[[101,85],[20,52],[102,70],[3,71]];if(i>=moves.length)throw Error('Expected chess checkmate');action={type:'chess',f:moves[i][0],t:moves[i][1]};}
   else if(game==='gambar'){if(state.phase==='draw')action={type:'publish',strokes:[[[10,10],[20,20]]]};else{actor=1-state.turn;action={type:'guess',text:state.word};}}
   else{const opts=BotActions.botActions(game,state);if(!opts.length)throw Error('No legal move: '+game);action=BotEngine.chooseExisting(game,state,opts,'normal');}
   const next=Engine.move(game,state,actor,2,action);
   if(next.winner!==undefined)return {state,next,actor,before};
   const patch={...before,baru:next,giliran:initial.urutan[next.turn]};
   await assertSucceeds(set(ref(actor===0?player:bob,room),patch));engineOnlineMoves++;
   before=patch;state=next;
   if(i===0||i%25===24){
    const nextUser=initial.urutan[next.turn],fresh=env.authenticatedContext(nextUser,{email:nextUser+'@example.test',email_verified:true}).database();
    before=(await assertSucceeds(get(ref(fresh,room)))).val();
    if(before.baru.step!==next.step||before.giliran!==patch.giliran)throw Error('Fresh-client state mismatch: '+game);
    state=Engine.restore(game,before.baru,2);
   }
  }
  throw Error('Emulator match did not finish: '+game);
 }finally{Math.random=originalRandom;}
}
const boardPrefixes={ttt:'TT',ular:'UT',c4:'CF',suit:'SU',memory:'MM',tebak:'TA',kuis:'KC',kata:'TK',gomo:'GM',kilat:'BK',emo:'TE',ludo:'LD',gaple:'DG',warna:'KW',kapal:'PK',kotak:'SK',reversi:'RV',catur:'CT',gambar:'TG'};
for(const [game,prefix] of Object.entries(boardPrefixes)){
 const room='rooms-papan/'+prefix+'246810';
 const now=Date.now();
 const waiting={game,host:'alice',hostUid:'alice',status:'tunggu',dibuat:now,v135:true,pemain:{alice:{t:now}}};
 await assertFails(set(ref(player,room),{...waiting,pemain:{...waiting.pemain,bob:{t:now+1}}}));
 await assertSucceeds(set(ref(player,room),waiting));
 await assertFails(set(ref(player,room+'/pemain/bob'),{t:now+1}));
 const joined={...waiting,pemain:{...waiting.pemain,bob:{t:now+1}}};
 await assertSucceeds(set(ref(bob,room),joined));
 await assertFails(set(ref(bob,room+'/pemain/alice/t'),now+2));
 await assertFails(set(ref(player,room+'/pemain/bob/t'),now+3));
 const started={...joined,status:'main',giliran:'alice',urutan:['alice','bob'],putaran:1,...(game==='ttt'?{papan:'---------'}:game==='ular'?{dadu:0,posisi:{alice:1,bob:1}}:game==='c4'?{papan:'-'.repeat(42)}:game==='suit'?{giliran:null,ronde:1,skor:{alice:0,bob:0}}:game==='tebak'?{rahasia:73,rendah:0,tinggi:101}:modernGame(game)?{baru:Engine.init(game,['alice','bob'])}:{})};
 if(modernGame(game)){
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,step:2}}));
  await assertFails(set(ref(player,room),{...started,giliran:'bob'}));
 }
 if(game==='catur'){
  const altered={...started.baru,chess:{...started.baru.chess,b:started.baru.chess.b.replace('q','.')}};
  await assertFails(set(ref(player,room),{...started,baru:altered}));
 }
 if(game==='reversi')await assertFails(set(ref(player,room),{...started,baru:{...started.baru,b:'0'+started.baru.b.slice(1)}}));
 if(game==='kotak'){
  const edges=started.baru.edges.slice();edges[0]=0;
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,edges}}));
 }
 if(game==='kapal'){
  const duplicate=started.baru.fleet.map(a=>a.slice());duplicate[0][1]=duplicate[0][0];
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,fleet:duplicate}}));
  const outside=started.baru.fleet.map(a=>a.slice());outside[1][0]=49;
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,fleet:outside}}));
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,shots:[[1],[]]}}));
 }
 await assertFails(set(ref(bob,room),started));
 await assertFails(set(ref(player,room),{...started,urutan:['alice','alice']}));
 await assertFails(set(ref(player,room),{...started,urutan:['alice','outsider']}));
 await assertSucceeds(set(ref(player,room),started));
 if(game==='kapal'){
  const fleet=started.baru.fleet.map(a=>a.slice());
  fleet[0][0]=Array.from({length:49},(_,i)=>i).find(i=>!fleet[0].includes(i));
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,fleet}}));
  await assertFails(set(ref(bob,room),{...started,baru:{...started.baru,fleet}}));
  const shot=Engine.move('kapal',started.baru,0,2,{type:'shot',i:0});
  await assertFails(set(ref(player,room),{...started,giliran:'bob',baru:{...shot,fleet}}));
  await assertFails(remove(ref(player,room+'/baru/fleet/0/0')));
  await assertFails(remove(ref(player,room+'/baru/fleet')));
  await assertFails(set(ref(player,room+'/baru/fleet/0/10'),1));
  const malformed=started.baru.fleet.map(a=>a.slice());
  [malformed[0][0],malformed[0][1]]=[malformed[0][1],malformed[0][0]];
  // Swapping two cells of a straight ship preserves uniqueness but breaks its geometry.
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,fleet:malformed}}));
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,shots:[[0],[]]}}));
  await assertFails(set(ref(player,room),{...started,giliran:'bob',baru:{...shot,shots:[[0,1],[]]}}));
  await assertFails(set(ref(player,room),{...started,giliran:'bob',baru:{...shot,shots:[[],[0]]}}));
  await assertFails(set(ref(player,room),{...started,giliran:'bob',baru:{...shot,shots:[[49],[]]}}));
  await assertFails(set(ref(player,room),{...started,giliran:'alice',baru:{...shot,turn:0}}));
  await assertFails(set(ref(player,room),{...started,status:'selesai',pemenang:'alice',giliran:'alice',baru:{...shot,turn:0,winner:0}}));
  await assertFails(set(ref(player,room),{...started,giliran:'bob',baru:{...shot,shots:[]}}));
  const live1={...started,giliran:'bob',baru:shot};
  await assertSucceeds(set(ref(player,room),live1));
  const shot2=Engine.move('kapal',shot,1,2,{type:'shot',i:1});
  const live2={...live1,giliran:'alice',baru:shot2};
  await assertSucceeds(set(ref(bob,room),live2));
  const shot3=Engine.move('kapal',shot2,0,2,{type:'shot',i:2});
  const live3={...live2,giliran:'bob',baru:shot3};
  await assertFails(set(ref(player,room),{...live3,baru:{...shot3,shots:[[0,0],[1]]}}));
  await assertFails(set(ref(player,room),{...live3,baru:{...shot3,shots:[[3,2],[1]]}}));
  await assertFails(set(ref(player,room),{...live3,baru:{...shot3,shots:[[0,2],[3]]}}));
  await assertFails(remove(ref(player,room+'/baru/shots/0')));
  await assertSucceeds(set(ref(player,room),live3));
  // Restore the synthetic opening fixture for the independent full-match suite below.
  // All three alternating moves above were authorized by the real emulator rules.
  await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),room),started));
  console.log('PASS Battleship shot history: one new unique cell, own turn, no rewrite or deletion');
  console.log('PASS Battleship fleet bounds, unique cells, round freeze and deletion protection');
 }
 if(game==='kotak'){
  const edges=started.baru.edges.slice();edges[0]=0;
  await assertFails(set(ref(player,room),{...started,baru:{...started.baru,edges}}));
  const move=Engine.move('kotak',started.baru,0,2,{type:'edge',i:0});
  const candidate={...started,baru:move,giliran:'bob'};
  const twoEdges=move.edges.slice();twoEdges[1]=0;
  const falseOwner=move.edges.slice();falseOwner[0]=1;
  const falseBoxes=move.boxes.slice();falseBoxes[0]=0;
  await assertFails(set(ref(player,room),{...candidate,baru:{...move,edges:twoEdges}}));
  await assertFails(set(ref(player,room),{...candidate,baru:{...move,edges:falseOwner}}));
  await assertFails(set(ref(player,room),{...candidate,baru:{...move,boxes:falseBoxes}}));
  await assertFails(set(ref(player,room),{...candidate,baru:{...move,edges:started.baru.edges}}));
  await assertFails(remove(ref(player,room+'/baru/edges/0')));
  await assertFails(remove(ref(player,room+'/baru/boxes')));
  await assertFails(set(ref(player,room),{...candidate,giliran:'alice',baru:{...move,turn:0}}));
  await assertFails(set(ref(player,room),{...candidate,status:'selesai',pemenang:'alice',baru:{...move,winner:0}}));
  console.log('PASS Dots and Boxes opening, edge ownership, box claim and deletion tamper denial');
 }
 if(game==='catur'){
  const altered={...started.baru,chess:{...started.baru.chess,b:started.baru.chess.b.replace('q','.')}};
  for(const db of [player,bob])await assertFails(set(ref(db,room),{...started,baru:altered}));
  await assertFails(set(ref(player,room+'/baru/chess/castle'),0));
  await assertFails(set(ref(player,room+'/baru/chess/half'),-1));
  await assertFails(remove(ref(player,room+'/baru/chess/b')));
  console.log('PASS chess opening and same-step scalar board integrity');
 }
 if(game==='reversi'){
  const altered={...started,baru:{...started.baru,b:'0'+started.baru.b.slice(1)}};
  for(const db of [player,bob])await assertFails(set(ref(db,room),altered));
  await assertFails(set(ref(player,room+'/baru/b'),'x'.repeat(64)));
  await assertFails(remove(ref(player,room+'/baru/b')));
  console.log('PASS Reversi opening and same-step board integrity');
 }
 await assertFails(set(ref(player,room+'/pemenang'),'alice'));
 const other=env.authenticatedContext('bob',{email:'bob@example.test',email_verified:true}).database();
 const snapshot=await assertSucceeds(get(ref(other,room)));
 if(snapshot.val()?.status!=='main'||!snapshot.val()?.pemain?.bob)throw Error('Lobby state mismatch for '+game);
 await assertFails(remove(ref(mod,room)));
 console.log('PASS board room create, join, host start, fresh client read, outsider deletion denial: '+game);
}
await assertFails(set(ref(player,'rooms-papan/CT135790'),{game:'ttt',host:'alice',hostUid:'alice',status:'tunggu',dibuat:Date.now(),pemain:{alice:{t:Date.now()}}}));
// Bingo 75 lobby: host approval, owner-only requests, reconnect snapshot and closed-room denial.
const bg='rooms/BG246810',ts=Date.now();
await assertSucceeds(set(ref(player,bg),{kode:'BG246810',hostUid:'alice',createdAt:ts,status:'menunggu',hostKeluar:false,v135:true,putaran:1}));
const entry={nama:'bob',kartu:Array.from({length:25},(_,i)=>i+1),bingo:false,waktu:ts,deviceId:'test-bob'};
await assertFails(set(ref(anon,bg+'/pending/bob'),entry));
await assertFails(set(ref(mod,bg+'/pending/bob'),entry));
await assertSucceeds(set(ref(bob,bg+'/pending/bob'),entry));
await assertFails(set(ref(bob,bg+'/pemain/bob'),entry));
await assertSucceeds(set(ref(player,bg+'/pemain/bob'),entry));
await assertSucceeds(remove(ref(player,bg+'/pending/bob')));
const bgFresh=env.authenticatedContext('bob',{email:'bob@example.test',email_verified:true}).database();
const bgSnap=await assertSucceeds(get(ref(bgFresh,bg)));
if(bgSnap.val()?.pemain?.bob?.nama!=='bob')throw Error('Bingo approved player missing');
await assertFails(remove(ref(mod,bg)));
await assertSucceeds(set(ref(player,bg+'/status'),'ditutup'));
await assertSucceeds(set(ref(player,bg+'/hostKeluar'),true));
await assertFails(set(ref(mod,bg+'/pending/mod'),{...entry,nama:'mod'}));
console.log('PASS Bingo 75 lobby, approval, fresh-client read and closed-room denial');
// Multi lobby: independent users, matching code, readiness, and fresh-client read.
const mp='rooms-multi/MP246810';
const multiWaiting={kode:'MP246810',penarik:'alice',hostUid:'alice',createdAt:ts,status:'tunggu',putaran:1,v135:true,pemain:{alice:{nama:'alice',kartu:entry.kartu,ready:false,deviceId:'test-alice',lastSeen:ts}}};
await assertFails(set(ref(bob,mp),multiWaiting));
await assertFails(set(ref(player,mp),{...multiWaiting,riwayat:[1],angkaTerakhir:1}));
await assertSucceeds(set(ref(player,mp),multiWaiting));
await assertFails(set(ref(player,mp+'/riwayat'),[1]));
await assertFails(set(ref(player,mp+'/angkaTerakhir'),1));
await assertFails(set(ref(player,mp+'/giliran'),'alice'));
const multiJoined={...multiWaiting,pemain:{...multiWaiting.pemain,bob:{...entry,ready:false,lastSeen:ts}}};
await assertSucceeds(set(ref(bob,mp),multiJoined));
await assertFails(set(ref(mod,mp),{...multiJoined,status:'main'}));
await assertFails(set(ref(bob,mp+'/pemain/alice/ready'),true));
await assertFails(set(ref(player,mp+'/pemain/bob/ready'),true));
await assertFails(set(ref(player,mp+'/pemain/alice/ready'),'true'));
await assertSucceeds(set(ref(player,mp+'/pemain/alice/ready'),true));
await assertSucceeds(set(ref(bob,mp+'/pemain/bob/ready'),true));
const ready=(await get(ref(player,mp))).val();
await assertFails(remove(ref(bob,mp+'/pemain/alice/ready')));
await assertFails(set(ref(bob,mp+'/pemain/alice/ready'),false));
await assertFails(set(ref(bob,mp),{...ready,status:'main',giliran:'alice',giliranMulai:Date.now(),riwayat:[1],angkaTerakhir:1}));
await assertFails(set(ref(bob,mp),{...ready,status:'main',giliran:'alice',giliranMulai:Date.now()-60000}));
await assertFails(set(ref(bob,mp),{...ready,status:'main',giliran:'outsider',giliranMulai:Date.now()}));
await assertSucceeds(set(ref(bob,mp),{...ready,status:'main',giliran:'alice',giliranMulai:Date.now()}));
await assertFails(set(ref(player,mp+'/pemain/alice/ready'),false));
await assertFails(set(ref(bob,mp+'/pemain/alice/ready'),false));
const mpFresh=env.authenticatedContext('bob',{email:'bob@example.test',email_verified:true}).database();
const mpSnap=await assertSucceeds(get(ref(mpFresh,mp)));
if(mpSnap.val()?.status!=='main'||mpSnap.val()?.giliran!=='alice')throw Error('Multi lobby state mismatch');
await assertFails(remove(ref(mod,mp)));
await assertFails(set(ref(bob,mp+'/hostUid'),'bob'));
console.log('PASS Multi lobby, readiness, start, fresh-client read and host identity protection');
// Board match lifecycle: immutable round and completed winner, legitimate host restart.
for(const [game,prefix] of Object.entries(boardPrefixes)){
 const room='rooms-papan/'+prefix+'246810';
 const active=(await get(ref(player,room))).val();
 await assertFails(remove(ref(bob,room+'/pemain/alice')));
 await assertFails(remove(ref(player,room+'/pemain/bob')));
 await assertFails(set(ref(bob,room+'/urutan'),['bob','alice']));
 await assertFails(set(ref(bob,room+'/putaran'),2));
 await assertFails(set(ref(player,room+'/putaran'),2));
 await assertFails(set(ref(bob,room+'/status'),'tunggu'));
 if(game==='ttt'){
  await assertFails(set(ref(player,room),{...active,status:'selesai',pemenang:'seri'}));
  await assertFails(set(ref(bob,room),{...active,papan:'O--------',giliran:'alice'}));
  await assertFails(set(ref(player,room),{...active,papan:'XX-------',giliran:'bob'}));
  await assertFails(set(ref(player,room),{...active,papan:'O--------',giliran:'bob'}));
  await assertFails(set(ref(player,room),{...active,papan:'X--------',giliran:'bob',status:'selesai',pemenang:'alice'}));
  let live=active;
  const moves=[0,1,2,4,3,5,7,6,8];
  for(let i=0;i<moves.length;i++){
   const mark=i%2?'O':'X',cell=moves[i],last=i===moves.length-1;
   const next={...live,papan:live.papan.slice(0,cell)+mark+live.papan.slice(cell+1),...(last?{status:'selesai',pemenang:'seri'}:{giliran:i%2?'alice':'bob'})};
   await assertSucceeds(set(ref(i%2?bob:player,room),next));live=next;
  }
  console.log('PASS Tic Tac Toe genuine nine-move draw and illegal move rejection');
 }else if(game==='ular'){
  const jumps={"4":14,"9":31,"17":7,"20":38,"28":84,"40":59,"51":67,"54":34,"62":19,"63":81,"64":60,"71":91,"87":24,"93":73,"95":75,"99":78};
  const shift=(p,d)=>p+d>100?p:jumps[p+d]||p+d;
  const rolls=[3,3,2,3,6,6,6,6,6,3];
  const first={...active,dadu:3,posisi:{alice:14,bob:1},giliran:'bob'};
  await assertFails(set(ref(player,room),{...active,status:'selesai',pemenang:'alice'}));
  await assertFails(set(ref(bob,room),first));
  await assertFails(set(ref(player,room),{...first,dadu:7}));
  await assertFails(set(ref(player,room),{...first,dadu:3.5}));
  await assertFails(set(ref(player,room),{...first,posisi:{alice:4,bob:1}}));
  await assertFails(set(ref(player,room),{...first,posisi:{alice:14,bob:2}}));
  await assertFails(set(ref(player,room),{...first,posisi:{alice:100,bob:1},status:'selesai',pemenang:'alice',giliran:'alice'}));
  let live=active;
  for(const d of rolls){
   const p=shift(live.posisi.alice,d);
   const move={...live,dadu:d,posisi:{...live.posisi,alice:p},giliran:p===100?'alice':'bob'};
   if(p===100){move.status='selesai';move.pemenang='alice';await assertFails(set(ref(player,room),{...move,pemenang:'bob'}));}
   await assertSucceeds(set(ref(player,room),move));live=move;
   if(p===100)break;
   const bobMove={...live,dadu:1,posisi:{...live.posisi,bob:shift(live.posisi.bob,1)},giliran:'alice'};
   await assertSucceeds(set(ref(bob,room),bobMove));live=bobMove;
  }
  if(live.posisi.alice!==100||live.status!=='selesai')throw Error('Expected genuine Ular Tangga win');
  console.log('PASS complete Firebase Ular Tangga match, snake, ladder, exact finish, overshoot and forged dice/position denial');
 }else if(game==='c4'){
  const drop=(roomState,col,mark)=>{let p=roomState.papan,i=35+col;while(i>=0&&p[i]!=='-')i-=7;if(i<0)throw Error('Full column');return p.slice(0,i)+mark+p.slice(i+1);};
  const first={...active,papan:drop(active,0,'R'),giliran:'bob'};
  await assertFails(set(ref(player,room),{...active,status:'selesai',pemenang:'alice'}));
  await assertFails(set(ref(bob,room),first));
  await assertFails(set(ref(player,room),{...first,papan:'R'+'-'.repeat(41)}));
  await assertFails(set(ref(player,room),{...first,papan:drop(active,0,'Y')}));
  await assertFails(set(ref(player,room),{...first,papan:drop(first,1,'R')}));
  await assertFails(set(ref(player,room),{...first,status:'selesai',pemenang:'alice'}));
  await assertSucceeds(set(ref(player,room),first));
  let cur=first;
  for(let i=1;i<7;i++){
   const who=i%2?'bob':'alice',mark=i%2?'Y':'R',actor=i%2?bob:player;
   const next={...cur,papan:drop(cur,i%2?1:0,mark),giliran:i%2?'alice':'bob'};
   if(i===1)await assertFails(set(ref(actor,room),{...next,papan:next.papan.slice(0,35)+'Y'+next.papan.slice(36)}));
   if(i===6){await assertFails(set(ref(actor,room),next));next.status='selesai';next.pemenang=who;next.giliran=who;}
   await assertSucceeds(set(ref(actor,room),next));cur=next;
  }
  console.log('PASS complete Firebase Connect Four match, gravity, single drop, immutable pieces and vertical victory');
  const extraCases={"horizontal":{"moves":[4,1,0,0,3,0,0,0,4,3,4,4,4,4,3,3,1,6,0,1,5,3,2],"winner":"alice"},"diagonal-down-left":{"moves":[3,6,3,6,6,6,5,4,6,0,1,5,4,1,5,6,5,3,4],"winner":"alice"},"diagonal-down-right":{"moves":[3,5,0,3,0,0,4,5,6,4,4,1,3,1,1,3,0,1,5,5,3,2,2],"winner":"alice"},"draw":{"moves":[4,1,6,0,0,5,5,6,1,1,6,0,1,1,3,1,2,3,6,6,4,0,4,0,3,5,2,2,5,4,5,6,5,3,0,4,3,3,2,2,4,2],"winner":"seri"}};
  for(const [caseName,{moves,winner}] of Object.entries(extraCases)){
   const extraRoom='rooms-papan/CF'+String(246811+Object.keys(extraCases).indexOf(caseName)),now=Date.now();
   const waiting={game:'c4',host:'alice',hostUid:'alice',status:'tunggu',dibuat:now,v135:true,pemain:{alice:{t:now}}};
   await assertSucceeds(set(ref(player,extraRoom),waiting));
   const joined={...waiting,pemain:{...waiting.pemain,bob:{t:now+1}}};
   await assertSucceeds(set(ref(bob,extraRoom),joined));
   let live={...joined,status:'main',giliran:'alice',urutan:['alice','bob'],putaran:1,papan:'-'.repeat(42)};
   await assertSucceeds(set(ref(player,extraRoom),live));
   for(let i=0;i<moves.length;i++){
    const mark=i%2?'Y':'R',actor=i%2?bob:player,who=i%2?'bob':'alice';
    const next={...live,papan:drop(live,moves[i],mark),giliran:i%2?'alice':'bob'};
    if(i===moves.length-1){
     await assertFails(set(ref(actor,extraRoom),next));
     next.status='selesai';next.pemenang=winner;next.giliran=who;
     await assertFails(set(ref(actor,extraRoom),{...next,pemenang:winner==='seri'?who:'seri'}));
    }
    await assertSucceeds(set(ref(actor,extraRoom),next));live=next;
   }
   console.log('PASS complete Firebase Connect Four '+caseName+' ('+moves.length+' moves, winner '+winner+')');
   await assertSucceeds(remove(ref(player,extraRoom)));
  }
 }else if(game==='tebak'){
  await assertFails(set(ref(player,room+'/rahasia'),50));
  await assertFails(set(ref(player,room),{...active,status:'selesai',pemenang:'alice'}));
  const first={...active,tebakTerakhir:50,rendah:50,giliran:'bob'};
  await assertFails(set(ref(bob,room),first));
  await assertFails(set(ref(player,room),{...first,rendah:60}));
  await assertFails(set(ref(player,room),{...first,tebakTerakhir:50.5}));
  await assertFails(set(ref(player,room),{...first,giliran:'alice'}));
  await assertSucceeds(set(ref(player,room),first));
  const second={...first,tebakTerakhir:80,tinggi:80,giliran:'alice'};
  await assertFails(set(ref(bob,room),{...second,tebakTerakhir:101}));
  await assertSucceeds(set(ref(bob,room),second));
  const last={...second,tebakTerakhir:73,status:'selesai',pemenang:'alice'};
  await assertFails(set(ref(player,room),{...last,tebakTerakhir:72}));
  await assertFails(set(ref(bob,room),last));
  await assertSucceeds(set(ref(player,room),last));
  console.log('PASS complete Firebase Tebak Angka match, bounds, immutable target and authorized exact winning guess');
 }else if(game==='suit'){
  await assertFails(set(ref(player,room+'/skor/alice'),2));
  await assertFails(set(ref(player,room+'/pilih/bob'),'g'));
  await assertFails(set(ref(player,room+'/pilih/alice'),'x'));
  await assertFails(set(ref(player,room),{...active,status:'selesai',pemenang:'alice',skor:{alice:2,bob:0}}));
  await assertSucceeds(set(ref(player,room+'/pilih/alice'),'b'));
  await assertFails(set(ref(player,room+'/pilih/alice'),'k'));
  await assertFails(remove(ref(bob,room+'/pilih/alice')));
  await assertSucceeds(set(ref(bob,room+'/pilih/bob'),'b'));
  let cur=(await get(ref(player,room))).val();
  let tie={...cur,ronde:2};delete tie.pilih;
  await assertFails(set(ref(bob,room),tie));
  await assertFails(set(ref(player,room),{...tie,skor:{alice:1,bob:0}}));
  await assertSucceeds(set(ref(player,room),tie));
  for(let round=2;round<=3;round++){
   await assertSucceeds(set(ref(player,room+'/pilih/alice'),'b'));
   await assertSucceeds(set(ref(bob,room+'/pilih/bob'),'g'));
   cur=(await get(ref(player,room))).val();
   let result={...cur,ronde:round+1,skor:{alice:round-1,bob:0}};delete result.pilih;
   if(round===3){result.status='selesai';result.pemenang='alice';}
   await assertFails(set(ref(player,room),{...result,skor:{alice:0,bob:round-1}}));
   await assertSucceeds(set(ref(player,room),result));
  }
  console.log('PASS complete Firebase Suit match, tied round, two genuine wins and forged scoring denial');
 }else if(modernGame(game)){
  await assertFails(set(ref(player,room),{...active,status:'selesai',pemenang:'seri'}));
  await assertFails(set(ref(bob,room),{...active,giliran:'bob',baru:{...active.baru,turn:1}}));
  const {state,next,actor,before}=await engineMatch(game,room,active);
  const finished={...before,baru:next,giliran:active.urutan[next.turn],status:'selesai',pemenang:next.winner<0?'seri':active.urutan[next.winner]};
  const actorDb=actor===0?player:bob;
  const falseWinner=finished.pemenang==='alice'?'bob':'alice';
  await assertFails(set(ref(actorDb,room),{...finished,pemenang:falseWinner}));
  await assertFails(set(ref(actorDb,room),{...finished,baru:{...next,step:state.step+2}}));
  if(game!=='gambar')await assertFails(set(ref(actor===0?bob:player,room),finished));
  if(game==='kotak'){
   const otherWinner=next.winner===0?1:0;
   await assertFails(set(ref(actorDb,room),{...finished,pemenang:active.urutan[otherWinner],baru:{...next,winner:otherWinner}}));
   await assertFails(set(ref(actorDb,room),{...before,baru:{...next,winner:null},giliran:active.urutan[next.turn]}));
   console.log('PASS Dots and Boxes score-derived winner and mandatory match completion');
  }
  if(game==='kapal'){
   // A genuine last shot must be terminal and award the shooter, never the opponent.
   const other=1-actor;
   await assertFails(set(ref(actorDb,room),{...finished,giliran:active.urutan[other],pemenang:active.urutan[other],baru:{...next,turn:other,winner:other}}));
   await assertFails(set(ref(actorDb,room),{...before,giliran:active.urutan[other],baru:{...next,turn:other,winner:null}}));
   console.log('PASS Battleship victory requires all enemy fleet cells and legal turn progression');
  }
  await assertSucceeds(set(ref(actorDb,room),finished));
  console.log('PASS complete Firebase engine match and result mapping: '+game+' ('+next.step+' transitions; fresh-client reads verified)');
 }else{
  const finished={...active,status:'selesai',pemenang:'seri'};
  await assertSucceeds(set(ref(player,room),finished));
 }
 const actualWinner=(await get(ref(player,room+'/pemenang'))).val();
 for(const invalid of ['alice','bob','seri'].filter(w=>w!==actualWinner))
  await assertFails(set(ref(bob,room+'/pemenang'),invalid));
 await assertFails(remove(ref(bob,room+'/pemenang')));
 await assertFails(set(ref(bob,room),{...active,putaran:2}));
 await assertFails(set(ref(player,room),active));
 await assertSucceeds(set(ref(player,room),{...active,putaran:2}));
 if(game==='ttt'){
  let live=(await get(ref(player,room))).val();
  for(const [i,cell] of [0,3,1,4,2].entries()){
   const mark=i%2?'O':'X';
   const next={...live,papan:live.papan.slice(0,cell)+mark+live.papan.slice(cell+1),...(i===4?{status:'selesai',pemenang:'alice',garis:[0,1,2]}:{giliran:i%2?'alice':'bob'})};
   if(i===2)await assertFails(set(ref(player,room),{...next,status:'selesai',pemenang:'alice'}));
   await assertSucceeds(set(ref(i%2?bob:player,room),next));live=next;
  }
  console.log('PASS Tic Tac Toe five-move genuine victory');
 }
 console.log('PASS board round and finalized winner integrity: '+game);
}
// Use separate rooms so the original completed-match receipt fixtures remain intact.
for(const game of ['ttt','c4','suit','tebak','ular']){
 const room='rooms-papan/'+boardPrefixes[game]+'246811',now=Date.now();
 const waiting={game,host:'alice',hostUid:'alice',status:'tunggu',dibuat:now,v135:true,pemain:{alice:{t:now}}};
 await assertSucceeds(set(ref(player,room),waiting));
 const joined={...waiting,pemain:{...waiting.pemain,bob:{t:now+1}}};
 await assertSucceeds(set(ref(bob,room),joined));
 const started={...joined,status:'main',giliran:'alice',urutan:['alice','bob'],putaran:1,...(game==='ttt'?{papan:'---------'}:game==='c4'?{papan:'-'.repeat(42)}:game==='suit'?{giliran:null,ronde:1,skor:{alice:0,bob:0}}:game==='tebak'?{rahasia:73,rendah:0,tinggi:101}:{dadu:0,posisi:{alice:1,bob:1}})};
 await assertSucceeds(set(ref(player,room),started));
 const exit={...started,status:'selesai',pemenang:'alice',pemain:{alice:joined.pemain.alice}};
 await assertFails(remove(ref(bob,room+'/pemain/bob')));
 await assertFails(set(ref(player,room),exit));
 await assertFails(set(ref(bob,room),{...exit,pemenang:'bob'}));
 await assertFails(set(ref(bob,room),{...exit,pemain:joined.pemain}));
 const altered=game==='ttt'?{papan:'X--------'}:game==='c4'?{papan:'-'.repeat(35)+'R'+'-'.repeat(6)}:game==='suit'?{skor:{alice:2,bob:0}}:game==='tebak'?{rahasia:1}:{posisi:{alice:100,bob:1}};
 await assertFails(set(ref(bob,room),{...exit,...altered}));
 await assertSucceeds(set(ref(bob,room),exit));
 const finished=(await get(ref(player,room))).val();
 if(finished.status!=='selesai'||finished.pemenang!=='alice'||finished.pemain.bob)throw Error('Self-forfeit state mismatch '+game);
 console.log('PASS safe atomic self-forfeit, unchanged game state and forged departure denial: '+game);
}
await assertSucceeds(remove(ref(bob,'rooms-papan/TT246810/pemain/bob')));
const chessRoom='rooms-papan/CT246810';
const chessActive=(await get(ref(bob,chessRoom))).val();
const chessExit={...chessActive,status:'selesai',pemenang:'alice',pemain:{alice:chessActive.pemain.alice}};
delete chessExit.giliran;
await assertSucceeds(set(ref(bob,chessRoom),chessExit));
await assertFails(set(ref(player,'rooms-papan/TT987654'),{game:'ttt',host:'alice',hostUid:'alice',status:'selesai',pemenang:'alice',dibuat:Date.now(),pemain:{alice:{t:Date.now()}}}));
// Full profile records are private; public display fields stay available.
await env.withSecurityRulesDisabled(async c=>{
 const db=c.database();
 await set(ref(db,'config/users/alice/nama'),'Alice');
 await set(ref(db,'config/users/alice/avatar'),'avatar-test');
 await set(ref(db,'config/hosts/legacyhost'),{username:'legacyhost',email:'legacyhost@example.test',role:'host',nama:'Host'});
});
const legacyHost=env.authenticatedContext('legacyhost',{email:'legacyhost@example.test',email_verified:true}).database();
await assertFails(get(ref(bob,'config/users/alice')));
await assertFails(get(ref(bob,'config/users/alice/authUid')));
await assertFails(get(ref(anon,'config/users/alice/avatar')));
await assertSucceeds(get(ref(bob,'config/users/alice/nama')));
await assertSucceeds(get(ref(bob,'config/users/alice/avatar')));
await assertSucceeds(get(ref(player,'config/users/alice')));
await assertSucceeds(get(ref(admin,'config/users/alice')));
await assertSucceeds(get(ref(player,'config/hosts/alice')));
await assertSucceeds(get(ref(legacyHost,'config/hosts/legacyhost')));
await assertFails(get(ref(bob,'config/hosts/legacyhost')));
await assertSucceeds(get(ref(bob,'config/hosts/legacyhost/nama')));
await assertSucceeds(get(ref(legacy,'config/users/legacy')));
await assertFails(get(ref(bob,'config/users/legacy')));
// An email string without verified ownership is insufficient for legacy private data.
const legacyHostUnverified=env.authenticatedContext('legacyhost-unverified',{email:'legacyhost@example.test',email_verified:false}).database();
const aliceUnverified=env.authenticatedContext('alice',{email:'alice@example.test',email_verified:false}).database();
await assertFails(get(ref(legacyUnverified,'config/users/legacy')));
await assertFails(get(ref(legacyHostUnverified,'config/hosts/legacyhost')));
await assertFails(set(ref(legacyHostUnverified,'config/hosts/legacyhost/nama'),'Forged host'));
await assertSucceeds(set(ref(legacyHost,'config/hosts/legacyhost/nama'),'Verified host'));
await assertSucceeds(get(ref(aliceUnverified,'config/users/alice')));
await assertSucceeds(get(ref(anon,'config/users/legacy/email')));
await assertSucceeds(get(ref(anon,'config/hosts/legacyhost/email')));
console.log('PASS legacy private profile verification, host mutation denial, bound UID compatibility and preserved username login lookup');
// The verified-email migration guard also covers all legacy identity-based private paths.
for(const [account,verified,unverified] of [['legacy',legacy,legacyUnverified],['legacyhost',legacyHost,legacyHostUnverified]]){
 for(const base of ['pesanPribadi','teman','undangan','statistikReceipt']){
  await assertSucceeds(get(ref(verified,base+'/'+account)));
  await assertFails(get(ref(unverified,base+'/'+account)));
 }
}
await assertFails(set(ref(legacyUnverified,'xms134/identity/legacy'),'legacy'));
await assertSucceeds(set(ref(legacy,'xms134/identity/legacy'),'legacy'));
await assertFails(set(ref(legacyHostUnverified,'xms134/identity/legacyhost-unverified'),'legacyhost'));
await assertSucceeds(set(ref(legacyHost,'xms134/identity/legacyhost'),'legacyhost'));
await assertSucceeds(set(ref(aliceUnverified,'xms134/identity/alice'),'alice'));
console.log('PASS verified legacy identity and private data guards; bound UID remains compatible');

 // Room invitation payload hardening: legitimate modern and legacy clients remain supported.
 const invPath='undangan/bob/qa-invite-v153';
 const invBase={dari:'alice',kode:'TT123456',game:'ttt',waktu:Date.now()};
 await assertSucceeds(set(ref(player,invPath),invBase));
 await assertSucceeds(get(ref(bob,invPath)));
 await assertFails(get(ref(anon,invPath)));
 await assertFails(get(ref(player,invPath)));
 await assertSucceeds(remove(ref(bob,invPath)));
 for(const bad of [{kode:"A'B"},{kode:'ZZ123'},{kode:'TT1234567'},{kode:'TT'},{waktu:'123'},{waktu:-1},{waktu:Date.now()+3600000},{game:'unknown'},{game:123},{extra:'unexpected'},{dari:'bob'}]){
  await assertFails(set(ref(player,invPath),{...invBase,...bad}));
 }
 await assertSucceeds(set(ref(player,invPath),{dari:'alice',kode:'12345',waktu:Date.now()}));
 await assertSucceeds(remove(ref(bob,invPath)));
 await assertSucceeds(set(ref(player,invPath),{dari:'alice',kode:'DG12345',game:'',waktu:Date.now()}));
 await assertSucceeds(remove(ref(bob,invPath)));
 console.log('PASS invitation schema, sender binding, recipient privacy, malformed room and timestamp denial, legacy compatibility');
 const landingSource=fs.readFileSync('landing.html','utf8');
 if(/onclick="xmsTerimaUndangan/.test(landingSource)||!landingSource.includes("data-xms-invite-key")||!landingSource.includes("xmsTerimaUndangan(button.dataset.xmsInviteKey,button.dataset.xmsInviteCode)"))throw Error('Unsafe invitation handler regression');
 console.log('PASS invitation HTML uses escaped attributes and event listeners, not inline data-derived JavaScript');

// Multi: protect the finalized round and verify actual statistics receipt validation.
const multiActive=(await get(ref(player,mp))).val();
const receipt='rooms-multi|MP246810|'+ts+'|1';
const result={main:1,menang:1,terakhir:Date.now(),game:{multi:{m:1,w:1}},hasilTercatat:{[receipt]:Date.now()},last139:{id:receipt,type:'rooms-multi',code:'MP246810',game:'multi',session:ts,round:1,winner:'alice'},classified138:1,seri138:0,kalah139:0};
const writeMatch=(db,stats)=>update(ref(db),{'statistik/alice':stats,['statistikReceipt/alice/'+stats.last139.id]:stats.hasilTercatat[stats.last139.id]});
await assertFails(writeMatch(player,result));
await assertFails(set(ref(bob,mp+'/putaran'),2));
await assertFails(set(ref(player,mp+'/status'),'tunggu'));
await assertFails(set(ref(player,mp+'/pemenang'),'alice'));
let live=multiActive;
for(let n=1;n<=25;n++){
 const next={...live,angkaTerakhir:n,riwayat:Array.from({length:n},(_,i)=>i+1),giliran:n%2?'bob':'alice',giliranMulai:Date.now()};
 await assertSucceeds(set(ref(n%2?player:bob,mp),next));live=next;
}
const proof=Object.fromEntries(Array.from({length:5},(_,i)=>['L'+i,Array.from({length:5},(_,k)=>String(i*5+k))]));
await assertFails(set(ref(bob,mp),{...live,pemenang:'alice',buktiBingo:proof}));
const four={...proof};delete four.L4;
await assertFails(set(ref(player,mp),{...live,pemenang:'alice',buktiBingo:four}));
await assertFails(set(ref(player,mp),{...live,pemenang:'alice',buktiBingo:{...proof,L4:['0','1','2','3','4']}}));
await assertSucceeds(set(ref(player,mp),{...live,pemenang:'alice',buktiBingo:proof}));
console.log('PASS Multi 25 real alternating draws, verified five-line winner and forged proof denial');
await assertFails(set(ref(bob,mp+'/pemenang'),'bob'));
await assertFails(remove(ref(player,mp+'/pemenang')));
await assertFails(writeMatch(bob,result));
await assertFails(writeMatch(player,{...result,main:100,menang:100}));
await assertFails(writeMatch(player,{...result,last139:{...result.last139,round:2}}));
await assertFails(set(ref(player,'statistik/alice'),result));
await assertFails(set(ref(player,'statistikReceipt/alice/'+receipt),result.hasilTercatat[receipt]));
await assertSucceeds(writeMatch(player,result));
await assertFails(remove(ref(player,'statistikReceipt/alice/'+receipt)));
await assertFails(set(ref(player,'statistikReceipt/alice/'+receipt),1));
await assertFails(get(ref(bob,'statistikReceipt/alice/'+receipt)));
await assertSucceeds(get(ref(player,'statistikReceipt/alice/'+receipt)));
const finishedTtt=(await get(ref(player,'rooms-papan/TT246810'))).val();
const tttReceipt=['rooms-papan','TT246810',finishedTtt.dibuat,finishedTtt.putaran].join('|');
const secondResult={...result,main:2,menang:2,classified138:2,game:{multi:{m:1,w:1},ttt:{m:1,w:1}},hasilTercatat:{...result.hasilTercatat,[tttReceipt]:Date.now()},last139:{id:tttReceipt,type:'rooms-papan',code:'TT246810',game:'ttt',session:finishedTtt.dibuat,round:finishedTtt.putaran,winner:finishedTtt.pemenang}};
await assertFails(writeMatch(player,{...secondResult,game:{ttt:{m:1,w:1}}}));
await assertSucceeds(writeMatch(player,secondResult));
// Simulate loss of an older legacy mirror entry, not deletion of the independent ledger.
await env.withSecurityRulesDisabled(async c=>remove(ref(c.database(),'statistik/alice/hasilTercatat/'+receipt)));
const replay={...secondResult,main:3,menang:3,classified138:3,game:{...secondResult.game,multi:{m:2,w:2}},hasilTercatat:{...secondResult.hasilTercatat},last139:result.last139};
await assertFails(writeMatch(player,replay));
await assertFails(set(ref(player,'statistik/alice'),replay));
await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),'statistik/alice/hasilTercatat/'+receipt),result.hasilTercatat[receipt]));
console.log('PASS atomic match ledger, receipt immutability, historical replay denial and preserved per-game counters');
await assertFails(set(ref(player,'statistik/alice'),{...result,main:2,menang:2,classified138:2,game:{multi:{m:2,w:2}}}));
await assertFails(set(ref(player,'xms138/wallet/alice'),{crown:true}));
const multiReset={...multiActive,status:'tunggu',putaran:2,pemain:Object.fromEntries(Object.entries(multiActive.pemain).map(([k,v])=>[k,{...v,ready:false}]))};
delete multiReset.giliran;delete multiReset.giliranMulai;delete multiReset.pemenang;delete multiReset.riwayat;delete multiReset.angkaTerakhir;
await assertFails(set(ref(bob,mp),{...multiReset,putaran:3}));
await assertSucceeds(set(ref(bob,mp),multiReset));
await assertFails(set(ref(player,mp+'/pemenang'),'alice'));
console.log('PASS Multi finalized winner, round reset, statistics receipts, duplicate result and unaffordable wallet rejection');
// Card permutations must be valid and cannot be changed by another player or after ready.
const cardPath=mp+'/pemain/alice/kartu',permutation=entry.kartu.slice().reverse();
await assertFails(set(ref(bob,cardPath),permutation));
await assertFails(set(ref(player,cardPath),Array(25).fill(1)));
await assertFails(set(ref(player,cardPath),permutation.slice(0,24)));
await assertFails(set(ref(player,cardPath),[...permutation.slice(0,24),26]));
await assertSucceeds(set(ref(player,cardPath),permutation));
await assertSucceeds(set(ref(player,mp+'/pemain/alice/ready'),true));
await assertFails(set(ref(player,cardPath),entry.kartu));
await assertFails(remove(ref(player,cardPath)));
await assertSucceeds(set(ref(bob,mp+'/pemain/bob/ready'),true));
const readyAgain=(await get(ref(player,mp))).val();
await assertSucceeds(set(ref(bob,mp),{...readyAgain,status:'main',giliran:'alice',giliranMulai:Date.now()}));
await assertFails(set(ref(player,cardPath),entry.kartu));
await assertFails(set(ref(bob,cardPath),entry.kartu));
console.log('PASS Multi card permutation and readiness lock');

// Multi: actual number selection must obey turn, timer and append-only history.
const beforeDraw=(await get(ref(player,mp))).val();
const firstDraw={...beforeDraw,angkaTerakhir:1,riwayat:[1],giliran:'bob',giliranMulai:Date.now()};
await assertFails(set(ref(bob,mp),firstDraw));
await assertFails(set(ref(player,mp),{...firstDraw,riwayat:[1,1]}));
await assertFails(set(ref(player,mp),{...firstDraw,riwayat:[2]}));
await assertFails(set(ref(player,mp),{...firstDraw,angkaTerakhir:26,riwayat:[26]}));
await assertFails(set(ref(player,mp+'/giliranMulai'),Date.now()-60000));
await assertSucceeds(set(ref(player,mp),firstDraw));
const secondDraw={...firstDraw,angkaTerakhir:2,riwayat:[1,2],giliran:'alice',giliranMulai:Date.now()};
await assertFails(set(ref(player,mp),secondDraw));
await assertFails(set(ref(bob,mp),{...secondDraw,riwayat:[2,1]}));
await assertFails(set(ref(bob,mp),{...secondDraw,angkaTerakhir:1,riwayat:[1,1]}));
await assertSucceeds(set(ref(bob,mp),secondDraw));
await assertFails(remove(ref(player,mp+'/riwayat/0')));
await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),mp+'/giliranMulai'),Date.now()-16000));
const expiredDraw={...(await get(ref(bob,mp))).val(),angkaTerakhir:3,riwayat:[1,2,3],giliran:'bob',giliranMulai:Date.now()};
await assertSucceeds(set(ref(bob,mp),expiredDraw));
console.log('PASS Multi turn authorization, timer integrity, append-only draws and automatic timeout');
console.log(''+(allowedChecks+deniedChecks)+' emulator authorization checks passed ('+allowedChecks+' allowed, '+deniedChecks+' denied); includes '+engineOnlineMoves+' intermediate engine match writes; lobby coverage 21/21; board lifecycle coverage 19/19; legacy public email lookup and full game anti-cheat remain out of scope.');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
