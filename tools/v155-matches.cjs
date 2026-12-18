// Local WebView assets, authenticated test fixture. Leave game rules, timers,
// worker replies, hidden information and random sources intact.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),files=new Set(fs.readdirSync(app));
const out=path.resolve(process.argv[2]||'qa-v155','FullAI');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},locale:'id-ID'});
  await c.route('**/*',r=>{
   const u=new URL(r.request().url()),f=u.pathname.slice(1);
   return u.origin==='https://localhost'&&files.has(f)?r.fulfill({path:path.join(app,f)}):r.abort();
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.name));p.on('dialog',d=>d.dismiss());
  await p.goto('https://localhost/index.html');await p.locator('#splash').waitFor({state:'hidden',timeout:17000});
  await p.evaluate(require('./v155-account-fixture.cjs'));
  await p.waitForFunction(()=>XMSOnline.allowed());
  const ids=await p.evaluate(()=>{
   XMS144.setMode('eco');XMS134.aiBoard();
   const original=XMS132.render,worker=Worker;
   window.live=0;window.responses=[];
   window.Worker=class extends worker{
    constructor(...args){
     super(...args);this.running=true;window.live++;
     this.addEventListener('message',()=>responses.push(performance.now()-this.start));
    }
    postMessage(...args){this.start=performance.now();super.postMessage(...args);}
    terminate(){if(this.running){this.running=false;window.live--;}super.terminate();}
   };
   XMS132.render=(el,g,state,...rest)=>{
    // Use only the list of legal actions for the human seat, never a hidden hand or fleet.
    window.actionList=state.turn===0&&state.winner===undefined?XMS134.botActions(g,state,true):null;
    return original(el,g,state,...rest);
   };
   return Array.from(document.querySelector('#v134BotGame').options,o=>o.value);
  });
  const args=process.argv.slice(3);
  const v156=args.includes('--v156');
  if(v156){
   const {catalog}=require('../functions/catalog156');
   assert.deepEqual([...ids].sort(),catalog.filter(game=>game.category==='board').map(game=>game.id).sort());
   assert.equal(await p.locator('#v156Difficulty').inputValue(),'extreme');
  }else assert.equal(ids.length,18);
  const only=args.filter(arg=>arg!=='--v156');assert(only.every(g=>ids.includes(g)));
  let total=0;
  for(const g of ids.filter(g=>!only.length||only.includes(g))){
   const start=performance.now();
   await p.evaluate(()=>{window.actionList=null;responses.length=0;});
   await p.selectOption('#v134BotGame',g);await p.click('#v134BotStart');
   const result=await p.evaluate(async g=>{
    const board=document.querySelector('#v134BotBoard');
    const info=document.querySelector('#v134BotInfo');
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const words=['RUMAH','KURSI','JERUK','PINTU','BULAN','LAMPU'];
    let moves=0,progress=performance.now();
    for(;;){
     if(!XMSOnline.allowed())throw Error('Session lost '+g);
     const text=info.textContent+' '+(board.querySelector('[role=status]')?.textContent||'');
     if(/(menang|seri)/i.test(text)){
      const a=[...responses].sort((a,b)=>a-b);
      return {moves,result:/seri/i.test(text)?'draw':/Bot menang/i.test(text)?'bot':'human',workerReplies:a.length,
       p95ms:a.length?Math.round(a[Math.ceil(a.length*.95)-1]):null,maxms:a.length?Math.round(a.at(-1)):null,active:window.live};
     }
     if(moves>700||performance.now()-progress>8000)throw Error('Stalled '+g+' at action '+moves);
     if(board.inert){await wait(40);continue;}
     if(window.actionList){
      const options=window.actionList;window.actionList=null;
      if(!options.length)throw Error('No move '+g);
      await xmsGame132Action(options[moves%options.length]);
     }else if(g==='ttt'||g==='suit'){
      const options=board.querySelectorAll('button[data-i]:enabled');
      if(!options.length){await wait(35);continue;}
      options[moves%options.length].click();
     }else{
      const options=[...board.querySelectorAll('[data-bot]:enabled')];
      if(!options.length){await wait(35);continue;}
      const input=board.querySelector('input');
      if(g==='kata')input.value=words[moves];
      if(g==='tebak')input.value=Math.floor((+input.min + +input.max)/2);
      if(g==='gambar'){
       if(input)input.value='rumah';
       else{
        const cv=board.querySelector('canvas'),rect=cv.getBoundingClientRect();
        const pt=(type,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:rect.x+x*rect.width,clientY:rect.y+y*rect.height}));
        pt('pointerdown',.1,.4);pt('pointermove',.5,.1);pt('pointermove',.9,.4);pt('pointerup',.9,.4);
       }
      }
      options[0].click();
     }
     moves++;progress=performance.now();await wait(45);
    }
   },g);
   assert.equal(result.active,0);assert(result.moves>0);
   await p.screenshot({path:path.join(out,g+'.png'),animations:'disabled'});
   console.log(JSON.stringify({g,...result,durationMs:Math.round(performance.now()-start)}));total++;
  }
  assert.deepEqual(errors,[]);console.log('PASS',total,'complete browser AI matches, no page errors or active workers at finish');
 }finally{await b.close();}
})().catch(e=>{console.error(e.name,e.message.slice(0,190));process.exitCode=1;});
