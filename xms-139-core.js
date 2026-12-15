/* Pure helpers V143. Only visible/aggregate state is allowed in replay. */
(function(root){'use strict';
const games=['bingo75','multi','ttt','ular','c4','suit','memory','tebak','kuis','kata','gomo','kilat','emo','ludo','gaple','warna','kapal','kotak','reversi','catur','gambar'];
const arr=x=>Array.isArray(x)?x:Object.values(x&&typeof x==='object'?x:{}),num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
const nums=(x,max=128)=>arr(x).slice(0,max).filter(v=>num(v)!==null);
const str=(x,max=40)=>typeof x==='string'&&/^[a-zA-Z0-9_ -]{1,40}$/.test(x)?x.slice(0,max):'';
function frame(game,r){if(!games.includes(game)||!r||(!r.pemenang&&!['main','selesai','playing'].includes(r.status)&&!(['bingo75','multi'].includes(game)&&arr(r.riwayat).length)))return null;
 let f={board:'',turn:str(r.giliran),winner:str(r.pemenang),details:[]},b=r.baru||{},add=(label,v)=>{if(v!==null&&v!==undefined&&v!=='')f.details.push(label+': '+v);};
 if(['ttt','c4','gomo'].includes(game)&&typeof r.papan==='string'&&/^[XOxo12ABabRrYy\-]+$/.test(r.papan)&&r.papan.length==={ttt:9,c4:42,gomo:121}[game])f.board=r.papan;
 if(game==='reversi'&&typeof b.b==='string'&&/^[.01]{64}$/.test(b.b))f.board=b.b;
 if(game==='catur'&&typeof b.chess?.b==='string'&&/^[.prnbqkPRNBQK]{128}$/.test(b.chess.b))f.board=Array.from({length:8},(_,i)=>b.chess.b.slice(i*16,i*16+8)).join('');
 if(['bingo75','multi','kilat'].includes(game)){let a=game==='kilat'?nums(r.urut,25).slice(0,Math.max(0,num(r.n)||0)):nums(r.riwayat,75);add('Angka keluar',a.join(', '));add('Jumlah',a.length);}
 if(game==='ular')add('Posisi pemain',nums(r.posisi,6).join(' / '));
 if(['suit','memory','kuis','emo'].includes(game))add('Skor pemain',nums(r.skor,6).join(' / '));
 if(['kuis','emo','suit'].includes(game))add('Ronde',num(r.no)??num(r.ronde));
 if(game==='memory')add('Pasangan ditemukan',arr(r.cocok).length);
 if(game==='tebak'){add('Batas bawah',num(r.rendah));add('Batas atas',num(r.tinggi));}
 if(game==='kata')add('Jumlah tebakan',arr(r.tebakan).length);
 if(game==='ludo'){add('Bidak pemain',arr(b.p).slice(0,4).map(x=>nums(x,4).join(', ')).join(' / '));add('Dadu',num(b.die));}
 if(['gaple','warna'].includes(game)){add('Jumlah kartu pemain',arr(b.hands).slice(0,6).map(x=>arr(x).length).join(' / '));if(game==='gaple')add('Rantai domino',arr(b.chain).slice(0,28).map(x=>nums(x,2).join('-')).join(' | '));else {let top=arr(b.pile).at(-1);if(top&&/^(?:[0-9]|S|R|D|W)$/.test(top.v))add('Kartu terbuka',top.v);add('Warna',num(b.color));}}
 if(game==='kapal')add('Jumlah tembakan',arr(b.shots).slice(0,2).map(x=>arr(x).length).join(' / '));
 if(game==='kotak'){add('Garis',nums(b.edges,24).join(' '));add('Kotak',nums(b.boxes,9).join(' '));}
 if(game==='gambar'){add('Ronde',num(b.round));add('Skor',nums(b.score,6).join(' / '));add('Jumlah goresan',arr(b.strokes).length);}
 if(!f.board&&!f.details.length&&!f.winner&&!f.turn)return null;return f;}
function addFrame(a,f){if(!f)return false;let last=a.frames.at(-1);if(last&&JSON.stringify(last)===JSON.stringify(f))return false;a.frames.push(f);if(a.frames.length>64){a.frames.splice(1,1);a.partial=true;}return true;}
function bounded(all,max=10,bytes=320000){let out={};for(let [k,a] of Object.entries(all||{}).sort((a,b)=>(b[1].time||0)-(a[1].time||0)).slice(0,max)){out[k]=a;if(JSON.stringify(out).length>bytes){delete out[k];break;}}return out;}
function moderate(text){let t=String(text||'').normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').trim();if(!t||t.length>240)return {ok:false,reason:'Pesan harus 1–240 karakter.'};if(/https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?62|0)(?:[\s.-]*\d){8,13}/i.test(t))return {ok:false,reason:'Jangan kirim tautan, email, atau nomor telepon di chat.'};if(/\b(?:kontol|memek|bangsat|bajingan|goblok|tolol|anjing|fuck|bitch)\b/i.test(t))return {ok:false,reason:'Pesan mengandung kata yang tidak sesuai aturan komunitas.'};return {ok:true,text:t};}
function patch(cache,path,data,isPatch){let out=JSON.parse(JSON.stringify(cache??{}));const parts=p=>p.split('/').filter(Boolean);const assign=(p,v)=>{let keys=parts(p);if(keys.some(k=>['__proto__','constructor','prototype'].includes(k)))throw Error('Kunci patch tidak aman');if(!keys.length){out=v;return;}if(!out||typeof out!=='object')out={};let cur=out;for(let k of keys.slice(0,-1)){if(!Object.hasOwn(cur,k)||!cur[k]||typeof cur[k]!=='object')cur[k]={};cur=cur[k];}let last=keys.at(-1);if(v===null)delete cur[last];else cur[last]=v;};if(isPatch&&data&&typeof data==='object'){for(let [k,v] of Object.entries(data))assign(path+'/'+k,v);}else assign(path,data);return out;}
const api={games,frame,addFrame,bounded,moderate,patch};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.XMS139Core=api;
})(typeof window==='undefined'?globalThis:window);
