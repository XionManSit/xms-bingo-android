/* V143: bounded, pure presentation and support helpers. */
(function(root){'use strict';
const frames={classic:{label:'Klasik',color:'#94a3b8'},gold:{label:'Emas',color:'#fbbf24',wins:10},diamond:{label:'Berlian',color:'#22d3ee',item:'diamond'},royal:{label:'Royal',color:'#a78bfa',item:'crown'}};
const titles={player:{label:'Pemain XMS'},champion:{label:'Sang Juara',wins:10},veteran:{label:'Veteran',played:50},master:{label:'Master Arena',wins:100}};
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
function eligible(item,stats,wallet){return !!item&&(!item.wins||count(stats?.menang)>=item.wins)&&(!item.played||count(stats?.main)>=item.played)&&(!item.item||wallet?.[item.item]===true);}
function appearance(p,s,w){return {frame:Object.hasOwn(frames,p?.frame)&&eligible(frames[p?.frame],s,w)?p.frame:'classic',title:Object.hasOwn(titles,p?.title)&&eligible(titles[p?.title],s,w)?p.title:'player'};}
const categories=['bug','account','room','other'];
function ticket(category,message){let text=String(message??'').normalize('NFKC').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g,'').trim();if(!categories.includes(category))throw Error('Pilih kategori.');if(text.length<10||text.length>500)throw Error('Tuliskan 10–500 karakter.');return {category,text};}
function updateSafe(active,windows){return !active&&windows===1;}
function leaguePoints(s){const played=count(s?.played),wins=Math.min(played,count(s?.wins)),draws=Math.min(played-wins,count(s?.draws));return wins*30+draws*10+(played-wins-draws)*5;}
const api={frames,titles,categories,eligible,appearance,ticket,updateSafe,leaguePoints};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.XMS140Core=api;
})(typeof window==='undefined'?globalThis:window);
