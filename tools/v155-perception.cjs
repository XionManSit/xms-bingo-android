// No private target, answer index or player response is an input to bot decisions.
const assert=require('node:assert/strict'),B=require('../xms-bot135');
for(const g of ['emo','kuis']){
 let s=B.start(g,'hard');
 for(const [prompt,choices,index] of s.questions){
  for(let i=0;i<4;i++){
   const shifted=choices.slice(i).concat(choices.slice(0,i));
   assert.equal(shifted[B.quizChoice(prompt,shifted)],choices[index]);
  }
  const before=structuredClone(s);
  s=B.action(s,{type:'answer',i:0});
  assert.equal(B.action(before,{type:'answer',i:3}).score[1],s.score[1]);
 }
 assert.equal(s.score[1],10);
 console.log('PASS',g,'10 questions x 4 orders, player response independent');
}
assert.equal(B.quizChoice('9 × 15 = ?',['155','140','135','100']),2);
assert.equal(B.quizChoice('Unknown',['A','B','C','D']),-1);
for(const [label,lines] of Object.entries(B.templates)){
 const input=lines.map(line=>line.map(([x,y],i)=>[18+x*.65+2*Math.cos(i),42+y*.77+3*Math.sin(i)]));
 assert.equal(B.sketchChoice(input),label);
 assert.equal(B.sketchChoice(input.map(a=>a.slice().reverse()).reverse()),label);
 const play=word=>B.action({...B.start('gambar','hard'),phase:'draw',word},{type:'draw',strokes:input});
 const alt=Object.keys(B.templates).find(k=>k!==label);
 assert.equal(play(label).score[1],1);assert.equal(play(alt).score[1],0);
 assert(play(alt).log.includes(label));
}
for(const bad of [[],[[[0,0],[0,1]]],[[[0,0],[300,300]]],[[[NaN,3]]]])assert.equal(B.sketchChoice(bad),'');
console.log('PASS six drawing templates with rotation of stroke order, scaling, translation, jitter, unrelated labels and 4 invalid inputs');
let max=0;
for(const w of ['ANGIN','BUNGA','HUJAN','BULAN','PINTU','KAPAL','JERUK','MOBIL','PANDA','KURSI','LAMPU']){
 const history=[];
 for(let k=0;k<6;k++){
  const v=B.wordChoice(history);
  assert(v&&!history.find(t=>t.v===v));
  history.push({v,c:B.wordClue(v,w)});
  if(v===w)break;
 }
 assert.equal(history.at(-1).v,w);
 max=Math.max(max,history.length);
}
console.log('PASS 11 word targets using feedback only, maximum guesses',max);
