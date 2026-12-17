// Perfect information games only. Search uses the same transitions as the board.
'use strict';
const node=typeof module!=='undefined';
if(!node)importScripts('xms-game132.js');
const E=node?require('./xms-game132.js'):self.XMS132;
const value={p:100,n:320,b:335,r:500,q:900,k:0};
const corners=new Set([0,7,56,63]);
const near=new Set([9,14,49,54]);
function moves(g,s){
 switch(g){
 case 'reversi':return E.revMoves(s.b,s.turn).map(i=>({type:'rev',i}));
 case 'kotak':return s.edges.flatMap((e,i)=>e===-1?[{type:'edge',i}]:[]);
 case 'catur':return E.chLegal(s.chess).map(({f,t,p})=>({type:'chess',f,t,p}));
 default:throw Error('Unsupported search');
 }
}
const sign=p=>p===1?1:-1;
function evaluate(g,s){
 if(s.winner!==undefined)return s.winner<0?0:sign(s.winner)*100000;
 if(g==='kotak')return s.boxes.reduce((v,b)=>v+(b<0?0:sign(b)*100),0);
 if(g==='reversi'){
  const late=s.b.split('.').length<12;
  let score=(E.revMoves(s.b,1).length-E.revMoves(s.b,0).length)*6;
  for(let i=0;i<64;i++)if(s.b[i]!=='.')
   score+=sign(+s.b[i])*(corners.has(i)?120:late?9:near.has(i)?-34:1);
  return score;
 }
 let total=0;
 for(let i=0;i<128;i++){
  const p=s.chess.b[i],kind=p.toLowerCase();
  if(p==='.')continue;
  const side=p===kind?1:-1,x=i&7,y=i>>4;
  const center=7-Math.abs(3.5-x)-Math.abs(3.5-y);
  total+=side*(value[kind]+(kind==='p'?4*(side>0?y:7-y):kind==='k'? -center:center*3));
 }
 return total;
}
function priority(g,s,a){
 if(g==='reversi')return corners.has(a.i)?100:near.has(a.i)?-10:0;
 if(g==='kotak')return sign(s.turn)*evaluate(g,E.move(g,s,s.turn,2,a));
 return (value[a.p]||0)+(value[s.chess.b[a.t].toLowerCase()]||0);
}
function search(g,state,budget=240){
 const start=performance.now(),end=start+Math.max(10,Math.min(700,budget));
 const table=new Map(),expired=Symbol();
 let nodes=0,depth=0,best=moves(g,state)[0];
 if(!best||state.winner!==undefined)throw Error('No legal turn');
 function solve(s,n,alpha,beta){
  if(performance.now()>=end)throw expired;
  nodes++;
  if(!n||s.winner!==undefined)return {score:evaluate(g,s)};
  const key=s.turn+'|'+(g==='catur'?JSON.stringify(s.chess):g==='kotak'?s.edges.map(v=>v<0?'0':'1').join('')+s.boxes.join(','):s.b);
  const hit=table.get(key);
  if(hit?.depth>=n)return hit;
  const max=s.turn===1,lo=alpha,hi=beta;
  let score=max?-Infinity:Infinity,action;
  const ranked=moves(g,s).map(a=>({a,rank:JSON.stringify(a)===hit?.preferred?1e6:priority(g,s,a)}));
  for(const {a} of ranked.sort((a,b)=>b.rank-a.rank)){
   const child=E.move(g,s,s.turn,2,a);
   const v=solve(child,n-1,alpha,beta).score;
   if(max?v>score:v<score){score=v;action=a;}
   if(max)alpha=Math.max(alpha,score);else beta=Math.min(beta,score);
   if(alpha>=beta)break;
  }
  const result={score,action,depth:n,preferred:JSON.stringify(action)};
  if(score>lo&&score<hi&&table.size<12000)table.set(key,result);
  return result;
 }
 try{
  for(let n=1;n<=12;n++){
   const result=solve(state,n,-Infinity,Infinity);
   depth=n;best=result.action;
   if(Math.abs(result.score)===100000)break;
  }
 }catch(err){if(err!==expired)throw err;}
 return {action:best,depth,nodes,ms:Math.round(performance.now()-start)};
}
if(node)module.exports={search,moves};
else self.onmessage=({data})=>self.postMessage(search(data.g,data.state,data.budget));
