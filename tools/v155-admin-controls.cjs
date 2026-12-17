// Offline-only admin button dispatch and simulated confirmations. The origin cannot reach Firebase.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Admin-controls');
const origin='https://localhost/',files=new Set(fs.readdirSync(app));
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const c=await b.newContext({acceptDownloads:false,serviceWorkers:'block',viewport:{width:390,height:844},locale:'id-ID'});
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
  const l=p.frames().find(f=>f.url().includes('landing.html'));
  await l.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'qaAdmin',email:'admin@example.invalid'}});});
  await p.evaluate(async()=>{
   Object.assign(window,{calls:[],mock:{},getAuthUser:()=>({username:'admin',role:'admin'}),
    xmsAdminTerverifikasi:async()=>true,xmsUid:()=> 'qaAdmin',_xmsAdminVerified:true,
    xmsApi:async(m,k,data)=>{
     const key=k.split('?')[0];calls.push([m,key]);
     if(m==='GET'){
      if(key==='/config/users/nara.json')return {authUid:'qaNara',username:'nara',role:'player'};
      return mock[key]??null;
     }
     if(m==='DELETE')delete mock[key];else mock[key]=data;return null;
    }});
   await XMSOnline.changed();
   window.changes=[];
   XMSWallet.recover=async()=>false;
   XMSWallet.change=async q=>changes.push(q);
   XMSWallet.request=async q=>q.kind==='accounts'?{accounts:[{uid:'qaNara',balance:0}],disabled:{}}:{wallet:{balance:0,distributed:0,returned:0},entries:[]};
   switchView('admin');
  });
  const loc=p.frameLocator('#frame-admin');
  await loc.locator('.arena-admin-nav').waitFor();
  const a=p.frames().find(f=>f.url().includes('admin.html'));
  await a.getByText('Koin slot',{exact:true}).click();
  await a.getByText('Daftar dompet dan status slot',{exact:true}).click();
  await a.getByText('qaNara · 0',{exact:true}).click();
  await a.getByLabel('Jumlah koin gratis',{exact:true}).fill('25');
  await a.getByText('Beri koin gratis',{exact:true}).click();
  await a.getByText('Konfirmasi',{exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>changes),[{kind:'grant',uid:'qaNara',amount:25}]);
  await shot('admin-wallet');
  const names=await a.locator('[data-admin-tab]').evaluateAll(bs=>bs.map(b=>b.dataset.adminTab));
  for(const name of names){
   const btn=a.locator('[data-admin-tab='+name+']');await btn.click();
   assert.equal(await btn.getAttribute('aria-current'),'page');
  }
  assert.equal(names.length,6);
  const result=await a.evaluate(async()=>{
   const events=[],confirmations=[],info=[];
   window.popupInfo=msg=>info.push(String(msg).slice(0,100));
   window.tanya=async msg=>{confirmations.push(msg.split('\n')[0]);return false;};
   HTMLAnchorElement.prototype.click=function(){if(this.download)events.push('mock download');};
   const form={cekUser:'nara',kelolaUser:'nara',modUser:'nara',blokirUser:'nara',ppUser:'nara',ppTeks:'Uji lokal',teksPengumuman:'Uji lokal',judulEvent:'Latihan',waktuEvent:'2030-02-02T15:00',pesanBroadcast:'Uji lokal'};
   for(const [id,v] of Object.entries(form))document.getElementById(id).value=v;
   await window.muatPemel();if(document.querySelectorAll('#daftarGameOff button').length!==19)throw Error('Expected 19 game controls');
   const selectors=Array.from(document.querySelectorAll('#admin button[onclick]'),b=>b.getAttribute('onclick')).filter(k=>!k.startsWith('arenaAdmin('));
   for(const rule of selectors){
    const button=Array.from(document.querySelectorAll('#admin button[onclick]')).find(e=>e.getAttribute('onclick')===rule);
    if(!button||button.disabled)throw Error('Unavailable '+rule);
    const fn=rule.split('(')[0],old=window[fn];
    if(typeof old!=='function')throw Error('Missing handler '+rule);
    let task,called=false;
    window[fn]=function(...args){called=true;events.push(rule);return task=old.apply(this,args);};
    try{
     button.click();if(!called)throw Error('No dispatch '+rule);
     await task;
    }finally{window[fn]=old;}
   }
   return {events,confirmations,info,gameToggles:parent.calls.filter(([m,k])=>m==='PUT'&&k.endsWith('/gameOff.json')).length};
  });
  fs.writeFileSync(path.join(out,'buttons.json'),JSON.stringify(result,null,2));
  console.log('Admin controls',result.events.filter(e=>e!=='mock download').length,'game toggles',result.gameToggles,'cancelled approvals',result.confirmations.length);
  assert.equal(result.gameToggles,19);
  assert.ok(result.confirmations.length>=3);
  assert(!result.info.some(note=>/Gagal|TypeError|ReferenceError/i.test(note)),JSON.stringify(result.info));
  assert.deepEqual(errors,[]);
  console.log('PASS dispatch and simulated results. Confirmation prompts declined. External requests denied.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
