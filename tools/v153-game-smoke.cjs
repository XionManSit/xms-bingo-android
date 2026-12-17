const assert=require('node:assert/strict');
const E=require('../xms-game132.js');global.XMS132=E;
const B=require('../xms-bot135.js'),P=require('../xms-134.js'),R=require('../xms-room133.js');
const initial={bingo75:{type:'call'},multi:{type:'call'},kilat:{type:'call'},ular:{type:'roll'},c4:{type:'place',i:0},gomo:{type:'place',i:0},memory:{type:'flip',i:0},tebak:{type:'guess',i:50},kuis:{type:'answer',i:0},emo:{type:'answer',i:0},kata:{type:'word',text:'ANGIN'},gambar:{type:'guess',text:'rumah'}};
const covered=new Set();
for(const g of B.extra){for(const d of B.levels){const s=B.start(g,d),before=JSON.stringify(s),next=B.action(s,initial[g]);assert.equal(JSON.stringify(s),before);assert.notEqual(JSON.stringify(next),before);assert.throws(()=>B.action(s,{type:'invalid'}));}covered.add(g);console.log('PASS local action / invalid action: '+g)}
for(const g of Object.keys(E.defs).filter(g=>g!=='gambar')){const s=E.init(g,['A','B']),before=JSON.stringify(s),opts=P.botActions(g,s);assert.ok(opts.length,g);const next=E.move(g,s,s.turn,2,opts[0]);assert.equal(JSON.stringify(s),before);assert.notEqual(JSON.stringify(next),before);assert.throws(()=>E.move(g,s,99,2,opts[0]));covered.add(g);console.log('PASS engine transition: '+g)}
assert.equal(P.tttWin(['X','X','X','','','','','','']),'X');assert.equal(P.tttBest(['O','O','','X','X','','','','']),2);covered.add('ttt');console.log('PASS Tic Tac Toe win and bot');
for(const d of B.levels){for(let a=0;a<3;a++)for(let z=0;z<3;z++){const raw={you:0,bot:0};const s=P.suitRound(raw,a,d,()=> (z+.1)/3);assert.equal(s.you,Number((a+1)%3===z));assert.equal(s.bot,Number(a!==z&&(a+1)%3!==z));assert.deepEqual(raw,{you:0,bot:0});}assert.throws(()=>P.suitRound({you:2,bot:0},0,d));assert.throws(()=>P.suitRound({you:0,bot:0},3,d));}covered.add('suit');console.log('PASS Suit scoring and invalid moves');
console.log('Coverage: '+covered.size+'/21 games with engine smoke tests.');
assert.equal(covered.size,21);

const lobbyNow=1700000000000;
for(const [game,prefix] of Object.entries(R.prefixes)){
 const type=game==='bingo75'?'rooms':game==='multi'?'rooms-multi':'rooms-papan';
 const listing={game,type,code:prefix+'123456',session:lobbyNow-1000,updated:lobbyNow,hostUid:'host-a'};
 assert.equal(P.sameDirectorySession(listing,{...listing,updated:lobbyNow-100},lobbyNow),true,game);
 // Host transfer does not invalidate the same room session.
 assert.equal(P.sameDirectorySession(listing,{...listing,hostUid:'host-b'},lobbyNow),true,game);
 for(const changed of [{session:lobbyNow},{code:prefix+'654321'},{game:'unknown'},{type:'unknown'},{updated:lobbyNow-120000},{updated:lobbyNow+30001},{updated:'recent'},{session:undefined}]){
  assert.equal(P.sameDirectorySession(listing,{...listing,...changed},lobbyNow),false,game+' '+JSON.stringify(changed));
 }
 assert.equal(P.sameDirectorySession(listing,null,lobbyNow),false,game);
}
console.log('PASS 21 game directory session guards: reused room code, expired listing, wrong game/type and valid host transfer');


