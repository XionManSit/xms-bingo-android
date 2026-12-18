// Cross-check evidence files, without treating screenshots as server game results.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const [native,browser,matches]=process.argv.slice(2);
assert(native&&browser&&matches,'Pass the M36 Android, M35 emulator/Chromium, and M32 FullAI evidence directories');
const read=f=>fs.readFileSync(f,'utf8').trim();
const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const old=Object.keys(require('../xms-room133.js').prefixes),slots=require('../xms-arcade155.js').games;
const names=Object.fromEntries(Array.from(read('xms-134.js').match(/^const names=\{(.+)\};$/m)[1].matchAll(/(\w+):'([^']+)'/g),m=>[m[1],m[2]]));
const rows=read('evidence/v155-m32-matches.jsonl').split('\n').map(JSON.parse);
const draw=read('evidence/v155-m38.txt'),web=read('evidence/v155-m36.txt'),android=read('evidence/v155-m39.txt');
assert(android.includes(read(path.join(native,'V155-COMMIT.txt'))));
assert(android.includes(read(path.join(native,'rotation.txt'))));
assert(web.includes('5 server spins')&&web.includes('5 slots x 4 viewports'));
assert.equal(old.length,21);assert.equal(slots.length,5);assert.equal(new Set([...old,...slots.map(g=>g.id)]).size,26);
const unique=new Set(),all=[];
function photo(dir,name){
 const file=path.join(dir,name+'.png'),buf=fs.readFileSync(file);
 assert(buf.length>4000&&buf.readUInt32BE(0)===0x89504e47&&buf.readUInt32BE(16)>0&&buf.readUInt32BE(20)>0,name);
 if(dir===native)unique.add(sha(file));
}
for(const game of old){
 assert(names[game]);photo(native,'lobby-'+game);
 const bot=rows.find(r=>r.g===game);
 if(!bot){
  photo(path.join(browser,'Bingo'),game);
  const rounds=JSON.parse(draw.split('\n').find(line=>line.startsWith('PASS card draws through first valid claim '+game+' ')).split(game+' ')[1]);
  all.push([names[game],'Lobi',rounds.rounds+' ronde hingga klaim pertama','Belum diuji dengan room live']);
 }else{
  assert(bot.moves>0&&bot.active===0&&['human','bot','draw'].includes(bot.result));
  photo(native,'ai-'+game);photo(matches,game);
  const verified=web.includes('PASS ranked '+game+' ')||web.includes('PASS authoritative '+game+' ');
  all.push([names[game],'Lobi dan papan',bot.moves+' aksi pemain, '+bot.workerReplies+' balasan Worker',verified?'Pertandingan tervalidasi':'Belum ada bukti ranking resmi']);
 }
}
for(const {id,title} of slots){
 for(const prefix of ['catalog','bonus','slot'])photo(native,prefix+'-'+id);
 photo(browser,'ledger-'+id);
 assert(android.includes('PASS bonus '+id+' ')&&android.includes('PASS synthetic account '+id+' '));
 all.push([title,'Reel, bonus dan Back','Empat ukuran layar, respons lambat','Spin melalui HTTP dan ledger']);
}
assert.equal(unique.size,54);assert.equal(all.length,26);
assert.equal(all.filter(r=>r[3]==='Pertandingan tervalidasi').length,6);
console.log('# Cakupan 26 permainan V155\n');
console.log('Bukti per lingkungan. Belum ada kelulusan 26/26 secara menyeluruh pada HP nyata. Semua identitas, room dan saldo menggunakan data sintetis.\n');
console.log('| Judul | Android debug M36 | Chromium | Backend emulator |\n|---|---|---|---|');
for(const row of all)console.log('| '+row.join(' | ')+' |');
console.log('\nUji AI M32 menjalankan satu pertandingan per judul. Logika papan tidak berubah sampai M36. Permainan dengan nol balasan Worker menggunakan logika lokal langsung. Satu kemenangan tidak membuktikan kekuatan AI. Uji Bingo M38 mengevaluasi urutan angka hingga klaim sah. Validasi server enam papan dan lima slot memakai handler lokal M35, terpisah dari simulasi visual WebView.\n');
console.log('Sumber rekaman tersedia di [AI](evidence/v155-m32-matches.jsonl), [HTTP](evidence/v155-m36.txt), [Bingo](evidence/v155-m38.txt) dan [Android](evidence/v155-m39.txt).');
