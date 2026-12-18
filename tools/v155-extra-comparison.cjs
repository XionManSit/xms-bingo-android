// Matched synthetic positions against V154 Hard. No substitution of random sources.
// Run with an extracted v15401 checkout. Never load an unverified comparison engine.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const base='86bcf9b13c2b548025a0868a98b3cc2f65aca43d';
function old(file){
 const input=path.resolve(process.argv[2],file);
 assert(fs.readFileSync(input).equals(execFileSync('git',['show',base+':'+file])));
 return require(input);
}
const versions=[['154',old('xms-bot135.js'),old('xms-134.js')],['155',require('../xms-bot135.js'),require('../xms-134.js')]];
const B=versions[1][1];
const only=process.argv.slice(3);
const range=n=>Array.from({length:n},(_,i)=>i);
function compare(g,cases,trial){
 if(only.length&&!only.includes(g))return;
 for(const [version,bot,P] of versions){
  const ms=[],out={game:g,version,samples:cases.length,bot:0,human:0,draw:0};
  for(const state of cases){
   const start=performance.now();
   const result=trial(bot,structuredClone(state),P);
   ms.push(performance.now()-start);
   assert([-1,0,1].includes(result),g+' should terminate');
   out[result===-1?'draw':result?'bot':'human']++;
  }
  ms.sort((a,b)=>a-b);
  console.log(JSON.stringify({...out,p95TrialMs:+ms[Math.ceil(ms.length*.95)-1].toFixed(3),maxTrialMs:+ms.at(-1).toFixed(3)}));
 }
}
compare('memory',range(160).map(()=>B.start('memory','hard')),(bot,s)=>{
 // Opponent remembers previous exposed pairs, otherwise flips in index order.
 for(let i=0;s.winner===undefined&&i<100;i++){
  const available=range(16).filter(n=>!s.taken.includes(n));
  const known=available.find(a=>s.seen[a]!==undefined&&available.some(b=>a!==b&&s.seen[b]===s.seen[a]));
  const first=known??available.find(n=>s.seen[n]===undefined)??available[0];
  s=bot.action(s,{type:'flip',i:first});
  const next=available.filter(n=>n!==first);
  const second=next.find(n=>s.seen[n]===s.seen[first])??next.find(n=>s.seen[n]===undefined)??next[0];
  s=bot.memoryNext(bot.action(s,{type:'flip',i:second}));
  assert(new Set(s.taken).size===s.taken.length&&s.taken.length===2*(s.score[0]+s.score[1]));
 }
 assert.equal(s.taken.length,16);return s.winner;
});
compare('tebak',range(100).map(i=>({...B.start('tebak','hard'),target:i+1})),(bot,s)=>{
 for(let i=0;s.winner===undefined&&i<100;i++){
  assert(s.lo<=s.target&&s.target<=s.hi);
  s=bot.action(s,{type:'guess',i:Math.floor((s.lo+s.hi)/2)});
 }
 return s.winner;
});
for(const id of ['kuis','emo']){
 compare(id,range(80).map(()=>B.start(id,'hard')),(bot,s)=>{
  for(let round=0;round<10;round++)s=bot.action(s,{type:'answer',i:round%4});
  assert(s.score.every(n=>n>=0&&n<=10));return s.winner;
 });
}
compare('kata',range(110).map(()=>B.start('kata','hard')),(bot,s)=>{
 for(const text of ['KAPAL','JERUK','MOBIL','LAMPU','HUJAN','PANDA']){
  s=bot.action(s,{type:'word',text});if(s.winner!==undefined)break;
 }
 return s.winner;
});
compare('suit',range(300),(bot,i,P)=>{
 let s={you:0,bot:0};
 for(let n=0;n<100&&Math.max(s.you,s.bot)<2;n++)s=P.suitRound(s,i%3,'hard');
 assert.equal(Math.max(s.you,s.bot),2);return Number(s.bot===2);
});
compare('ular',range(100).map(()=>B.start('ular','hard')),(bot,s)=>{
 for(let n=0;n<2000&&s.winner===undefined;n++){
  s=bot.action(s,{type:'roll'});assert(s.pos.every(v=>Number.isInteger(v)&&v>=0&&v<=100));
 }
 return s.winner;
});
if(!only.length||only.includes('gambar'))for(const [version,bot] of versions){
 const images=Object.entries(B.templates);
 let hit=0,incorrect=0;
 for(let i=0;i<120;i++){
  const [word,lines]=images[i%images.length];
  const state={...B.start('gambar','hard'),phase:'draw',word};
  const sample=strokes=>bot.action(state,{type:'draw',strokes}).score[1];
  hit+=sample(lines);
  incorrect+=sample(images[(i+1)%images.length][1]);
 }
 if(version==='155'){assert.equal(hit,120);assert.equal(incorrect,0);}
 console.log(JSON.stringify({game:'gambar',version,templates:120,hit,wrongTemplates:120,incorrect}));
}
// Player remembers only the four most recently exposed cards they flipped.
// Do not read the bot's memory or any unexposed face for this opponent.
compare('memory-four',range(160).map(()=>B.start('memory','hard')),(bot,s)=>{
 const seen=new Map();
 for(let n=0;s.winner===undefined&&n<150;n++){
  const available=range(16).filter(i=>!s.taken.includes(i));
  for(const i of seen.keys())if(!available.includes(i))seen.delete(i);
  const candidates=[...seen.keys()];
  const known=candidates.find(i=>candidates.some(j=>i!==j&&seen.get(i)===seen.get(j)));
  // Rotate starting square to avoid repeating a cycle after forgetting.
  const choose=list=>list.find(i=>i>=n%16)??list[0];
  const first=known??choose(available.filter(i=>!seen.has(i)))??choose(available);
  s=bot.action(s,{type:'flip',i:first});
  const rest=available.filter(i=>i!==first);
  const second=rest.find(i=>seen.get(i)===s.b[first])??choose(rest.filter(i=>!seen.has(i)))??choose(rest);
  s=bot.action(s,{type:'flip',i:second});
  for(const i of s.open){seen.delete(i);seen.set(i,s.b[i]);}
  while(seen.size>4)seen.delete(seen.keys().next().value);
  s=bot.memoryNext(s);
  assert.equal(new Set(s.taken).size,2*(s.score[0]+s.score[1]));
 }
 assert.equal(s.taken.length,16);return s.winner;
});
