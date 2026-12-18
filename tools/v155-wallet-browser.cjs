// Run inside v155-http.cjs with Auth, RTDB and Firestore on loopback.
// The browser cannot contact external hosts. Only emulator-issued tokens are used.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
module.exports=async function browserWallet({url,fixture,admin,send}){
 assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/slot155$/);
 const player=await fixture('browser');
 const root=path.resolve(__dirname,'../www'),files=new Set(fs.readdirSync(root)),origin='https://localhost';
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 const context=await b.newContext({serviceWorkers:'block',viewport:{width:844,height:390}});
 let drop=false,submitted=0,reconciled=0;
 const errors=[],requests=[],latencies=[];
 try{
  await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),name=u.pathname.slice(1);
   if(u.origin!==origin)return route.abort();
   if(name==='slot155'){
    assert.equal(req.headers()['x-firebase-appcheck'],'demo-proof');
    const start=performance.now(),body=req.postData(),q=JSON.parse(body);
    const response=await fetch(url,{method:'POST',body,headers:{authorization:req.headers().authorization,'content-type':'application/json'}});
    const text=await response.text();
    latencies.push(performance.now()-start);
    requests.push({kind:q.kind,status:response.status,bytes:Buffer.byteLength(body)+Buffer.byteLength(text)});
    if(q.kind==='reconcile')reconciled++;
    if(q.kind==='spin'&&response.ok){
     submitted++;
     if(drop){drop=false;return route.abort();}
    }
    return route.fulfill({status:response.status,body:text,contentType:'application/json'});
   }
   if(!files.has(name))return route.abort();
   if(name==='xms-wallet155.js'){
    const source=fs.readFileSync(path.join(root,name),'utf8');
    assert(source.includes('const endpoint=null'));
    return route.fulfill({contentType:'application/javascript',body:source.replace('const endpoint=null',"const endpoint='https://localhost/slot155'")});
   }
   return route.fulfill({path:path.join(root,name)});
  });
  const p=await context.newPage();p.setDefaultTimeout(10500);
  p.on('pageerror',e=>errors.push(e.name));
  const screenshot=async name=>{
   if(process.env.XMS_EVIDENCE)await p.screenshot({path:path.join(process.env.XMS_EVIDENCE,'ledger-'+name+'.png'),animations:'disabled'});
  };
  async function enter(){
   await p.goto(origin+'/index.html');
   await p.locator('#splash').waitFor({state:'hidden',timeout:18000});
   await p.evaluate(async({uid,email,token})=>{
    const l=frameWindow('frame-landing');
    l.firebase.appCheck=()=>({getToken:async()=>({token:'demo-proof'})});
    const auth={currentUser:{uid,email,getIdToken:async()=>token}};l.firebase.auth=()=>auth;
    window.xmsApi=async(m,k)=>k.includes('emailIndex/')?{uid,username:'browser'}:null;
    setAuthUser({username:'browser'});l.renderTampilanUser({username:'browser'});
    await XMSOnline.changed();
   },{uid:player.uid,email:player.email,token:player.token});
   await p.waitForFunction(()=>XMSOnline.allowed());
   await p.waitForFunction(()=>!localStorage.getItem('slot155.pending.'+xmsUid()));
   await p.waitForFunction(()=>frameWindow('frame-landing').document.body.textContent.includes('Koin slot · '));
  }
  const v=p.locator('#arcade155'),spin=v.locator('footer .gold');
  const open=async id=>{
   await p.evaluate(id=>XMSSlots.open(id),id);
   await p.waitForFunction(()=>document.querySelector('#arcade155 footer .gold:enabled'));
  };
  const close=async()=>{await p.evaluate(()=>XMS137.back());await v.waitFor({state:'detached'});};
  await enter();
  const count=requests.length;
  const proofChecks=await p.evaluate(async()=>{
   const sdk=frameWindow('frame-landing').firebase,original=sdk.appCheck,results=[];
   try{
    for(const invalid of [undefined,()=>({getToken:async()=>({token:''})}),()=>({getToken:async()=>{throw Error('provider detail');}})]){
     sdk.appCheck=invalid;
     try{await XMSWallet.change({kind:'spin',game:'dragon'});results.push(false);}
     catch(e){results.push(/^Verifikasi aplikasi/.test(e.message)&&!localStorage.getItem('slot155.pending.'+xmsUid()));}
    }
   }finally{sdk.appCheck=original;}
   return results;
  });
  assert.deepEqual(proofChecks,[true,true,true]);assert.equal(requests.length,count);
  console.log('PASS no wallet request and no pending spin for absent, empty or failing App Check provider');
  await open('dragon');
  await spin.click();
  await v.getByText(/Koin simulasi tidak cukup/).waitFor();
  await screenshot('zero');
  assert.equal(submitted,0);assert(await spin.isDisabled());
  await close();
  await send(admin,{kind:'grant',uid:player.uid,amount:500,id:crypto.randomUUID()});
  const inspect=()=>send(admin,{kind:'inspect',uid:player.uid});
  for(const g of require('../xms-arcade155.js').games){
   await open(g.id);
   const before=await inspect();
   await p.waitForTimeout(800);
   drop=g.id==='golden';
   if(g.id==='dragon')await screenshot('grant');
   await spin.click();
   if(g.id==='golden'){
    await v.getByText(/Periksa riwayat sebelum/).waitFor();
    await screenshot('interrupted');
    assert(await spin.isDisabled());await enter();await open(g.id);
    assert.match(await v.locator('.a-status').innerText(),/Hasil terakhir/);
   }else await p.waitForFunction(()=>document.querySelector('.a-status')?.textContent.includes('Hadiah'));
   await screenshot(g.id);
   const after=await inspect(),r=after.entries[0];
   assert.equal(r.spin.game,g.id);assert.equal(r.seq,before.wallet.seq+1);
   assert.equal(after.wallet.balance,before.wallet.balance-10+r.spin.prize);
   assert((await v.locator('header small').innerText()).startsWith('Koin '+after.wallet.balance));
   assert((await v.locator('.a-status').innerText()).includes('Hadiah '+r.spin.prize));
   await close();
  }
  assert.equal(submitted,5);assert.equal(reconciled,2); // insufficient funds + lost response
  await p.evaluate(()=>XMS155.walletDialog());
  const dialog=p.locator('.u-dialog').first();
  await dialog.getByLabel('Jumlah untuk dikembalikan').fill('25');
  await dialog.getByText('Kembalikan ke admin').click();
  await p.getByText('Konfirmasi',{exact:true}).click();
  await dialog.locator('details[data-kind=return]').waitFor();
  await dialog.locator('details[data-kind=return] summary').first().click();
  await screenshot('return');
  const final=await inspect();
  assert.equal(final.entries.length,7);
  assert.equal(final.entries[0].to,admin.uid);assert.equal(final.entries[0].delta,-25);
  assert.deepEqual(errors,[]);
  latencies.sort((a,b)=>a-b);
  console.log('PASS Chromium -> local HTTP + emulators: zero, grant, 5 server spins, lost response, reload, 2 reconciliations, return, 7 entries',JSON.stringify({
   calls:requests.length,bytes:requests.reduce((n,r)=>n+r.bytes,0),medianMs:Math.round(latencies[Math.floor(latencies.length/2)]),p95Ms:Math.round(latencies[Math.floor(latencies.length*.95)]),
   kinds:requests.map(r=>r.kind)
  }));
 }catch(e){console.error('Browser stage',requests.map(r=>r.kind+'-'+r.status).join(','),e.stack?.match(/v155-wallet-browser\.cjs:[0-9]+/)?.[0]);throw e;}finally{await b.close();}
};
