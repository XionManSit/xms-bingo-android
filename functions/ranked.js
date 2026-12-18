// No client writes to these collections. Only legal, alternating moves count.
// Completely separate from V154 casual scores and both coin/point ledgers.
'use strict';
const {createHash,randomInt}=require('node:crypto');
const {FieldValue}=require('firebase-admin/firestore');
const {Invalid}=require('./slots');
const rules=require('./board-core155');
const advanced=new Set(['reversi','kotak','catur']);
const boards={ttt:[3,3,3],c4:[7,6,4],gomo:[11,11,5]};
const schema={create:['request','game'],join:['id'],read:['id'],move:['id','version','i'],top:['game']};
const check=x=>{if(!x)throw new Invalid('Periksa room, sesi dan giliran.');};
function validate(q){
 check(q&&Object.getPrototypeOf(q)===Object.prototype&&typeof q.op==='string'&&Object.hasOwn(schema,q.op));
 const keys=schema[q.op];
 check(keys.length+1===Object.keys(q).length&&keys.every(k=>Object.hasOwn(q,k)));
 if(keys.includes('game'))check(typeof q.game==='string'&&(Object.hasOwn(boards,q.game)||advanced.has(q.game)));
 if(keys.includes('id'))check(typeof q.id==='string'&&/^RT[A-Z0-9]{6}$/.test(q.id));
 if(q.op==='create')check(typeof q.request==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(q.request));
 if(q.op==='move')check(Number.isInteger(q.version)&&Number.isInteger(q.i)&&q.version>=0&&q.i>=0);
}
function place(room,i){
 if(advanced.has(room.game)){
  const actor=room.turn==='X'?0:1;
  check(Number.isSafeInteger(i)&&i>=0&&i<=81920&&room.board.turn===actor);
  const action=room.game==='catur'?(i===81920?{type:'resign'}:{
   type:'chess',f:Math.floor(i/640),t:Math.floor(i/5)%128,p:['','q','r','b','n'][i%5]
  }):{type:room.game==='kotak'?'edge':'rev',i};
  let next;
  try{next=rules.move(room.game,room.board,actor,2,action);}
  catch{throw new Invalid('Langkah tidak sah.');}
  room.board=next;room.actors+=room.turn;room.moves.push(i);
  room.turn=next.turn===0?'X':'O';
  if(next.winner!==undefined){
   room.status='done';room.winner=next.winner===-1?'draw':next.winner===0?'X':'O';room.turn=null;
  }
  return;
 }

 const [w,h,k]=boards[room.game],board=room.board.split(''),mark=room.turn;
 check(Number.isInteger(i)&&i>=0&&i<(room.game==='c4'?w:w*h));
 let pos=i;
 if(room.game==='c4')while(pos+w<board.length&&board[pos+w]==='-')pos+=w;
 check(board[pos]==='-');
 board[pos]=mark;
 const x=pos%w,y=Math.floor(pos/w);
 const won=[[1,0],[0,1],[1,1],[1,-1]].some(([dx,dy])=>{
  let count=1;
  for(const sign of [-1,1]){
   let a=x+dx*sign,b=y+dy*sign;
   while(a>=0&&a<w&&b>=0&&b<h&&board[b*w+a]===mark){
    count++;a+=dx*sign;b+=dy*sign;
   }
  }
  return count>=k;
 });
 room.board=board.join('');room.moves.push(i);
 room.turn=mark==='X'?'O':'X';
 if(won||!board.includes('-')){
  room.status='done';room.winner=won?mark:'draw';room.turn=null;
 }
}
function visible(r,uid){
 const {board,game,turn,status,winner,nameA,nameB,moves}=r;
 check(r.a===uid||r.b===uid);
 return {board,game,turn,status,winner,nameA,nameB,moves,me:r.a===uid?'X':'O'};
}
const ranks=(db,game)=>db.collection('verifiedRanks155').doc(game).collection('scores');
async function ranked(db,{uid,name},q){
 validate(q);
 check(typeof uid==='string'&&/^[\w-]{1,128}$/.test(uid)&&typeof name==='string'&&/^[\w-]{1,40}$/.test(name));
 if(q.op==='top'){
  const page=await ranks(db,q.game).orderBy('wins','desc').limit(25).get();
  return {rows:page.docs.map(d=>d.data())};
 }
 const rooms=db.collection('verifiedRooms155');
 const now=Date.now(),newRoom=q.op==='create';
 const candidate=newRoom?'RT'+Array.from({length:6},()=>randomInt(36).toString(36)).join('').toUpperCase():q.id;
 return db.runTransaction(async tx=>{
  let id=candidate,request;
  if(newRoom){
   request=db.collection('verifiedCreates155').doc(createHash('sha256').update(uid+'|'+q.request).digest('hex'));
   const prior=(await tx.get(request)).data();
   if(prior){check(prior.game===q.game);id=prior.id;}
  }
  const ref=rooms.doc(id),r=(await tx.get(ref)).data();
  if(newRoom){
   if(r){check(r.a===uid&&r.request===q.request);return {id,room:visible(r,uid)};}
   const [w,h]=boards[q.game]||[];
   const board=advanced.has(q.game)?rules.init(q.game,['X','O']):'-'.repeat(w*h);
   const room={a:uid,b:null,nameA:name,nameB:null,status:'waiting',game:q.game,board,actors:'',
    created:now,request:q.request,moves:[],turn:'X',winner:null};
   tx.create(request,{id,game:q.game});tx.create(ref,room);
   return {id,room:visible(room,uid)};
  }
  check(r);
  if(q.op==='join'&&r.b!==uid){
   check(r.a!==uid&&!r.b&&r.status==='waiting'&&now-r.created<3600000);
   r.b=uid;r.nameB=name;r.status='playing';tx.set(ref,r);
  }
  const me=visible(r,uid).me;
  if(q.op==='move'){
   if(q.version<r.moves.length){
    // A captured box or forced pass can give the same player consecutive turns.
    const actor=advanced.has(r.game)?r.actors[q.version]:(q.version%2===0?'X':'O');
    check(actor===me);
    check(r.moves[q.version]===q.i);
    return {id,room:visible(r,uid)};
   }
   check(q.version===r.moves.length&&r.turn===me&&r.status==='playing'&&now-r.created<86400000);
   place(r,q.i);
   if(r.status==='done'){
    r.finished=now;
    tx.create(db.collection('verifiedResults155').doc(id),{game:r.game,winner:r.winner,finished:now,version:r.moves.length});
    for(const [mark,actor,username] of [['X',r.a,r.nameA],['O',r.b,r.nameB]]){
     tx.set(ranks(db,r.game).doc(actor),{name:username,played:FieldValue.increment(1),
      wins:FieldValue.increment(Number(r.winner===mark)),draws:FieldValue.increment(Number(r.winner==='draw'))},{merge:true});
    }
   }
   tx.set(ref,r);
  }
  return {id,room:visible(r,uid)};
 });
}
module.exports={ranked,place,validate};
