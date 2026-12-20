// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Games');
const origin='https://localhost/',files=new Set(fs.readdirSync(app));
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},locale:'id-ID'});
  await c.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   return url.origin+'/'===origin&&files.has(file)?r.fulfill({path:path.join(app,file)}):r.abort();
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message.slice(0,128)));p.on('dialog',evt=>evt.dismiss());
  p.setDefaultTimeout(6500);
  const shot=name=>p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  await p.goto(origin+'index.html');await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
  const l=p.frames().find(f=>f.url().includes('landing.html'));
  await l.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'demo',email:'demo@example.invalid'}});});
  await p.evaluate(()=>{
   window.xmsUid=()=> 'demo';
   window.xmsApi=async(m,k)=>k.includes('emailIndex/')?{uid:'demo',username:'Demo'}:null;
   setAuthUser({username:'Demo'});
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  await l.evaluate(()=>renderTampilanUser({username:'Demo'}));
  await p.evaluate(()=>XMS144.setMode('eco'));
  await p.waitForFunction(()=>document.documentElement.dataset.motion155==='eco'&&
   frameWindow('frame-landing').document.documentElement.dataset.motion155==='eco');
  const ids=Object.keys(require('../xms-room133.js').prefixes);
  assert.equal(ids.length,21);
  for(const id of ids){
   const name=['bingo75','multi'].includes(id)?id:'papan';
   await p.evaluate(async({id,name})=>{
    switchView(name);await xmsMuatFrame(name);
    if(name==='papan')frameWindow('frame-papan').xmsPapanPilih(id);
   },{id,name});
   const frame=p.frames().find(f=>f.url().includes(name+'.html'));
   const cover=frame.locator((name==='papan'?'#vMenu':'#home')+' .x142-cover');
   await cover.waitFor();
   assert(await cover.evaluate(async(img,id)=>{
    await img.decode();
    return img.src===XMSArt143['cover-'+id]&&img.naturalHeight===324&&img.clientWidth>0;
   },id),id);
   await shot('lobby-'+id);
  }
  await p.evaluate(()=>{switchView('landing');XMS134.aiBoard();});
  const boards=ids.filter(id=>!['bingo75','multi','kilat'].includes(id));
  for(const id of boards){
   await p.selectOption('#v134BotGame',id);await p.click('#v134BotStart');
   await p.waitForFunction(id=>document.getElementById('v134BotBoard').dataset.game142===id,id);
   assert(await p.locator('#v134BotBoard').evaluate(e=>e.childElementCount>0&&e.getBoundingClientRect().height>0),id);
   if(id==='ttt'){
    await p.locator('#v134BotBoard [data-i="4"]').click();
    await p.waitForFunction(()=>document.querySelectorAll('#aiHistory155 li').length===2);
    assert.equal(await p.locator('#v134BotBoard [data-i]').filter({hasText:'O'}).count(),1);
   }
   if(['c4','gomo'].includes(id)){
    await p.locator('#v134BotBoard [data-bot]').first().click();
    await p.waitForFunction(()=>!document.querySelector('#v134BotBoard').inert&&/[🔴⚪]/u.test(document.querySelector('#v134BotBoard').innerText));
   }
   if(['c4','gomo'].includes(id))assert.equal(await p.locator('#aiHistory155 li').count(),2);
   if(id==='kuis'||id==='emo'){
    for(let i=0;i<10;i++)await p.locator('#v134BotBoard [data-bot]').first().click();
    assert.match(await p.locator('#v134BotBoard [role=status]').innerText(),/Bot menang.*10 Bot/);
    assert.equal(await p.locator('#aiHistory155 li').count(),10);
   }
   if(id==='gambar'){
    await p.fill('#v134BotBoard input','rumah');
    await p.locator('#v134BotBoard [data-bot]').first().click();
    const box=await p.locator('#v135canvas').boundingBox();
    await p.mouse.move(box.x+box.width*.1,box.y+box.height*.4);
    await p.mouse.down();
    for(const [x,y] of [[.5,.08],[.9,.4],[.1,.4],[.1,.9],[.9,.9],[.9,.4]])await p.mouse.move(box.x+box.width*x,box.y+box.height*y,{steps:8});
    await p.mouse.up();
    await p.getByRole('button',{name:'Kirim gambar',exact:true}).click();
    await p.locator('#v134BotBoard').getByText(/Bot menebak rumah/).waitFor();
   }
   if(['catur','reversi'].includes(id)){
    for(const [width,height] of [[320,592],[360,640],[640,320],[844,390],[1024,768],[390,844]]){
     await p.setViewportSize({width,height});
     const layout=await p.locator('#v134BotBoard .ng-grid').first().evaluate(async grid=>{
      await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
      const host=grid.closest('.v134body'),h=host.getBoundingClientRect(),r=grid.getBoundingClientRect();
      return {bottom:Math.ceil(r.bottom-h.bottom),top:Math.ceil(h.top-r.top),
       overflow:host.scrollWidth-host.clientWidth,width:Math.round(r.width)};
     });
     console.log('Grid',id,width,height,JSON.stringify(layout));
     assert(layout.width>=198&&layout.bottom<=1&&layout.top<=1&&layout.overflow<=2,'Board clipped '+id+' '+width);
     if(width===320||width===640)await shot(id+'-'+width);
    }
   }
   await shot('ai-'+id);
  }
  for(const g of ['ludo','gaple','warna','kapal']){
   assert(await p.evaluate(async g=>{
    const s=XMS132.init(g,['A','B']);s.turn=1;
    if(g==='ludo')s.die=6;
    const options=XMS134.botActions(g,s,true);
    const state=XMSBot135.visibleState(g,s,options);
    const sessionId='test-'+g+'-'+Date.now();
    const worker=new Worker('xms-extreme155.js');
    try{
     const a=await new Promise((accept,reject)=>{
      const timer=setTimeout(()=>{worker.terminate();reject(Error('Worker protocol timeout'));},3000);
      worker.onmessage=e=>{
       const data=e.data;
       if(data.type==='ready')worker.postMessage({type:'move',sessionId,requestId:1,g,state,budget:200,difficulty:'extreme'});
       else if(data.type==='result'){clearTimeout(timer);accept(data.result.action);}
       else if(data.type==='error'){clearTimeout(timer);reject(Error(data.error?.message||'Worker protocol error'));}
      };
      worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'Worker error'));};
      worker.postMessage({type:'init',sessionId});
     });
     return !!XMS132.move(g,s,1,2,a);
    }finally{worker.terminate();}
   },g),g);
  }
  await p.evaluate(()=>XMS144.setMode('balanced'));
  await p.waitForFunction(()=>document.documentElement.dataset.motion155==='balanced'&&
   frameWindow('frame-landing').document.documentElement.dataset.motion155==='balanced');
  console.log('PASS Low across 21 lobbies, 18 boards and restoring Medium in the landing frame');
  console.log('PASS Tic Tac Toe, grid history and four legal worker decisions');
  assert.deepEqual(errors,[]);
  console.log('PASS 21 authenticated fixture lobbies and 18 bot starts. No multiplayer match result asserted.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
