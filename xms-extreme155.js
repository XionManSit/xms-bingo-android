// Perfect information games only. Search uses the same transitions as the board.
'use strict';
const node=typeof module!=='undefined';
if(!node)importScripts('xms-game132.js','xms-bot135.js');
const B=node?require('./xms-bot135.js'):self.XMSBot135;
const E=node?require('./xms-game132.js'):self.XMS132;
const value={p:100,n:320,b:335,r:500,q:900,k:0};
const corners=new Set([0,7,56,63]);
const near=new Set([9,14,49,54]);
const gridDomain=g=>g==='c4'||g==='gomo';
const linesByGame={};
function segments(g){
 if(linesByGame[g])return linesByGame[g];
 const cols=g==='c4'?7:11,rows=g==='c4'?6:11,k=g==='c4'?4:5;
 const out=[];
 for(let i=0;i<cols*rows;i++)for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){
  const lastX=i%cols+dx*(k-1),lastY=Math.floor(i/cols)+dy*(k-1);
  if(lastX<0||lastX>=cols||lastY>=rows)continue;
  out.push(Array.from({length:k},(_,j)=>i+j*(dx+dy*cols)));
 }
 return linesByGame[g]=out;
}
function gridValue(g,s){
 const weights=[0,1,10,120,1400,18000];
 let score=0;
 for(const line of segments(g)){
  let own=0,enemy=0;
  for(const i of line){
   if(s.b[i]===1)own++;else if(s.b[i]===0)enemy++;
  }
  if(!enemy)score+=weights[own];
  if(!own)score-=weights[enemy];
 }
 return score;
}
function gridPriority(g,s,a){
 const b=B.drop(s,a.i,s.turn),pos=b.findIndex((v,i)=>s.b[i]!==v);
 let score=g==='c4'?3-Math.abs(a.i-3):0;
 for(const line of segments(g)){
  if(!line.includes(pos))continue;
  let own=0,enemy=0;
  for(const i of line){
   if(s.b[i]===s.turn)own++;else if(s.b[i]===1-s.turn)enemy++;
  }
  if(own===line.length-1)return 1e6;
  if(enemy===line.length-1)score+=50000;
  if(!enemy)score+=4**own;
  if(!own)score+=4**enemy;
 }
 return score;
}
function moves(g,s){
 if(gridDomain(g))return B.gridMoves(s).map(i=>({type:'place',i}));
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
 if(gridDomain(g))return gridValue(g,s);
 if(g==='kotak')return s.boxes.reduce((v,b)=>v+(b<0?0:sign(b)*100),0);
 if(g==='reversi'){
  const late=s.b.split('.').length<12;
  let score=(E.revMoves(s.b,1).length-E.revMoves(s.b,0).length)*6;
  for(let i=0;i<64;i++)if(s.b[i]!=='.')
   score+=sign(+s.b[i])*(corners.has(i)?120:late?9:near.has(i)?-34:1);
  return score;
 }
 let total=0,bishops=0;
 const late=!/[qQ]/.test(s.chess.b);

 for(let i=0;i<128;i++){
  const p=s.chess.b[i],kind=p.toLowerCase();
  if(p==='.')continue;
  const side=p===kind?1:-1,x=i&7,y=i>>4;
  const center=7-Math.abs(3.5-x)-Math.abs(3.5-y);
  const advanced=side>0?y:7-y;
  if(kind==='b')bishops+=side;
  const position=kind==='p'?advanced*(late?12:6)+center*2:
   kind==='k'?(late?center*7:(advanced===0&&(x===2||x===6)?38:-center*4)):
   kind==='n'||kind==='b'?center*6:kind==='r'&&advanced===6?25:center;
  total+=side*(value[kind]+position);
 }
 return total+(Math.abs(bishops)>=2?Math.sign(bishops)*22:0);
}
function priority(g,s,a){
 if(gridDomain(g))return gridPriority(g,s,a);
 if(g==='reversi')return corners.has(a.i)?100:near.has(a.i)?-10:0;
 if(g==='kotak')return sign(s.turn)*evaluate(g,E.move(g,s,s.turn,2,a));
 const attacker=s.chess.b[a.f].toLowerCase();
 const victim=value[s.chess.b[a.t].toLowerCase()]||0;
 return (value[a.p]||0)*10+(victim?victim*10-value[attacker]:0)+
  (attacker==='k'&&Math.abs(a.f-a.t)===2?60:0);
}
function search(g,state,budget=240){
 const start=performance.now(),end=start+Math.max(10,Math.min(700,budget));
 const table=new Map(),expired=Symbol();
 let nodes=0,depth=0,best=moves(g,state)[0];
 if(!best||state.winner!==undefined)throw Error('No legal turn');
 // Extend captures and promotions briefly so a hanging queen does not look profitable.
 function tactical(s,alpha,beta,remaining){
  if(performance.now()>=end)throw expired;
  const stand=evaluate(g,s),max=s.turn===1;
  if(!remaining||s.winner!==undefined)return stand;
  const checked=E.chCheck(s.chess,s.chess.turn);
  let best=checked?(max?-Infinity:Infinity):stand;
  if(max)alpha=Math.max(alpha,best);else beta=Math.min(beta,best);
  if(alpha>=beta)return best;
  const next=moves(g,s).filter(a=>checked||a.p||s.chess.b[a.t]!=='.'||
   (s.chess.ep===a.t&&s.chess.b[a.f].toLowerCase()==='p'));
  for(const a of next.sort((a,b)=>priority(g,s,b)-priority(g,s,a))){
   nodes++;
   const v=tactical(E.move(g,s,s.turn,2,a),alpha,beta,remaining-1);
   if(max){best=Math.max(best,v);alpha=Math.max(alpha,best);}
   else{best=Math.min(best,v);beta=Math.min(beta,best);}
   if(alpha>=beta)break;
  }
  return best;
 }
 function solve(s,n,alpha,beta){
  if(performance.now()>=end)throw expired;
  nodes++;
  if(s.winner!==undefined)return {score:evaluate(g,s)};
  if(!n)return {score:g==='catur'&&depth>=1?tactical(s,alpha,beta,2):evaluate(g,s)};
  const key=s.turn+'|'+(g==='catur'?JSON.stringify(s.chess):g==='kotak'?s.edges.map(v=>v<0?'0':'1').join('')+s.boxes.join(','):s.b);
  const hit=table.get(key);
  if(hit?.depth>=n)return hit;
  const max=s.turn===1,lo=alpha,hi=beta;
  let score=max?-Infinity:Infinity,action;
  const ranked=[];
  for(const a of moves(g,s)){
   if(performance.now()>=end)throw expired;
   ranked.push({a,rank:JSON.stringify(a)===hit?.preferred?1e6:priority(g,s,a)});
  }
  for(const {a} of ranked.sort((a,b)=>b.rank-a.rank)){
   const child=gridDomain(g)?B.gridStep(s,a.i):E.move(g,s,s.turn,2,a);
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
