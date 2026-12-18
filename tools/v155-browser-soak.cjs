// Headless local stress run. No real users, live transport or production endpoints.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const minutes=Number(process.argv[2]);
assert([1,30,60,180,1440].includes(minutes));
const root=path.resolve(__dirname,'../www'),files=new Map(fs.readdirSync(root).map(f=>[f,fs.readFileSync(path.join(root,f))]));
const mime={html:'text/html',css:'text/css',js:'application/javascript',webp:'image/webp',png:'image/png',svg:'image/svg+xml',json:'application/json'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const c=await browser.newContext({serviceWorkers:'block',viewport:{width:844,height:390}});
  await c.route('**/*',r=>{
   const u=new URL(r.request().url()),f=u.pathname.slice(1);
   return u.origin==='https://localhost'&&files.has(f)?r.fulfill({contentType:mime[f.split('.').at(-1)]||'application/octet-stream',body:files.get(f)}):r.abort();
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.name));p.on('crash',()=>errors.push('crash'));p.on('dialog',d=>d.dismiss());
  await p.goto('https://localhost/index.html');
  await p.locator('#splash').waitFor({state:'hidden',timeout:18000});
  await p.evaluate(require('./v155-account-fixture.cjs'));
  await p.waitForFunction(()=>XMSOnline.allowed());
  await p.evaluate(()=>{
   localStorage.setItem('xms_musik','OFF');localStorage.setItem('xms_suara','OFF');
   localStorage.setItem('slot155.battery','off');
  });
  const dev=await c.newCDPSession(p);await dev.send('Performance.enable');
  const start=performance.now();
  let spins=0,cycle=0,elapsed=0;
  do{
   const mode=['eco','balanced','auto'][cycle%3];
   const result=await Promise.race([p.evaluate(async mode=>{
    XMS144.setMode(mode);
    const frames=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
    let last=0,raf=0,plays=0,icon=null;
    const changes=[],positions=new Set();
    function frame(t){if(icon)positions.add(icon.getBoundingClientRect().top.toFixed(2));if(last)frames.push(t-last);last=t;raf=requestAnimationFrame(frame);}
    try{
     for(const {id} of XMSSlots.games){
      XMSSlots.open(id);
      const v=document.querySelector('#arcade155'),btn=v.querySelector('footer .gold');
      const deadline=performance.now()+3000;
      while(btn.disabled&&performance.now()<deadline)await wait(25);
      if(!v.open||btn.disabled)throw Error('Open failed');
      last=0;raf=requestAnimationFrame(frame);
      for(let i=0;i<10;i++){
       const before=(await XMSWallet.request()).wallet.seq,t=performance.now();
       if(i===0){positions.clear();icon=v.querySelector('.a-column .a-cell:first-child i');}
       btn.click();btn.click();
       while(btn.disabled&&performance.now()-t<4000)await wait(30);
       if(i===0){icon=null;changes.push(positions.size);}
       if(btn.disabled||!XMSOnline.allowed()||(await XMSWallet.request()).wallet.seq!==before+1)throw Error('Unexpected spin count');
       if(!v.querySelector('.a-status').textContent.includes('Hadiah'))throw Error('Result missing');
       plays++;await wait(420);
      }
      cancelAnimationFrame(raf);v.close();await wait(125);
      if(document.querySelector('#arcade155'))throw Error('Orphan board');
     }
    }finally{cancelAnimationFrame(raf);}
    frames.sort((a,b)=>a-b);
    const at=q=>Number(frames[Math.ceil(frames.length*q)-1].toFixed(2));
    return {plays,minPositions:Math.min(...changes),n:frames.length,p50:at(.5),p95:at(.95),max:at(1)};
   },mode),new Promise((_,reject)=>setTimeout(()=>reject(Error('Cycle stalled')),120000).unref())]);
   assert.equal(result.plays,50);assert(result.minPositions>=3,'Static reel');assert.deepEqual(errors,[]);spins+=result.plays;cycle++;
   const fields=(await dev.send('Performance.getMetrics')).metrics;
   const get=name=>fields.find(v=>v.name===name)?.value;
   elapsed=Math.floor((performance.now()-start)/1000);
   console.log(JSON.stringify({elapsed,complete:elapsed>=minutes*60,mode,cycle,spins,...result,heap:get('JSHeapUsedSize'),listeners:get('JSEventListeners'),nodes:get('Nodes'),taskSeconds:get('TaskDuration')}));
  }while(elapsed<minutes*60);
 }finally{await browser.close();}
})().catch(e=>{console.error(e.name,e.message.slice(0,160));process.exitCode=1;});
