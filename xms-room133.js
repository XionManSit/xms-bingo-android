/* V133: unique game namespaces, shared by shell and games. */
(function(root){'use strict';
const prefixes=Object.freeze({"bingo75": "BG", "multi": "MP", "ttt": "TT", "ular": "UT", "c4": "CF", "suit": "SU", "memory": "MM", "tebak": "TA", "kuis": "KC", "kata": "TK", "gomo": "GM", "kilat": "BK", "emo": "TE", "ludo": "LD", "gaple": "DG", "warna": "KW", "kapal": "PK", "kotak": "SK", "reversi": "RV", "catur": "CT", "gambar": "TG"});
const normalize=v=>String(v??'').trim().toUpperCase();
const legacy=v=>/^[0-9]{1,6}$/.test(normalize(v));
const game=v=>{const m=/^([A-Z]{2})[0-9]{1,6}$/.exec(normalize(v));return m?Object.keys(prefixes).find(k=>prefixes[k]===m[1])||'':'';};
const valid=(v,expected)=>legacy(v)||!!game(v)&&(!expected||game(v)===expected);
function create(k,v){if(!Object.prototype.hasOwnProperty.call(prefixes,k))throw Error('Game tidak dikenal.');let s=normalize(v);if(!/^[0-9]{1,6}$/.test(s))throw Error('Masukkan 1 sampai 6 angka.');return prefixes[k]+s;}
function random(){return String(100000+Math.floor(Math.random()*900000));}
function board(v){return legacy(v)||!!game(v)&&!['bingo75','multi'].includes(game(v));}
function matches(v,k){return legacy(v)||game(v)===k;}
const api={prefixes,normalize,legacy,game,valid,create,random,board,matches};root.XMSRoom=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
