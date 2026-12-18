// Measure actual on-screen positions while the server reply is held back.
// A fast requestAnimationFrame loop alone is insufficient.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../www'),files=new Set(fs.readdirSync(root));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const c=await browser.newContext({serviceWorkers:'block',viewport:{width:640,height:320}});
  await c.route('**/*',r=>{
   const u=new URL(r.request().url()),f=u.pathname.slice(1);
   return u.origin==='https://localhost'&&files.has(f)?r.fulfill({path:path.join(root,f)}):r.abort();
  });
  const p=await c.newPage();p.setDefaultTimeout(9000);
  const errors=[];p.on('pageerror',e=>errors.push(e.name));
  await p.goto('https://localhost/index.html');await p.locator('#splash').waitFor({state:'hidden',timeout:18000});
  await p.evaluate(require('./v155-account-fixture.cjs'));
  await p.waitForFunction(()=>XMSOnline.allowed());
  await p.evaluate(()=>{
   const change=XMSWallet.change;
   XMSWallet.change=async q=>{await new Promise(r=>setTimeout(r,1050));return change(q);};
   localStorage.setItem('xms_suara','OFF');localStorage.setItem('xms_musik','OFF');
  });
  for(const mode of ['eco','balanced','ultra','off']){
   await p.emulateMedia({reducedMotion:mode==='off'?'reduce':'no-preference'});
   const counts=[];
   for(const id of ['dragon','pharaoh','golden','double','mega']){
    await p.evaluate(({id,mode})=>{XMS144.setMode(mode==='off'?'auto':mode);XMSSlots.open(id);},{id,mode});
    await p.waitForFunction(()=>document.querySelector('#arcade155 footer .gold:enabled'));
    await p.waitForTimeout(520);
    const result=await p.evaluate(async()=>{
     const v=document.querySelector('#arcade155'),btn=v.querySelector('footer .gold');
     const icons=Array.from(v.querySelectorAll('.a-column .a-cell:first-child i'));
     const positions=icons.map(()=>new Set());
     btn.click();btn.click();
     const lowLayers=v.querySelector('.a-board').getAnimations({subtree:true}).filter(a=>a.animationName==='slotLow155').length;
     const start=performance.now();
     while(performance.now()-start<475){
      await new Promise(requestAnimationFrame);
      icons.forEach((icon,i)=>positions[i].add(icon.getBoundingClientRect().top.toFixed(2)));
     }
     const late=new Set();
     while(performance.now()-start<910){
      await new Promise(requestAnimationFrame);
      if(performance.now()-start>570)late.add(icons[0].getBoundingClientRect().top.toFixed(2));
     }
     return {late:late.size,mode:v.dataset.detail,lowLayers,counts:positions.map(v=>v.size),pending:btn.disabled};
    });
    assert.equal(result.mode,mode);assert.equal(result.lowLayers,mode==='eco'?1:0);assert(result.pending);assert(result.counts.length>=5);
    assert(mode==='off'?result.late===1:result.late>=3,'Late '+mode+' reel positions: '+result.late);
    counts.push(...result.counts);
    await p.waitForFunction(()=>document.querySelector('#arcade155 .a-status')?.textContent.includes('Hadiah'));
    await p.evaluate(()=>document.querySelector('#arcade155').close());
    await p.locator('#arcade155').waitFor({state:'detached'});
   }
   console.log('Positions',mode,'columns',counts.length,'min',Math.min(...counts),'max',Math.max(...counts));
   assert(counts.every(n=>mode==='off'?n===1:n>=3));
  }
  assert.equal(await p.evaluate(async()=>(await XMSWallet.request()).wallet.seq),20);
  assert.deepEqual(errors,[]);
  console.log('PASS 20 delayed replies, double clicks, position changes and reduced motion');
 }finally{await browser.close();}
})().catch(e=>{console.error(e.name,e.message.slice(0,130));process.exitCode=1;});