// Login identifier migration: preserve legacy username parsing and accept email without
// treating an email address as a username when repairing a missing profile.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
// V153 luxury SVG resolver: use the production resolver, not a duplicate implementation.
const artSource=fs.readFileSync(path.join(__dirname,'../xms-142.js'),'utf8');
const artStart=artSource.indexOf('function make153(file)'),artEnd=artSource.indexOf('const valid=',artStart);
assert.ok(artStart>=0&&artEnd>artStart);
const localArt=vm.runInNewContext(artSource.slice(artStart,artEnd)+';({url,premium153Asset})',{root:{XMSArt143:{'cover-ludo':'data:image/webp;base64,TEST'}}});
const artKeys=[];
for(const color of ['w','b'])for(const piece of ['k','q','r','b','n','p'])artKeys.push('chess-'+piece+'-'+color);
for(let i=0;i<=6;i++)for(let j=i;j<=6;j++)artKeys.push('domino-'+i+'-'+j);
for(let i=1;i<=6;i++)artKeys.push('dice-'+i);
for(const color of ['red','blue','green','yellow','black','white'])artKeys.push('piece-'+color);
for(const color of ['red','blue','green','yellow'])artKeys.push('pawn-'+color);
artKeys.push('obj-x','obj-o','obj-ship','obj-hit');
assert.equal(artKeys.length,60);
const artValues=artKeys.map(key=>{
 const uri=localArt.url(key);
 assert.ok(uri.startsWith('data:image/svg+xml,'),key);
 const svg=decodeURIComponent(uri.slice('data:image/svg+xml,'.length));
 assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')&&svg.endsWith('</svg>'),key);
 assert.ok(!/undefined|NaN|<script|<foreignObject|(?:href|src)\s*=/i.test(svg),key);
 assert.equal(localArt.url(key),uri,key+' cache');
 return uri;
});
assert.equal(new Set(artValues).size,60);
assert.equal(localArt.url('cover-ludo'),'data:image/webp;base64,TEST');
assert.equal(localArt.premium153Asset('obj-apple'),null);
console.log('PASS 60 distinct embedded premium SVG game sprites, stable cache and original WebP fallback (source test; browser rendering separately).');

