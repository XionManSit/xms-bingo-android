// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Update');
const { versionCode, versionName } = require('../.xms-release.json');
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
  await p.locator('#splash').waitFor({state:'hidden',timeout:15500});
  await p.evaluate(require('./v155-account-fixture.cjs'));
  await p.waitForFunction(()=>XMSOnline.allowed());
  await p.evaluate(()=>{
   const original=xmsApi;
   window.policy={minCode:XMS_BUILD.versionCode};window.downloads=0;window.checks=0;
   window.xmsApi=(m,k,...a)=>k==='/xms155/update.json'?Promise.resolve(policy):original(m,k,...a);
   window.Capacitor={Plugins:{XmsUpdater:{
    checkUpdate:async({manual})=>{if(manual)checks++;return {status:'available',versionCode:window.offered};},
    downloadUpdate:async()=>{downloads++;}
   }}};
  });
  assert.equal(await p.evaluate(()=>XMSOnline.check()),true);
  await p.evaluate(()=>openBingo75Home());
  await p.locator('#frame-bingo75.aktif[src]').waitFor();
  assert.equal(await p.evaluate(()=>{policy.minCode=XMS_BUILD.versionCode+1;return XMSOnline.check();}),false);
  await p.locator('#force155[open]').waitFor();
  await p.locator('#frame-bingo75[src]').waitFor({state:'detached'});
  await p.getByText('Versi terpasang '+versionName+' ('+versionCode+'). Untuk bermain, gunakan versi dengan kode minimal '+(versionCode+1)+'.',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>XMSOnline.allowed()),false);
  await p.keyboard.press('Escape');await p.locator('#force155[open]').waitFor();
  await shot('blocked');
  const update=p.locator('#force155 button').first();
  await p.evaluate(()=>window.offered=XMS_BUILD.versionCode);
  await update.click();await p.getByText(/Versi yang diperlukan/).waitFor();
  assert.equal(await p.evaluate(()=>downloads),0);
  await p.waitForTimeout(450);await p.evaluate(()=>window.offered=XMS_BUILD.versionCode+1);
  await update.click();
  assert.deepEqual(await p.evaluate(()=>[checks,downloads,XMSOnline.allowed()]),[2,1,false]);
  await p.evaluate(()=>policy.minCode=0);
  await p.getByRole('button',{name:'Periksa lagi',exact:true}).click();
  await p.waitForFunction(()=>XMSOnline.allowed());
  assert.equal(await p.locator('#force155,#frame-bingo75[src]').count(),0);
  assert.equal(await p.evaluate(()=>{policy.minCode='0';return XMSOnline.check();}),false);
  assert.equal(await p.evaluate(()=>{window.policy=null;return XMSOnline.changed();}),true);
  console.log('PASS minimum, session lock, Bingo unload, Escape, simulated native offer, rollback without autoplay, malformed config');
  await p.evaluate(async()=>{
   XMSOnline.lock();window.writes=[];
   document.querySelector('#frame-landing').contentWindow.firebase.auth=()=>({currentUser:{uid:'qaAdmin',email:'admin@example.invalid'}});
   Object.assign(window,{getAuthUser:()=>({username:'admin',role:'admin'}),xmsUid:()=> 'qaAdmin',
    xmsAdminTerverifikasi:async()=>true,_xmsAdminVerified:true,
    xmsApi:async(m,k,data)=>{
     if(k==='/xms155/update.json')return policy;
     if(m==='PATCH'&&data['xms155/update']){writes.push(data);policy=data['xms155/update'];}
     return null;
    }});
   await XMSOnline.changed();switchView('admin');
  });
  const a=p.frameLocator('#frame-admin');
  const click=async name=>{await p.waitForTimeout(380);await a.getByRole('button',{name,exact:true}).first().click();};
  await a.locator('[data-admin-tab=lain]').click();await click('Force Update');
  const field=a.getByLabel('Kode versi minimum');
  await field.fill(String(versionCode+2));await click('Terapkan batas versi');
  await a.getByText(/Versi minimum belum tersedia/).waitFor();
  assert.equal(await p.evaluate(()=>writes.length),0);
  await field.fill(String(versionCode+1));await click('Terapkan batas versi');
  await a.locator('dialog[open] header button').click();
  assert.equal(await p.evaluate(()=>writes.length),0);
  await click('Terapkan batas versi');
  const title=a.locator('dialog[open] header h2');
  await title.waitFor();
  assert(await title.evaluate(el=>el.clientWidth>=130&&el.getBoundingClientRect().height<100));
  await shot('admin-confirm');await click('Konfirmasi');
  await a.getByText(/Pembaruan wajib aktif/).waitFor();
  assert.equal(await p.evaluate(()=>XMSOnline.check()),true);
  await click('Force Update');await click('Nonaktifkan');await click('Konfirmasi');
  await a.getByText('Pembaruan wajib dinonaktifkan.').waitFor();
  assert.deepEqual(await p.evaluate(()=>writes.map(w=>{
   const row=w['xms155/update'];return [row.minCode,row.seq,w['xms155/updateAudit/'+row.id].actor];
  })),[[versionCode+1,1,'qaAdmin'],[0,2,'qaAdmin']]);
  assert.deepEqual(errors,[]);
  console.log('PASS admin cancellation, unavailable release refusal, confirmed activation, audit and deactivation');
 }finally{await b.close();}
})().catch(e=>{console.error(e.name,e.message.slice(0,250),e.stack.split('\n').filter(s=>s.includes('v155-update.cjs')).at(-1));process.exitCode=1;});
