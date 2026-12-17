// Additional cross-frame checks and a bounded local performance sample.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Shell');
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
  await p.goto(origin+'index.html');
  await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
  const landing=p.frames().find(f=>f.url().includes('landing.html'));assert(landing);
  await landing.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'u-test',email:'nara@example.invalid'}});});
  await p.evaluate(()=>{
   Object.assign(window,{getAuthUser:()=>({username:'Nara'}),xmsUid:()=> 'u-test',writes:[],
    xmsApi:async(m,key,data)=>{
     if(m!=='GET'){writes.push([m,key]);return;}
     if(key.includes('emailIndex/'))return {uid:'u-test',username:'Nara'};
     if(key.startsWith('/statistik.json')){window.rankQuery=key;return {};}
     if(key.startsWith('/statistik/'))return {main:12,menang:9};
     if(key.startsWith('/xms138/chat.json'))return {a:{time:Date.now(),name:'Aria',text:'Ayo coba tantangan baru!'}};
     if(key.startsWith('/xms155/balances/'))return {balance:15};
     return null;
    }});
  });
  await p.evaluate(async()=>{
   await XMSOnline.changed();
   XMSWallet.request=async()=>({wallet:{balance:100,seq:0,free:{}},entries:[]});
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  await landing.evaluate(()=>renderTampilanUser({username:'Nara'}));
  const tab=k=>landing.locator('.arena-nav button[data-tab='+k+']').click();
  const back=async()=>{await p.evaluate(()=>XMS137.back());await p.waitForTimeout(140);};
  await landing.locator('.u-home .lux-chat').first().waitFor();
  await shot('Beranda');
  await landing.locator('.u-home button').first().click();
  await landing.locator('.u-screen .lux-chat').waitFor();
  await landing.getByText('Segarkan',{exact:true}).click();
  await landing.getByText('Hapus pesan',{exact:true}).click();
  await landing.locator('dialog.u-dialog[open]').waitFor();
  await back();await landing.locator('dialog.u-dialog').waitFor({state:'detached'});
  await back();await landing.locator('[data-arena-tab=home]').waitFor();
  await tab('profile');
  for(const label of ['Anggrek','Samudra','Emas'])await landing.getByText(label,{exact:true}).click();
  await landing.getByText('QR ID',{exact:true}).click();await landing.locator('.u-qr').evaluate(im=>im.decode());await shot('Kartu-QR');
  await back();await landing.getByText('Kembalikan',{exact:true}).click();
  await landing.getByLabel('Jumlah poin').fill('1');await landing.getByText('Tinjau',{exact:true}).click();
  await landing.locator('dialog.u-dialog[open]').nth(1).waitFor();
  await back();assert.equal(await landing.locator('dialog.u-dialog[open]').count(),1);
  await back();assert.equal(await landing.locator('dialog.u-dialog[open]').count(),0);
  await tab('games');await landing.locator('.lux-categories').getByText('Slot',{exact:true}).click();
  await landing.locator('.u-arcade button').first().scrollIntoViewIfNeeded();await shot('Katalog-arcade');
  for(const g of require('../xms-arcade155.js').games){
   await landing.locator('.u-arcade[data-game='+g.id+'] button').click();
   await p.locator('.u-game[data-game='+g.id+']').waitFor();
   await p.getByText('Aturan',{exact:true}).click();
   await p.locator('.u-dialog[open]').waitFor();
   if(g.id==='golden')await shot('Aturan');
   await back();assert.equal(await p.locator('.u-game[open]').count(),1);
   await back();await p.locator('.u-game').waitFor({state:'detached'});
  }
  await back();await landing.locator('[data-arena-tab=home]').waitFor();
  await tab('rank');await landing.locator('.u-screen .u-title').waitFor();
  await back();
  assert.equal(await p.evaluate(()=>window.rankQuery),'/statistik.json?orderBy=%22menang%22&limitToLast=50');
  assert.equal(await landing.locator('.v134entry .a-pick').count(),0);
  assert.equal(await p.locator('[href*=offline]').count(),0);
  console.log('Mock writes',JSON.stringify(await p.evaluate(()=>writes)));assert.deepEqual(await p.evaluate(()=>writes.filter(([,k])=>k.includes('xms155')||k.includes('chat')||k==='/.json')),[]);
  console.log('PASS shell, chat, profile, QR, Back through two nested dialogs, 5 catalog links, ranking, no legacy shortcut. Zero ledger and chat writes.');
  await p.evaluate(()=>{
   let seq=0;window.spinCount=()=>seq;
   XMSWallet.change=async q=>({seq:++seq,uid:'u-test',after:100,spin:{game:q.game,remaining:0,...XMSSpin.score(Array.from({length:XMSSpin.sizes[q.game][0]*XMSSpin.sizes[q.game][1]},(_,i)=>i<3?1:i===3?2:i%3+1),q.game)}});
  });
  await p.setViewportSize({width:844,height:390});
  const result=await p.evaluate(async()=>{
   const frames=[],dispatch=[],times=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
   let previous=0,raf;
   function frame(t){if(previous)frames.push(t-previous);previous=t;raf=requestAnimationFrame(frame);}
   const start=performance.now();
   XMS144.setMode('balanced');
   for(const g of XMSSlots.games){
    const t=performance.now();XMSSlots.open(g.id);
    const im=new Image();im.src='arc-'+g.id+'.webp';await im.decode();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));times.push(performance.now()-t);
    const btn=document.querySelector('footer .gold');
    previous=0;raf=requestAnimationFrame(frame);
    for(let i=0;i<8;i++){
     if(btn.disabled)throw Error('Spin unavailable');
     const seq=spinCount(),before=performance.now();
     btn.click();dispatch.push(performance.now()-before);
     if(!btn.disabled)throw Error('No in-flight lock');
     btn.click(); // must be dropped while the first request is running
     while(btn.disabled&&performance.now()-before<3000)await wait(20);
     if(btn.disabled||spinCount()!==seq+1)throw Error('Spin completion or double submit');
    }
    cancelAnimationFrame(raf);
    document.querySelector('.u-game').close();await wait(100);
   }
   const stats=arr=>{arr.sort((a,b)=>a-b);return {n:arr.length,median:arr[Math.floor(arr.length/2)],p95:arr[Math.floor(.95*arr.length)]}};
   return {spins:window.spinCount(),duration:Math.round(performance.now()-start),toAtlasAndTwoFrames:stats(times),clickDispatch:stats(dispatch),frameInterval:stats(frames),remainingBoards:document.querySelectorAll('.u-game,.u-game canvas').length};
  });
  console.log('Chromium',b.version(),JSON.stringify(result));
  assert.equal(result.spins,40);assert.equal(result.remainingBoards,0);assert.equal(result.clickDispatch.n,40);assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
