'use strict';
// Debug WebView only. The caller has already checked guest denial, isolated
// networking, synthetic Auth and a local ledger. Never embed this file in www.
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const presentation=require('./v155-presentation.cjs'),metrics=require('./v155-frames.cjs');
const pkg='io.github.xionmansit.twa.test';
const adb=(...args)=>execFileSync('adb',['shell',...args],{encoding:'utf8',maxBuffer:4*1024*1024,timeout:8000});
const stats=()=>metrics.parse(adb('dumpsys','gfxinfo',pkg,'framestats'));
function resources(){
 const mem=adb('dumpsys','meminfo',pkg);
 const pss=Number(/TOTAL PSS:\s*(\d+)/.exec(mem)?.[1]);
 assert(pss>0,'Missing process memory');
 const rss=Number(/TOTAL RSS:\s*(\d+)/.exec(mem)?.[1]);
 let cpu=null;
 try{
  const line=adb('dumpsys','cpuinfo').split('\n').find(s=>s.includes('/'+pkg+':'));
  const value=parseFloat(line);if(Number.isFinite(value))cpu=value;
 }catch{}
 return {pssKiB:pss,rssKiB:rss||null,appCpu:cpu};
}
async function batch(){
 const v=document.querySelector('#arcade155'),button=v.querySelector('footer .gold');
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const cell=v.querySelector('.a-column .a-cell:first-child i');
 const start=(await XMSWallet.request()).wallet.seq;
 let frame,last=0;
 const gaps=[],counts=[];
 for(let spin=0;spin<4;spin++){
  if(!XMSOnline.allowed()||button.disabled||document.hidden)throw Error('Session or foreground lost');
  const positions=new Set(),ts=performance.now();
  last=0;
  function tick(t){
   if(last)gaps.push(t-last);
   last=t;positions.add(cell.getBoundingClientRect().top.toFixed(2));frame=requestAnimationFrame(tick);
  }
  try{
   frame=requestAnimationFrame(tick);
   button.click();button.click();
   while(button.disabled&&performance.now()-ts<3800)await delay(40);
  }finally{cancelAnimationFrame(frame);}
  if(!v.open||button.disabled||!v.querySelector('.a-status').textContent.includes('Hadiah')||
    (await XMSWallet.request()).wallet.seq!==start+spin+1)throw Error('Spin result or sequence mismatch');
  counts.push(positions.size);
  if(spin<3)await delay(450);
 }
 gaps.sort((a,b)=>a-b);
 const q=f=>Number(gaps[Math.ceil(gaps.length*f)-1].toFixed(1));
 return {seq:start+4,detail:v.dataset.detail,minPositions:Math.min(...counts),rafP50:q(.5),rafP95:q(.95),rafMax:q(1)};
}
async function run({call,evaluate,until,sleep,errors,networkErrors}){
 const titles=['dragon','pharaoh','golden','double','mega'],modes=['eco','auto','balanced'];
 await call('Performance.enable');
 await evaluate(`(()=>{
  const original=XMSWallet.change;
  XMSWallet.change=async q=>{await new Promise(r=>setTimeout(r,1600));return original(q);};
  localStorage.setItem('xms_suara','OFF');localStorage.setItem('xms_musik','OFF');
  return true;
 })()`);
 const start=performance.now();
 let cycle=0,elapsed=0,total=0;
 do{
  const game=titles[cycle%titles.length],mode=modes[cycle%modes.length];
  await evaluate(`XMS144.setMode('${mode}');XMSSlots.open('${game}');true`);
  await until("innerWidth>innerHeight&&!!document.querySelector('#arcade155 footer .gold:enabled')");
  await sleep(650);
  // Three bounded batches per visit. More than 55 seconds across visits
  // exercises session renewal without a timer, listener or network per frame.
  const before=stats(),enabled=presentation.begin();
  const batches=[];let layers;
  try{
   for(let n=0;n<3;n++){
    const sample=await evaluate('('+batch.toString()+')()');
    assert(sample.minPositions>=3,'Static reel');
    total+=4;assert.equal(sample.seq,total);
    batches.push(sample);await sleep(500);
   }
  }finally{layers=presentation.end(enabled);}
  const android=metrics.delta(before,stats());
  await evaluate('XMS137.back().then(()=>true)');
  await until("innerWidth<innerHeight&&!document.querySelector('#arcade155')");
  assert.equal(errors.length,0,'Uncaught WebView error');assert.equal(networkErrors.length,0,'Network interception error');
  const perf=(await call('Performance.getMetrics')).metrics;
  const metric=name=>perf.find(v=>v.name===name)?.value;
  elapsed=Math.floor((performance.now()-start)/1000);
  console.log(JSON.stringify({cycle:++cycle,elapsed,complete:elapsed>=10800,game,mode,total,batches,
   presented:layers,android,...resources(),heap:metric('JSHeapUsedSize'),listeners:metric('JSEventListeners'),nodes:metric('Nodes')}));
 }while(elapsed<10800);
 assert(cycle>=15);
 console.log('PASS Android 180 minutes, every confirmed spin once, foreground and cleanup');
}
module.exports={batch,run};
