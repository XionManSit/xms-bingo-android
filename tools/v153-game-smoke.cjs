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

// Login identifier migration: preserve legacy username parsing and accept email without
// treating an email address as a username when repairing a missing profile.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const landing=fs.readFileSync(path.join(__dirname,'../landing.html'),'utf8');
const start=landing.indexOf('function xmsLoginIdentifier(raw){');
const end=landing.indexOf('async function xmsCariEmailDariUsername(user){',start);
assert.ok(start>=0&&end>start,'Login identifier helper missing');
const parse=vm.runInNewContext(landing.slice(start,end)+';xmsLoginIdentifier');
for(const [input,expected] of [[' Alice_123 ','alice_123'],['ALICE@example.test','alice@example.test'],['invalid@',''],['',''],['admin','admin']])assert.equal(parse(input),expected);
assert.ok(landing.includes("if(inputPerbaiki.includes('@'))"),'Missing email profile repair guard');
console.log('PASS login identifier migration (5 parser cases and profile repair guard; not full authentication flow)');
