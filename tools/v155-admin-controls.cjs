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
   XMSWallet.available=true;
   window.recips=['Nara','Ayu','Sena'].map((username,i)=>({username,uid:'qa'+username,balance:100+i,disabled:false}));
   XMSWallet.change=async (q,id)=>{changes.push({...q,id});if(window.drop){window.drop=false;throw Error('uji putus');}return q.kind==='revoke'?{...q,status:'confirmed'}:q;};
   XMSWallet.request=async q=>q.kind==='audit'?{events:[{actor:'qaNara',kind:'rate',time:100000000,status:'review'}]}:q.kind==='directory'?{accounts:q.after?recips.slice(2):recips.slice(0,2),after:q.after?null:'ayu'}:
    q.kind==='accounts'?{accounts:[{uid:'qaNara',balance:100}],disabled:{}}:{wallet:{balance:100,distributed:100,returned:0},entries:[]};
   switchView('admin');
  });
  const loc=p.frameLocator('#frame-admin');
  await loc.locator('.arena-admin-nav').waitFor();
  const a=p.frames().find(f=>f.url().includes('admin.html'));
  const tab=name=>a.locator('[data-admin-tab='+name+']').click();
  const click=name=>a.getByRole('button',{name,exact:true}).first().click();
  await tab('koin');
  await a.getByLabel('Username atau email').fill('nara');
  await click('Cari penerima');await a.getByLabel('Nara',{exact:true}).check();
  await a.getByLabel('Jumlah per pemain').fill('25');
  await click('Tinjau transaksi');await shot('preview-one');await click('Konfirmasi');
  await a.getByText('1 / 1 transaksi berhasil').waitFor();
  assert.deepEqual(await p.evaluate(()=>changes.map(({kind,uid,amount})=>({kind,uid,amount}))),[{kind:'grant',uid:'qaNara',amount:25}]);
  await a.getByLabel('Penerima',{exact:true}).selectOption('selected');
  await a.getByLabel('Tindakan').selectOption('deduct');
  await a.getByLabel('Username atau email').fill('a');
  await click('Cari penerima');await a.getByLabel('Nara',{exact:true}).check();await a.getByLabel('Ayu',{exact:true}).check();
  await click('Tinjau transaksi');await click('Konfirmasi');await a.getByText('2 / 2 transaksi berhasil').waitFor();
  await a.getByLabel('Penerima',{exact:true}).selectOption('all');
  await a.getByLabel('Tindakan').selectOption('grant');await click('Cari penerima');
  await a.getByText(/3 penerima ·/).waitFor();await click('500');
  await click('Tinjau transaksi');await shot('preview-all');await p.evaluate(()=>window.drop=true);await click('Konfirmasi');
  await click('Rekonsiliasi');await click('Konfirmasi');await a.getByText('3 / 3 transaksi berhasil').waitFor();
  const requests=await p.evaluate(()=>changes);
  assert.equal(requests[3].id,requests[4].id);
  assert.equal(new Set(requests.map(q=>q.id)).size,6);
  assert.deepEqual(requests.slice(1,3).map(x=>x.kind),['deduct','deduct']);
  assert.deepEqual(requests.slice(4).map(x=>x.amount),[500,500,500]);
  await shot('admin-wallet');await click('Audit saldo');await click('Daftar dompet');await click('qaNara · 100');
  await a.getByText(/Diberikan 100/).waitFor();
  console.log('PASS single, multi-deduct, paginated all, ID recovery and wallet audit');
  await tab('lain');await click('Sesi dan audit');
  await a.getByText(/Batas permintaan · review/).waitFor();
  await a.getByLabel('UID sesi pemain').fill('qaNara');
  await click('Cabut sesi');await click('Tutup');
  assert(!await p.evaluate(()=>changes.some(q=>q.kind==='revoke')));
  await p.waitForTimeout(360);await click('Cabut sesi');await click('Konfirmasi');
  await a.getByText('Pencabutan sesi tercatat.').waitFor();
  assert.equal(await p.evaluate(()=>changes.filter(q=>q.kind==='revoke'&&q.uid==='qaNara').length),1);
  await shot('admin-sessions');
  console.log('PASS synthetic session cancellation, confirmation and rate alert');
  const names=await a.locator('[data-admin-tab]').evaluateAll(bs=>bs.map(b=>b.dataset.adminTab));
  for(const name of names){
   const btn=a.locator('[data-admin-tab='+name+']');await btn.click();
   assert.equal(await btn.getAttribute('aria-current'),'page');
   await a.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(140);await shot('tab-'+name);
   assert.equal(await a.locator('html').evaluate(e=>e.scrollWidth<=innerWidth+1),true,name);
  }
  assert.deepEqual(names,['ringkas','akun','koin','game','lain']);
  assert(await a.locator('#admin>[data-admin-group]').evaluateAll(cs=>cs.every(c=>['ringkas','akun','koin','game','lain'].includes(c.dataset.adminGroup))));
  await p.setViewportSize({width:820,height:1024});
  for(const name of names){await tab(name);await p.waitForTimeout(130);await shot('tablet-'+name);}
  await p.setViewportSize({width:390,height:844});
  await tab('ringkas');
  const themes=await a.evaluate(()=>Object.keys(xmsDaftarTema));
  assert.equal(themes.length,5);
  for(const theme of themes){
   await a.evaluate(t=>xmsSetTema(t),theme);
   await p.waitForTimeout(140);await shot('theme-'+theme);
   assert.equal(await a.locator('.arena-admin-nav button:visible').count(),5);
  }
  console.log('PASS five admin themes, phone and tablet layouts');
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
