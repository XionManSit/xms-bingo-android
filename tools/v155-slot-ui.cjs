// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Slot');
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
  let seq=0,balance=100,spins=0,drop=false;
  const entries=[];
  await p.route('**/xms-wallet155.js*',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(app,'xms-wallet155.js'),'utf8').replace('const endpoint=null',"const endpoint='https://localhost/api/slot155'")}));
  await p.route('https://localhost/api/slot155',async route=>{
   const q=route.request().postDataJSON();
   let json={wallet:{balance,seq,free:{}},entries};
   if(q.kind==='spin'){
    spins++;
    const S=require('../xms-spin155'),[c,h]=S.sizes[q.game],a=Array.from({length:c*h},(_,i)=>i%3+1);
    a.splice(0,5,1,1,1,2,3);
    const spin={game:q.game,remaining:0,...S.score(a,q.game)};
    const entry={actor:'demo',uid:'demo',kind:q.kind,id:q.id,seq:++seq,spin,after:balance,before:balance,delta:0,time:Date.now()};
    entries.unshift(entry);json={entry};
    if(drop){drop=false;return route.abort();}
   }
   if(q.kind==='reconcile')json={entry:entries.find(r=>r.id===q.id)};
   return route.fulfill({json,headers:{'access-control-allow-origin':'https://localhost'}});
  });
  await p.goto(origin+'index.html');
  await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
  const l=p.frames().find(f=>f.url().includes('landing.html'));
  await l.evaluate(()=>{firebase.appCheck=()=>({getToken:async()=>({token:'demo-proof'})});firebase.auth=()=>({currentUser:{uid:'demo',email:'demo@example.invalid'}});});
  await p.evaluate(()=>{
   window.xmsUid=()=> 'demo';
   window.xmsToken=async()=>({uid:'demo',token:'synthetic'});
   window.xmsApi=async(m,k)=>k.includes('emailIndex/')?{uid:'demo',username:'Demo'}:null;
   setAuthUser({username:'Demo'});
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  await l.evaluate(()=>renderTampilanUser({username:'Demo'}));
  assert.equal(await l.locator('.arena-game-grid .arena-game').count(),26);
  const play=p.getByRole('button',{name:'Spin · 10'}),v=p.locator('#arcade155');
  for(const [width,height] of [[640,320],[844,390],[1024,600],[360,800]]){
   await p.setViewportSize({width,height});
   for(const g of require('../xms-arcade155.js').games){
    await p.evaluate(id=>XMSSlots.open(id),g.id);
    await p.waitForFunction(()=>document.querySelector('#arcade155 footer .gold:enabled'));
    await play.click();
    await p.waitForFunction(()=>document.querySelector('#arcade155.won'));
    await p.waitForTimeout(350);
    const metrics=await v.evaluate(v=>{
     const dims=[...v.querySelectorAll('.a-cell,.a-glyph,button')].map(e=>e.getBoundingClientRect());
     return {width:innerWidth,height:innerHeight,cells:v.querySelectorAll('.a-cell').length,
      visible:dims.every(r=>r.width>3&&r.height>3&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1),
      edge:Math.round(v.querySelector(".a-glyph").getBoundingClientRect().width),overflow:v.scrollHeight>v.clientHeight+1||v.scrollWidth>v.clientWidth+1};
    });
    if(width===844||g.id==='dragon')await shot(g.id+'-'+width);
    assert.equal(metrics.width,width);assert.equal(metrics.height,height);assert.equal(metrics.cells,g.cols*g.h);
    assert(metrics.visible&&!metrics.overflow,JSON.stringify(metrics));
    if(g.id==='dragon')console.log(metrics);
    await p.evaluate(()=>XMS137.back());await v.waitFor({state:'detached'});
   }
  }
  assert.equal(spins,20);
  await p.evaluate(()=>XMSSlots.open('mega'));
  await p.waitForFunction(()=>document.querySelector('#arcade155 footer .gold:enabled'));
  drop=true;await play.click();
  await p.waitForFunction(()=>document.querySelector('.a-status')?.textContent.includes('riwayat'));
  await v.getByText('Cek',{exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('#arcade155 footer .gold:enabled'));
  assert.equal(spins,21);
  assert.equal(await p.evaluate(()=>localStorage.getItem('slot155.pending.demo')),null);
  await v.getByText('Auto ×5').click();await v.getByText('Stop',{exact:true}).click();
  await p.waitForTimeout(1500);assert.equal(spins,22);
  await c.setOffline(true);await v.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('PASS 26 catalog cards, 5 slots x 4 viewports, Back, response loss reconciliation, Auto Stop and disconnect');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