const landing=fs.readFileSync(path.join(__dirname,'../landing.html'),'utf8');
// Source security tests run here, where the repository HTML is available.
// The database emulator intentionally contains only rules and isolated fixtures.
assert.ok(!/onclick="xmsTerimaUndangan/.test(landing),'Unsafe inline invitation handler');
assert.ok(landing.includes("data-xms-invite-key")&&landing.includes("data-xms-invite-code"));
assert.ok(landing.includes("xmsTerimaUndangan(button.dataset.xmsInviteKey,button.dataset.xmsInviteCode)"));
assert.ok(landing.includes("esc2(k)")&&landing.includes("esc2(x.kode)"));
console.log('PASS invitation HTML uses escaped attributes and event listeners, not inline data-derived JavaScript');

const start=landing.indexOf('function xmsLoginIdentifier(raw){');
const end=landing.indexOf('async function xmsCariEmailDariUsername(user){',start);
assert.ok(start>=0&&end>start,'Login identifier helper missing');
const parse=vm.runInNewContext(landing.slice(start,end)+';xmsLoginIdentifier');
for(const [input,expected] of [[' Alice_123 ','alice_123'],['ALICE@example.test','alice@example.test'],['invalid@',''],['',''],['admin','admin']])assert.equal(parse(input),expected);
assert.ok(landing.includes("if(inputPerbaiki.includes('@'))"),'Missing email profile repair guard');
console.log('PASS login identifier migration (5 parser cases and profile repair guard; not full authentication flow)');

(async()=>{
 const a=landing.indexOf('async function xmsBacaProfilLogin153('),b=landing.indexOf('async function xmsMasukEmail(){',a);
 assert.ok(a>=0&&b>a);
 let failure=null,calls=[];
 const read=vm.runInNewContext(landing.slice(a,b)+';xmsBacaProfilLogin153',{apiReq:async(method,p)=>{calls.push([method,p]);if(failure)throw failure;return {username:'legacy'};}});
 const p='/config/emailIndex/test.json';
 assert.equal((await read(p,{emailVerified:false})).username,'legacy');
 for(const status of [401,403]){
  failure=Object.assign(new Error('denied'),{status});
  await assert.rejects(read(p,{emailVerified:false}),e=>e.code==='xms/legacy-email-unverified');
  await assert.rejects(read(p,{emailVerified:true}),e=>e===failure);
 }
 failure=Object.assign(new Error('network'),{status:503});
 await assert.rejects(read(p,{emailVerified:false}),e=>e===failure);
 assert.equal(calls.length,6);
 assert.ok(calls.every(([m,path])=>m==='GET'&&path===p));
 console.log('PASS legacy login verification guidance (6 helper cases; not end-to-end authentication)');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Exercise complete deterministic local matches, not only the first action.
const card=Array.from({length:25},(_,i)=>i+1);
assert.equal(B.bingoLines(card,card.slice(0,5)),1);
assert.equal(B.bingoWin(card,card.slice(0,5),5),false);
assert.equal(B.bingoWin(card,card.slice(0,24),5),true);
let bm=B.start('multi','normal');bm.cards=[card,card];bm.called=card.slice();bm.marked=[card.slice(0,4),[]];
bm=B.action(bm,{type:'mark',i:5});assert.equal(bm.winner,undefined);
for(let i=6;i<=25&&bm.winner===undefined;i++)bm=B.action(bm,{type:'mark',i});
assert.equal(bm.winner,0);assert.ok(B.bingoLines(card,bm.marked[0])>=5);
console.log('PASS Bingo Multi five-line offline win threshold');
const originalRandom=Math.random;
let seed=153;
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const completed=new Set(),validWinner=w=>assert.ok([-1,0,1].includes(w),'Invalid winner '+w);
try{
 for(const g of B.extra){
  let s=B.start(g,'normal'),moves=0;
  while(s.winner===undefined&&moves++<3000){
   let a;
   if(['bingo75','multi','kilat'].includes(g)){let m=s.called.find(n=>s.cards[0].includes(n)&&!s.marked[0].includes(n));a=m===undefined?{type:'call'}:{type:'mark',i:m};}
   else if(g==='ular')a={type:'roll'};
   else if(g==='c4')a={type:'place',i:Array.from({length:7},(_,i)=>i).find(i=>s.b[i]===-1)};
   else if(g==='gomo')a={type:'place',i:s.b.indexOf(-1)};
   else if(g==='memory'){if(s.open.length===2){s=B.memoryNext(s);continue;}let i=s.open.length?s.b.findIndex((v,i)=>v===s.b[s.open[0]]&&!s.open.includes(i)&&!s.taken.includes(i)):s.b.findIndex((v,i)=>!s.taken.includes(i));a={type:'flip',i};}
   else if(g==='tebak')a={type:'guess',i:Math.floor((s.lo+s.hi)/2)};
   else if(g==='kuis'||g==='emo')a={type:'answer',i:s.questions[s.round][2]};
   else if(g==='kata')a={type:'word',text:s.word};
   else if(g==='gambar')a=s.phase==='guess'?{type:'guess',text:s.word}:{type:'draw',strokes:[[[10,10],[20,20]]]};
   s=B.action(s,a);
  }
  validWinner(s.winner);assert.throws(()=>B.action(s,initial[g]));completed.add(g);console.log('PASS complete local match: '+g+' ('+moves+' transitions)');
 }
 for(const g of Object.keys(E.defs).filter(g=>!['gambar','catur'].includes(g))){
  let s=E.init(g,['A','B']),moves=0;
  while(s.winner===undefined&&moves++<12000){const opts=P.botActions(g,s);assert.ok(opts.length,g);let a=B.chooseExisting(g,s,opts,'normal');s=E.move(g,s,s.turn,2,a);}
  validWinner(s.winner);assert.throws(()=>E.move(g,s,s.turn,2,{type:'roll'}));completed.add(g);console.log('PASS complete local match: '+g+' ('+moves+' transitions)');
 }
 let chess=E.init('catur',['A','B']);
 for(const [f,t] of [[101,85],[20,52],[102,70],[3,71]])chess=E.move('catur',chess,chess.turn,2,{type:'chess',f,t});
 assert.equal(chess.winner,1);completed.add('catur');console.log('PASS complete local chess checkmate');
 let board=Array(9).fill('');
 while(!P.tttWin(board)){let i=board.indexOf('');board[i]='X';if(!P.tttWin(board))board[P.tttBest(board)]='O';}
 assert.ok(['O','seri'].includes(P.tttWin(board)));completed.add('ttt');
 let suit={you:0,bot:0};for(let i=0;i<100&&suit.you<2&&suit.bot<2;i++)suit=P.suitRound(suit,i%3,'normal');
 assert.ok(suit.you===2||suit.bot===2);completed.add('suit');
 assert.equal(completed.size,21);
 console.log('PASS complete local match simulations 21/21 (deterministic engine paths; not browser multiplayer).');
}finally{Math.random=originalRandom;}
