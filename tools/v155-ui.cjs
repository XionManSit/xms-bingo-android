// Network-isolated fixtures. Use the application, with no production connections.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const out=path.resolve(process.argv[2]||'qa-v155'),base='https://localhost/';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH||undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const ctx=await b.newContext({serviceWorkers:'block',locale:'id-ID',reducedMotion:'reduce'});
  const files=new Set(require('../web-files.json'));
  await ctx.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   return url.origin+'/'===base&&files.has(file)?r.fulfill({path:path.join(root,file)}):r.abort();
  });
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,150))});p.on('dialog',d=>d.dismiss());
  p.setDefaultTimeout(4600);
  const shot=async name=>{await p.waitForTimeout(110);await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
  for(const width of [320,390,800]){
   await p.setViewportSize({width,height:width===800?1024:844});await p.goto(base+'landing.html');
   await p.evaluate(()=>{
    window.xmsUid=()=> 'u155';window.getAuthUser=()=>({username:'Nara'});
    window.XMS134={identity:async()=>{}};
    window.sent=[];
    window.xmsApi=async(m,path,val)=>{
     if(m!=='GET'){sent.push([m,path,val]);return;}
     if(path.startsWith('/xms138/chat.json'))return {a:{name:'Ayu',time:20000,text:'Ayo main!'}};
     if(path.includes('balances/'))return {balance:12,seq:1};
     if(path.startsWith('/statistik/'))return {main:19,menang:11};
     return path==='/statistik.json'?{Ayu:{main:14,menang:9}}:null;};
    renderTampilanUser({username:'Nara'});
   });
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
      await p.waitForFunction(()=>sent.length===2);
      const op=await p.evaluate(()=>sent[1]);assert.equal(op[0],'PATCH');assert.equal(op[2]['xms155/balances/u155'].balance,9);
      console.log('PASS return confirmation');
     }
     await p.getByText('QR ID',{exact:true}).click();
     await p.locator('.u-qr').evaluate(img=>img.decode());if(width===390)await shot('profile-qr');
     await p.locator('.u-dialog header button').click();
    }
    if(k==='chat'){
     await p.locator('.u-screen .lux-chat').waitFor();
     await p.locator('.u-screen input').fill('Halo arena');await p.locator('.u-screen .gold').dblclick();
     assert.equal(await p.evaluate(()=>sent.length),1);
     if(width===390){
      await p.locator('.u-screen input').fill('Draf offline');
      await p.evaluate(()=>{
       const api=xmsApi;window.reads=0;
       window.xmsApi=(m,path,...a)=>{if(path.includes('chat.json'))reads++;return api(m,path,...a);};
       for(let i=0;i<4;i++)dispatchEvent(new Event('online'));
      });
      await p.waitForTimeout(780);
      assert.deepEqual(await p.evaluate(()=>[reads,sent.length]),[1,1]);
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
  await p.setViewportSize({width:390,height:844});
  await p.goto(base+'admin.html');
  await p.evaluate(()=>{window.getAuthUser=()=>({username:'AdminDemo',role:'admin'});window._xmsAdminVerified=true;
   window.xmsAdminTerverifikasi=async()=>true;window.xmsUid=()=> 'qaAdmin';window.calls=[];window.xmsApi=async(m,path,val)=>{
    if(m==='PATCH'){calls.push(val);return;}
    if(path.includes('config/users/'))return {authUid:path.includes('ayu')?'A':'B'};
    return null;
   };syncAuthAdmin();});
  await p.locator('#u-control').waitFor();
  await p.locator('#u-control .u-actions button').first().click();
  await p.locator('#u-control input.u-input').fill('Latihan terbuka');
  await shot('admin-settings');
  await p.locator('#u-control .u-actions button').nth(2).click();
  await p.getByText(/Belum ada peristiwa/).waitFor();console.log('PASS admin config and security');
  await p.getByText('Bagikan poin',{exact:true}).click();
  await p.locator('#u-control textarea').fill('ayu 10\nnara 25');await shot('admin-batch');await p.getByText('Tinjau pemberian').click();
  await p.getByRole('button',{name:'Konfirmasi',exact:true}).click();await p.waitForFunction(()=>calls.length===1);
  assert.equal(await p.evaluate(()=>Object.keys(calls[0]).length),4);
  console.log('PASS batch of two issued with four paths in a single PATCH');
  const adminButton=name=>p.locator('#u-control').getByText(name,{exact:true}).click();
  await adminButton('Ledger poin');await p.getByText('50 transaksi terbaru').waitFor();await shot('admin-ledger');
  await adminButton('Monitor RTP');await p.getByText('RTP tidak berlaku').waitFor();await shot('admin-monitor');
  await adminButton('Konfigurasi');await p.locator('#u-control input.u-input').fill('Uji konfigurasi lokal');
  await adminButton('Simpan');await p.getByRole('button',{name:'Konfirmasi',exact:true}).click();
  await p.waitForFunction(()=>calls.length===2);
  assert.equal(await p.evaluate(()=>calls[1]['xms155/config'].notice),'Uji konfigurasi lokal');
  assert.equal(await p.evaluate(()=>Object.keys(calls[1]).filter(k=>k.startsWith('log/')).length),1);
  console.log('PASS ledger, no RTP, audited settings');
  await p.evaluate(()=>{window.XMS139={moderation:()=>window.qaModeration=true}});
  await adminButton('Moderasi chat');await p.waitForFunction(()=>window.qaModeration===true);
  console.log('PASS moderation handoff');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
