// Network-isolated fixtures. Use the application, with no production connections.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const out=path.resolve(process.argv[2]||'qa-v155','UI'),base='https://localhost/';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH||undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const ctx=await b.newContext({serviceWorkers:'block',locale:'id-ID',reducedMotion:'reduce'});
  const files=new Set(fs.readdirSync(path.join(root,'www')));
  await ctx.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   return url.origin+'/'===base&&files.has(file)?r.fulfill({path:path.join(root,"www",file)}):r.abort();
  });
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,150))});page.on('dialog',d=>d.dismiss());
  page.setDefaultTimeout(7000);
  const shot=async name=>{await page.waitForTimeout(110);await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
  for(const width of [320,390,800]){
   await page.setViewportSize({width,height:width===800?1024:844});await page.goto(base+'index.html');
   await page.locator('#splash').waitFor({state:'hidden',timeout:14000});
   const p=page.frames().find(f=>f.url().includes('landing.html'));
   await p.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'u155',email:'nara@example.invalid'}});});
   await page.evaluate(async()=>{
    window.xmsUid=()=> 'u155';window.getAuthUser=()=>({username:'Nara'});
    window.XMS134.identity=async()=>{};
    window.sent=[];
    window.xmsApi=async(m,path,val)=>{
     if(m!=='GET'){if(path.startsWith('/xms138/chat/')||path==='/.json')sent.push([m,path,val]);return;}
     if(path.includes('/emailIndex/'))return {uid:'u155',username:'Nara'};
     if(path.startsWith('/xms138/chat.json'))return {a:{name:'Ayu',time:20000,text:'Ayo main!'}};
     if(path.includes('balances/'))return {balance:12,seq:1};
     if(path.startsWith('/statistik/'))return {main:19,menang:11};
     return path==='/statistik.json'?{Ayu:{main:14,menang:9}}:null;};
    await XMSOnline.changed();
   });
   await page.waitForFunction(()=>XMSOnline.allowed());
   await p.evaluate(()=>renderTampilanUser({username:'Nara'}));
   const tabs=p.locator('.arena-nav button');
   assert.deepEqual(await tabs.evaluateAll(items=>items.map(x=>x.dataset.tab)),['home','games','chat','rank','profile']);
   for(const k of ['games','chat','rank','profile','home']){
    const nav=p.locator('.arena-nav [data-tab='+k+']');
    await nav.click();assert.equal(await nav.getAttribute('aria-current'),'page');
    assert.equal(await p.locator('.arena-nav [aria-current]').count(),1);
    assert.equal(await p.locator('.u-screen').isVisible(),!['home','games'].includes(k));
    if(k==='profile'){
     await p.locator('.u-idcard').waitFor();
     await p.getByText('Samudra',{exact:true}).click();
     assert.equal(await p.locator('.u-portrait').getAttribute('data-frame'),'aqua');
     if(width===390){
      await shot('profil-awal');
      await p.getByText('Mutasi poin',{exact:true}).click();await p.getByText('Belum ada transaksi poin.').waitFor();
      await shot('mutasi');await p.locator('.u-dialog header button').click();
      await p.getByText('Kembalikan',{exact:true}).click();
      await p.getByLabel('Jumlah poin').fill('3');await shot('pengembalian');await p.getByText('Tinjau',{exact:true}).click();
      await p.getByRole('button',{name:'Konfirmasi',exact:true}).click();
      await page.waitForFunction(()=>sent.length===2);
      const op=await page.evaluate(()=>sent[1]);assert.equal(op[0],'PATCH');assert.equal(op[2]['xms155/balances/u155'].balance,9);
      console.log('PASS return confirmation');
     }
     await p.getByText('QR ID',{exact:true}).click();
     await p.locator('.u-qr').evaluate(img=>img.decode());if(width===390)await shot('profile-qr');
     await p.locator('.u-dialog header button').click();
    }
    if(k==='chat'){
     await p.locator('.u-screen .lux-chat').waitFor();
     await p.locator('.u-screen input').fill('Halo arena');await p.locator('.u-screen .gold').dblclick();
     assert.equal(await page.evaluate(()=>sent.length),1);
     if(width===390){
      await p.locator('.u-screen input').fill('Draf offline');
      await p.evaluate(()=>{
       const api=parent.xmsApi;parent.reads=0;
       parent.xmsApi=(m,path,...a)=>{if(path.includes('chat.json'))parent.reads++;return api(m,path,...a);};
       for(let i=0;i<4;i++)dispatchEvent(new Event('online'));
      });
      await p.waitForTimeout(780);
      assert.deepEqual(await page.evaluate(()=>[reads,sent.length]),[1,1]);
      assert.equal(await p.locator('.u-screen input').inputValue(),'Draf offline');
      console.log('PASS reconnect read once, no write, draft retained');
     }
    }
    if(width!==320)await shot(k+'-'+width);
    const layout=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(layout[0]<=layout[1]+2,k+' overflow '+layout);
   }
   await p.evaluate(()=>renderTampilanUser(null));assert.equal(await tabs.first().isVisible(),false);
   console.log('PASS',width,'five tabs, logout, width');
  }
  await page.setViewportSize({width:390,height:844});
  const landing=page.frames().find(f=>f.url().includes('landing.html'));
  await landing.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'qaAdmin',email:'admin@example.invalid'}});});
  await page.evaluate(async()=>{
   window.getAuthUser=()=>({username:'admin',role:'admin'});window._xmsAdminVerified=true;
   window.xmsAdminTerverifikasi=async()=>true;window.xmsUid=()=> 'qaAdmin';window.calls=[];window.xmsApi=async(m,key,val)=>{
    if(m==='PATCH'&&key==='/.json'){calls.push(val);return;}
    if(key.includes('config/users/'))return {authUid:key.includes('ayu')?'A':'B'};
    return null;
   };await XMSOnline.changed();switchView('admin');});
  await page.frameLocator('#frame-admin').locator('.arena-admin-nav').waitFor();
  const p=page.frames().find(f=>f.url().includes('admin.html'));
  const tab=name=>p.locator('[data-admin-tab='+name+']').click();
  await tab('lain');
  await p.locator('#u-control').waitFor();
  await p.locator('#u-control .u-actions button').first().click();
  await p.locator('#u-control input.u-input').fill('Acara komunitas');
  await shot('admin-settings');
  await p.locator('#u-control .u-actions button').nth(2).click();
  await p.getByText(/Belum ada peristiwa/).waitFor();console.log('PASS admin config and security');
  await tab('koin');
  await p.getByText('Bagikan poin',{exact:true}).click();
  await p.locator('#u-koin textarea').fill('ayu 10\nnara 25');await shot('admin-batch');await p.getByText('Tinjau pemberian').click();
  await p.getByRole('button',{name:'Konfirmasi',exact:true}).click();await page.waitForFunction(()=>calls.length===1);
  const update=await page.evaluate(()=>calls[0]);
  assert.equal(Object.keys(update).length,4);
  for(const [uid,amount] of [['A',10],['B',25]]){
   const entry=update['xms155/balances/'+uid];
   assert.equal(entry.amount,amount);assert.equal(entry.actor,'qaAdmin');
   assert.equal(entry.kind,'issue');assert.equal(entry.uid,uid);
   assert.deepEqual(update['xms155/entries/'+entry.id],entry);
  }
  console.log('PASS batch of two issued with four paths in a single PATCH');
  const adminButton=name=>p.locator('#u-control,#u-koin').getByText(name,{exact:true}).click();
  await adminButton('Ledger poin');await p.getByText('50 transaksi terbaru').waitFor();await shot('admin-ledger');
  await adminButton('Monitor RTP');await p.getByText(/Ekspektasi matematika 89,6581%/).waitFor();
  await p.getByText('Statistik online terkunci di Spark.').waitFor();await shot('admin-monitor');
  await tab('lain');await adminButton('Konfigurasi');await p.locator('#u-control input.u-input').fill('Uji konfigurasi lokal');
  await adminButton('Simpan');await p.getByRole('button',{name:'Konfirmasi',exact:true}).click();
  await page.waitForFunction(()=>calls.length===2);
  assert.equal(await page.evaluate(()=>calls[1]['xms155/config'].notice),'Uji konfigurasi lokal');
  assert.equal(await page.evaluate(()=>Object.keys(calls[1]).filter(k=>k.startsWith('log/')).length),1);
  console.log('PASS ledger, theoretical RTP, locked monitor, audited settings');
  await page.evaluate(()=>{window.XMS139.moderation=()=>window.qaModeration=true;});
  await adminButton('Moderasi chat');await page.waitForFunction(()=>window.qaModeration===true);
  console.log('PASS moderation handoff');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
