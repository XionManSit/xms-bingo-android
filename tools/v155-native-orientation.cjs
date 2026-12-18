const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const presentation=require('./v155-presentation.cjs');
const metrics=require('./v155-frames.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const games=Object.keys(require('../xms-room133.js').prefixes);
assert.equal(games.length,21);
(async()=>{
 let target;
 for(let attempt=0;attempt<30;attempt++){
  try{
   const response=await fetch('http://127.0.0.1:9222/json/list',{signal:AbortSignal.timeout(2000)});
   if(response.ok){
    const targets=await response.json();
    target=targets.find(t=>t.type==='page'&&t.url.startsWith('https://localhost/')&&t.webSocketDebuggerUrl);
    if(target)break;
   }
  }catch(e){if(attempt===29)console.error('Last WebView target probe:',e.message);}
  await sleep(1000);
 }
 assert.ok(target?.webSocketDebuggerUrl,'No packaged WebView target after bounded readiness checks');
 const ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('CDP open timeout')),15000);ws.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});ws.addEventListener('error',()=>{clearTimeout(timer);reject(Error('CDP connection failed'));},{once:true});});
 let id=0;const pending=new Map(),errors=[],blocked=[],networkErrors=[];
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Fetch.requestPaused'){const p=m.params,url=p.request.url;const local=url.startsWith('https://localhost/')||url.startsWith('data:')||url.startsWith('blob:https://localhost/');if(!local)blocked.push(url);call(local?'Fetch.continueRequest':'Fetch.failRequest',local?{requestId:p.requestId}:{requestId:p.requestId,errorReason:'BlockedByClient'}).catch(e=>networkErrors.push(e.message));}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+(m.params.exceptionDetails.exception?.description||''));const cb=pending.get(m.id);if(cb){pending.delete(m.id);clearTimeout(cb.timer);m.error?cb.reject(Error(JSON.stringify(m.error))):cb.resolve(m.result);}});
 function call(method,params={}){return new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout '+method));},20000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});}
 async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 async function until(expression){for(let i=0;i<120;i++){try{if(await evaluate(expression))return;}catch(e){if(!/context|navigation/i.test(e.message))throw e;}await sleep(250);}throw Error('WebView condition timeout: '+expression);}
 try{
  await call('Page.enable');await call('Runtime.enable');
  // WebView navigator.onLine can report true on an emulator's virtual Ethernet.
  // Keep OS airplane mode and additionally deny every non-packaged network request.
  await call('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});

  await until("window.XMSOnline && window.XMSSlots && window.Capacitor?.Plugins?.XmsNative");
  assert.equal(await evaluate("XMSOnline.allowed()"),false);
  assert.equal(await evaluate("XMS145.embedded"),true);
  assert.equal(await evaluate("document.getElementById('frame-landing').contentDocument.querySelectorAll('.arena-game').length"),26);
  assert.equal(await evaluate("(()=>{try{XMSSlots.open('dragon')}catch{}return !!document.querySelector('#arcade155')})()"),false);
  assert.equal(await evaluate("(()=>{openPapan();XMS134.aiBoard();return !!document.querySelector('#v134BotBoard,#frame-papan[src]')})()"),false);
  console.log('PASS guest denial inside isolated WebView');
  for(const enable of [true,false]){
   await evaluate('Capacitor.Plugins.XmsNative.slotMode({enable:'+enable+'}).then(()=>true)');
   await until(enable?'innerWidth>innerHeight':'innerWidth<innerHeight');
   await sleep(900);
   const metrics=await evaluate('({width:innerWidth,height:innerHeight,ratio:devicePixelRatio})');
   const png=execFileSync('adb',['exec-out','screencap','-p'],{maxBuffer:16000000});
   const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
   assert.ok(width>0&&height>0&&png.length>4000);
   assert.equal(width>height,enable);
   assert.equal(metrics.width>metrics.height,enable);
   fs.writeFileSync('dist/'+(enable?'landscape':'portrait')+'.png',png);
   // Dismiss the emulator first-use immersive prompt observed at 640x320.
   if(enable&&width===640&&height===320){execFileSync('adb',['shell','input','tap','510','190']);await sleep(850);}
   console.log('PASS XmsNative.slotMode',enable,metrics,'screenshot',width,height);
  }
  assert.equal(await evaluate("!!(XMSSlots.practice||XMSSlots.choose||frameWindow('frame-landing').document.querySelector('.practice155'))"),false);
  await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:false,latency:1,downloadThroughput:-1,uploadThroughput:-1});
  if(process.argv.includes('--soak')){
   await evaluate('('+require('./v155-account-fixture.cjs').toString()+')(40)');
   await until('XMSOnline.allowed()');
   await require('./v155-android-soak.cjs').run({call,evaluate,until,sleep,errors,networkErrors});
   return;
  }
  await evaluate('('+require('./v155-account-fixture.cjs').toString()+')()');
  await until('XMSOnline.allowed()');
  for(const g of require('../xms-arcade155.js').games){
   await evaluate('XMSSlots.open("'+g.id+'");true');
   await until("innerWidth>innerHeight&&!!document.querySelector('#arcade155[data-mode=account] .gold:enabled')");
   await sleep(650);
   assert.equal(await evaluate("document.querySelectorAll('.a-cell:not(.inactive)').length"),15);
   assert.equal(await evaluate("document.querySelectorAll('.a-cell').length"),g.cols*g.h);
   assert(await evaluate("Array.from(document.querySelectorAll('.a-cell')).every(e=>Math.abs(e.clientHeight-e.clientWidth)<=1&&e.clientWidth>15)"));
   assert.equal(await evaluate("new Set(Array.from(document.querySelectorAll('.a-cell i'),n=>n.dataset.tile)).size"),10);
   assert(await evaluate("(async()=>{for(const suffix of ['','-natural']){const img=new Image();img.src='arc-"+g.id+"'+suffix+'.webp';await img.decode();if(img.naturalWidth!==1280||img.naturalHeight!==256)return false;}return true;})()"));
   capture('catalog-'+g.id,true);
   await evaluate("document.querySelector('#arcade155 .gold').click();true");
   await until("document.querySelector('.a-status')?.textContent.includes('Hadiah')");
   assert.equal(await evaluate("XMSOnline.allowed()"),true);
   await evaluate('XMS137.back().then(()=>true)');
   await until("innerWidth<innerHeight&&!document.querySelector('#arcade155')");
   console.log('PASS synthetic account',g.id,g.cols*g.h);
  }
  // Synthetic geometry is injected via CDP only. The shipped RNG has no test flag.
  // Exercise 3 Scatter, a real free round, closing and resuming, and the exit transition.
  await evaluate(`(()=>{
   window.qaMusic=0;window.qaRaw=OscillatorNode.prototype.start;
   OscillatorNode.prototype.start=function(...a){qaMusic++;return qaRaw.apply(this,a);};
   XMS144.setMode('balanced');localStorage.setItem('xms_suara','ON');localStorage.setItem('slot155.music','20');
   window.qaClick=trigger=>{
    const id=document.querySelector('#arcade155').dataset.game,[x,y]=XMSSpin.sizes[id];
    const a=Array(x*y).fill(4),head=trigger?[4,4,4,1,2]:[1,1,1,2,3];
    XMSSpin.tracks(id).flat().forEach((p,i)=>a[p]=head[i]??i%3+1);
    qaNext=XMSSpin.score(a,id);
    document.querySelector('#arcade155 footer button.gold').click();return true;
   };return true;
  })()`);
  for(const g of require('../xms-arcade155.js').games){
   const open='XMSSlots.open("'+g.id+'");true',ready="innerWidth>innerHeight&&!!document.querySelector('#arcade155 footer .gold:enabled')";
   await evaluate("qaMusic=0;"+open);
   await until(ready);
   await evaluate('qaClick(true)');
   await until("!!document.querySelector('#arcade155 .a-cross[data-direction=in]')");
   await until(ready);await sleep(350);
   assert.equal(await evaluate("document.querySelector('#arcade155').dataset.world"),'bonus');
   assert(await evaluate("getComputedStyle(document.querySelector('.a-sky')).backgroundImage.includes('arc-"+g.id+"-bonus.webp')"));
   assert(await evaluate("qaMusic>0"));
   capture('bonus-'+g.id,true);
   await evaluate('qaClick(false)');await until(ready);
   await evaluate('XMS137.back().then(()=>true)');await until("innerWidth<innerHeight&&!document.querySelector('#arcade155')");
   await evaluate(open);await until(ready);
   assert(await evaluate("document.querySelector('#arcade155 header small').textContent.includes('Free 2')"));
   await evaluate('qaClick(false)');await until(ready);
   await evaluate('qaClick(false)');
   await until("!!document.querySelector('#arcade155 .a-cross[data-direction=out]')");
   await until(ready);
   assert.equal(await evaluate("document.querySelector('#arcade155').dataset.world"),'main');
   assert(await evaluate("document.querySelector('.a-summary').textContent.includes('3 Free Spin · Hadiah 30')"));
   console.log('PASS bonus',g.id,'two transitions, audio events, restored Free 2, 3 × 10');
   await evaluate('XMS137.back().then(()=>true)');await until("innerWidth<innerHeight&&!document.querySelector('#arcade155')");
  }
  await evaluate("OscillatorNode.prototype.start=qaRaw;XMS144.setMode('auto');true");
  // SurfaceFlinger can still show the preceding game after the DOM is ready.
  // Wait for layout and composition, then reject repeated frames across titles.
  const screens=new Set();
  async function gameScreen(name){
   await evaluate('(async()=>{await document.fonts.ready;for(let i=0;i<3;i++)await new Promise(ok=>requestAnimationFrame(ok));return true;})()');
   for(let attempt=0;attempt<4;attempt++){
    await sleep(510+attempt*220);
    const png=capture(name,false);
    const hash=require('node:crypto').createHash('sha256').update(png).digest('hex');
    if(!screens.has(hash)){screens.add(hash);return;}
    console.log('Waiting for a fresh Android frame',name,attempt+1);
   }
   throw Error('Stale Android screenshot '+name);
  }
  function capture(name,landscape){
   const png=execFileSync('adb',['exec-out','screencap','-p'],{maxBuffer:16000000});
   assert.ok(png.length>4000);assert.equal(png.readUInt32BE(16)>png.readUInt32BE(20),landscape);
   fs.writeFileSync('dist/'+name+'.png',png);return png;
  }
  for(const g of require('../xms-arcade155.js').games){
   await evaluate('XMSSlots.open("'+g.id+'");true');
   await until("innerWidth>innerHeight&&!!document.querySelector('#arcade155 footer .gold:enabled')");
   await evaluate("document.querySelector('#arcade155 footer .gold').click();true");
   await until("!!document.querySelector('#arcade155.won')");
   await sleep(800);
   const metrics=await evaluate(`(()=>{
    const v=document.querySelector('#arcade155'),cells=[...v.querySelectorAll('.a-cell')];
    const rects=[...v.querySelectorAll('.a-cell,.a-glyph,button')].map(e=>e.getBoundingClientRect());
    return {width:innerWidth,height:innerHeight,cells:cells.length,
     minWidth:Math.min(...rects.map(r=>r.width)),minHeight:Math.min(...rects.map(r=>r.height)),
     visible:rects.every(r=>r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1),
     overflow:v.scrollHeight>v.clientHeight+1||v.scrollWidth>v.clientWidth+1};
   })()`);
   console.log('Synthetic slot',g.id,JSON.stringify(metrics));
   capture('slot-'+g.id,true);
   assert.equal(metrics.cells,g.cols*g.h);
   assert(metrics.minWidth>4&&metrics.minHeight>4&&metrics.visible&&!metrics.overflow);
   await evaluate('XMS137.back().then(()=>true)');
   await until("innerWidth<innerHeight&&!document.querySelector('#arcade155')");
  }
  const flags=await evaluate('Capacitor.Plugins.XmsNative.resourcePressure()');
  for(const key of ['saver','lowBattery','hot','lowMemory'])assert.equal(typeof flags[key],'boolean');
  console.log('PASS native power and thermal flags',JSON.stringify(flags));
  // Do not mix emulator capture/rotation overhead into WebView frame intervals.
  // Snapshot cumulative counters without resetting Android's mixed-run report.
  function frameStats(){
   return metrics.parse(execFileSync('adb',['shell','dumpsys','gfxinfo','io.github.xionmansit.twa.test','framestats'],{encoding:'utf8',maxBuffer:4*1024*1024}));
  }
  for(const mode of ['eco','auto']){
   await evaluate("XMS144.setMode('"+mode+"');XMSSlots.open('mega');true");
   await until("innerWidth>innerHeight&&!!document.querySelector('#arcade155 footer .gold:enabled')");
   await sleep(550);
   const before=frameStats();
   const started=presentation.begin();
   let sample,layers;
   try{
    sample=await evaluate(`(async()=>{
    const v=document.querySelector('#arcade155'),btn=v.querySelector('footer .gold');
    const frames=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
    const initial=(await XMSWallet.request()).wallet.seq;
    const reel=v.querySelector('.a-column .a-cell:first-child i'),positions=new Set();
    let last,raf,measure=false;
    function tick(t){
     if(last)frames.push(t-last);
     if(measure)positions.add(reel.getBoundingClientRect().top.toFixed(2));
     last=t;raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
    try{
     for(let i=0;i<4;i++){
      measure=i===0;btn.click();btn.click();
      const start=performance.now();
      while(btn.disabled&&performance.now()-start<2500)await wait(50);
      measure=false;if(btn.disabled)throw Error('Spin timeout');
      await wait(500);
     }
    }finally{cancelAnimationFrame(raf);}
    frames.sort((a,b)=>a-b);
    const at=q=>Math.round(frames[Math.floor(frames.length*q)]*10)/10;
    return {mode:v.dataset.detail,positions:positions.size,frames:frames.length,spins:(await XMSWallet.request()).wallet.seq-initial,
     p50:at(.5),p95:at(.95),max:at(.999),fps:Math.round(1000*frames.length/frames.reduce((a,b)=>a+b,0))};
   })()`);
   }finally{layers=presentation.end(started);}
   sample.presented=layers.length?layers:'unavailable';
   const after=frameStats();
   Object.assign(sample,metrics.delta(before,after));
   console.log('Frame sample',mode,JSON.stringify(sample));
   assert(sample.positions>=3,'Reels did not move during the first spin');
   assert.equal(sample.spins,4);assert(sample.frames>0);
   if(mode==='eco')assert.equal(sample.mode,'eco');
   await evaluate('XMS137.back().then(()=>true)');await until("innerWidth<innerHeight&&!document.querySelector('#arcade155')");
  }
  await evaluate('XMS134.aiBoard();true');
  await until("document.querySelectorAll('#v134BotGame option').length===18");
  for(const id of games.filter(id=>!['kilat','multi','bingo75'].includes(id))){
   await evaluate("document.querySelector('#v134BotGame').value='"+id+"';document.querySelector('#v134BotStart').click();true");
   await until("document.querySelector('#v134BotBoard')?.dataset.game142==='"+id+"'");
   if(id==='ttt'){
    await evaluate("document.querySelector('#v134BotBoard [data-i=\"4\"]').click();true");
    await until("document.querySelectorAll('#aiHistory155 li').length===2");
   }
   if(id==='reversi'){
    await evaluate("xmsGame132Action({type:'rev',i:19}).then(()=>true)");
    await until("document.querySelectorAll('#aiHistory155 li').length>=2");
   }
   if(id==='catur'||id==='reversi'){
    const grid=await evaluate(`(()=>{
     const b=document.querySelector('#v134BotBoard .ng-grid'),h=b.closest('.v134body').getBoundingClientRect(),r=b.getBoundingClientRect();
     return {top:r.top-h.top,bottom:h.bottom-r.bottom,width:r.width};
    })()`);
    console.log('Grid in viewport',id,JSON.stringify(grid));
    assert(grid.top>=-1&&grid.bottom>=-1&&grid.width>=198);
   }
   await gameScreen('ai-'+id);
  }
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await until("!XMSOnline.allowed()&&!document.querySelector('#v134BotBoard')");
  await call('Network.emulateNetworkConditions',{offline:false,latency:1,downloadThroughput:-1,uploadThroughput:-1});
  await until('XMSOnline.allowed()');
  assert.equal(await evaluate("!!document.querySelector('#arcade155,#v134BotBoard')"),false);
  console.log('PASS 18 AI boards, two worker turns, disconnect, authorized reconnect without autoplay');
  for(const id of games){
   const page=['bingo75','multi'].includes(id)?id:'papan';
   await evaluate(`(async()=>{
    switchView('${page}');await xmsMuatFrame('${page}');
    const f=frameWindow('frame-${page}');
    if('${page}'==='papan')f.xmsPapanPilih('${id}');
    return true;
   })()`);
   const selector=(page==='papan'?'#vMenu':'#home')+' .x142-cover';
   await until(`(()=>{const f=frameWindow('frame-${page}'),img=f?.document.querySelector('${selector}');return img?.naturalHeight===324&&img.clientWidth>0&&img.src===f.XMSArt143['cover-${id}'];})()`);
   await gameScreen('lobby-'+id);
  }
  assert.equal(screens.size,39);
  // Supply the RTDB policy only in this isolated WebView test.
  assert.equal(await evaluate(`(async()=>{
   const api=window.xmsApi;
   window.qaMin=15502;
   window.xmsApi=(m,k,...args)=>k==='/xms155/update.json'?Promise.resolve({minCode:qaMin}):api(m,k,...args);
   return XMSOnline.check();
  })()`),false);
  await until("!XMSOnline.allowed()&&document.querySelector('#force155')?.open&&innerHeight>innerWidth");
  await sleep(450);capture('force-update',false);
  assert.equal(await evaluate('window.qaMin=0;XMSOnline.check()'),true);
  await until("XMSOnline.allowed()&&!document.querySelector('#force155')");
  console.log('PASS native WebView Force Update lock and admin rollback');
  console.log('PASS 39 distinct Android captures, 18 bot boards and 21 lobbies');
  console.log('PASS 5 synthetic slot screens, Back, and 21 lobby covers. No live multiplayer or official balance tested.');
  assert.deepEqual(networkErrors,[]);assert.deepEqual(errors,[]);
 }finally{ws.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
