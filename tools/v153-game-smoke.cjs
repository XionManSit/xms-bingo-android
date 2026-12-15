const assert=require('node:assert/strict');
const E=require('../xms-game132.js');global.XMS132=E;
const B=require('../xms-bot135.js'),P=require('../xms-134.js'),R=require('../xms-room133.js');
const initial={bingo75:{type:'call'},multi:{type:'call'},kilat:{type:'call'},ular:{type:'roll'},c4:{type:'place',i:0},gomo:{type:'place',i:0},memory:{type:'flip',i:0},tebak:{type:'guess',i:50},kuis:{type:'answer',i:0},emo:{type:'answer',i:0},kata:{type:'word',text:'ANGIN'},gambar:{type:'guess',text:'rumah'}};
const covered=new Set();
for(const g of B.extra){for(const d of B.levels){const s=B.start(g,d),before=JSON.stringify(s),next=B.action(s,initial[g]);assert.equal(JSON.stringify(s),before);assert.notEqual(JSON.stringify(next),before);assert.throws(()=>B.action(s,{type:'invalid'}));}covered.add(g);console.log('PASS local action / invalid action: '+g)}
for(const g of Object.keys(E.defs).filter(g=>g!=='gambar')){const s=E.init(g,['A','B']),before=JSON.stringify(s),opts=P.botActions(g,s);assert.ok(opts.length,g);const next=E.move(g,s,s.turn,2,opts[0]);assert.equal(JSON.stringify(s),before);assert.notEqual(JSON.stringify(next),before);assert.throws(()=>E.move(g,s,99,2,opts[0]));covered.add(g);console.log('PASS engine transition: '+g)}
assert.equal(P.tttWin(['X','X','X','','','','','','']),'X');assert.equal(P.tttBest(['O','O','','X','X','','','','']),2);covered.add('ttt');console.log('PASS Tic Tac Toe win and bot');
console.log('Coverage: '+covered.size+'/21 games with engine smoke tests. Suit uses inline UI logic and is not covered.');
assert.equal(covered.size,20);
