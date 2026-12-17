// Local CPU and allocation sample only. No network or player data.
const {search}=require('../xms-extreme155.js'),E=require('../xms-game132.js');
const {draw,sizes}=require('../functions/xms-spin155');
const {randomInt}=require('node:crypto'),games=Object.keys(sizes);
const assert=require('node:assert/strict');
const start=performance.now(),minutes=Number(process.argv[2]||30);
assert([30,60,180,1440].includes(minutes));
let state=E.init('reversi',['A','B']),rounds=0,count=0,peak=0,maxSearch=0,sum=0;
const timer=setInterval(()=>{
 for(let j=0;j<100;j++){
  const r=draw(games[j%games.length],randomInt);
  assert(r.prize>=0&&r.prize<=200);
 }
 const result=search('reversi',state,30);
 maxSearch=Math.max(maxSearch,result.ms);
 state=E.move('reversi',state,state.turn,2,result.action);
 if(state.winner!==undefined){state=E.init('reversi',['A','B']);rounds++;}
 const rss=process.memoryUsage().rss;peak=Math.max(peak,rss);count++;sum+=rss;
 const elapsed=Math.floor((performance.now()-start)/1000),complete=elapsed>=minutes*60;
 if(count%60===0||complete)console.log(JSON.stringify({elapsed,complete,rounds,count,drawsPerGame:count*100/games.length,meanRss:Math.round(sum/count),peak,maxSearch,memory:process.memoryUsage(),cpu:process.cpuUsage()}));
 if(complete)clearInterval(timer);
},1000);
