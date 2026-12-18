// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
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
  for(const name of ['bingo75','papan','multi','admin','landing']){
   await p.goto(origin+name+'.html').catch(e=>{if(!/ABORTED|interrupted/.test(e.message))throw e;});
   await p.waitForURL(origin+'index.html');
  }
  assert(!files.has('offline.html')&&!files.has('xms-offline137.js'));
  await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
  const l=p.frames().find(f=>f.url().includes('landing.html'));
  assert(l);
  await l.locator('#areaTombolLoginDaftar').waitFor();
  assert.equal(await l.locator('#areaTombolLoginDaftar button').count(),2);
  assert(!/latihan|offline/i.test(await l.locator('#areaTombolLoginDaftar').innerText()));
  for(const offline of [false,true]){
   await c.setOffline(offline);
   assert(await p.evaluate(()=>{
    if(XMSSlots.practice||XMSSlots.choose)return false;
    for(const g of XMSSlots.games){
     try{XMSSlots.open(g.id,true);return false;}catch{}
    }
    return !document.querySelector('#arcade155');
   }));
  }
  await c.setOffline(false);
  await shot('login');
  assert(!await l.locator('#mute155').isVisible());
  await l.evaluate(()=>{localStorage.setItem('xms_suara','OFF');renderTampilanUser(null);});
  await l.locator('#mute155').waitFor();
  assert.equal(await l.locator('#mute155').textContent(),'Suara dinonaktifkan');
  await l.evaluate(()=>{localStorage.removeItem('xms_suara');renderTampilanUser(null);});
  assert(await l.evaluate(()=>authAllowed155('DaftarEmail')&&authAllowed155('MasukEmail')&&!authAllowed155('MasukEmail')));
  assert(await p.evaluate(()=>{
   localStorage.removeItem('xms155.local.errors');
   const test=new TypeError('DO_NOT_STORE_TEST_TEXT');
   test.stack='TypeError: DO_NOT_STORE_TEST_TEXT\n at here (https://localhost/xms-155.js?v=155:12:9)\n at https://test.invalid/token';
   for(let i=0;i<5;i++)dispatchEvent(new ErrorEvent('error',{error:test}));
   const data=localStorage.getItem('xms155.local.errors');
   return JSON.parse(data).length===1&&data.includes('xms-155.js:12:9')&&!data.includes('DO_NOT_STORE')&&!data.includes('token');
  }));
  assert(await p.evaluate(()=>{
   openPapan();XMS134.aiBoard();
   return !XMSOnline.allowed()&&!document.getElementById('frame-papan').hasAttribute('src')&&!document.getElementById('v134BotBoard');
  }));
  await l.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'demo',email:'demo@example.invalid'}});});
  await p.evaluate(()=>{
   window.xmsUid=()=> 'demo';
   window.xmsApi=async(m,k)=>k.includes('emailIndex/')?{uid:'demo',username:'Demo'}:null;
   setAuthUser({username:'Demo'});
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  assert(!await p.evaluate(()=>XMSOnline.allowed('admin')));
  await p.evaluate(()=>{
   window.liveWorkers=0;
   const WorkerImpl=window.Worker;
   window.Worker=class extends WorkerImpl{
    constructor(...args){super(...args);window.liveWorkers++;}
    terminate(){window.liveWorkers--;super.terminate();}
   };
   XMS134.aiBoard();
  });
  assert.equal(await p.locator('#v134BotGame option').count(),18);
  await p.selectOption('#v134BotGame','reversi');
  await p.click('#v134BotStart');
  await p.evaluate(()=>xmsGame132Action({type:'rev',i:19}));
  await p.waitForFunction(()=>document.querySelector('#v134BotInfo').textContent==='Giliran kamu');
  assert.equal(await p.evaluate(()=>liveWorkers),0);
  const interrupt=async()=>{
   await c.setOffline(true);
   await p.waitForFunction(()=>!XMSOnline.allowed()&&!document.getElementById('v134BotBoard')&&liveWorkers===0);
   await c.setOffline(false);
   await p.waitForFunction(()=>XMSOnline.allowed());
   await p.evaluate(()=>XMS134.aiBoard());
   await p.locator('#v155ContinueAI').click();
  };
  await interrupt();
  assert.equal(await p.locator('#aiHistory155 li').count(),2);
  assert.equal(await p.locator('#v134BotGame').inputValue(),'reversi');
  assert.equal(await p.locator('#v134BotInfo').innerText(),'Giliran kamu');
  await p.selectOption('#v134BotGame','ttt');
  await p.click('#v134BotStart');
  await p.evaluate(()=>{
   document.querySelector('#v134BotBoard [data-i="4"]').click();
   if(!liveWorkers)throw Error('Expected pending decision');
   XMSOnline.lock('Jeda');
  });
  await interrupt();
  await p.waitForFunction(()=>document.querySelectorAll('#aiHistory155 li').length===2&&liveWorkers===0);
  assert.equal(await p.locator('#v134BotBoard [data-i]').filter({hasText:'O'}).count(),1);
  assert.equal(await p.locator('#v134BotBoard [data-i="4"]').innerText(),'X');
  await p.evaluate(()=>XMSOnline.lock('Jeda'));
  await p.evaluate(async()=>{
   clearAuthUser();setAuthUser({username:'Demo'});await XMSOnline.changed();XMS134.aiBoard();
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  assert.equal(await p.locator('#v155ContinueAI').count(),0);
  await p.evaluate(()=>XMS134.close());
  await p.evaluate(()=>XMS138.ranked());
  await p.locator('#xms138Dialog[open]').waitFor();
  await c.setOffline(true);
  await p.waitForFunction(()=>!XMSOnline.allowed()&&!document.querySelector('#xms138Dialog[open]'));
  await c.setOffline(false);
  await p.waitForFunction(()=>XMSOnline.allowed());
  console.log('PASS Reversi, interrupted TTT worker, one legal reply, account clearing and closed private dialog');
  await p.evaluate(()=>{openPapan();});
  await p.waitForFunction(()=>document.querySelector('#frame-papan').contentWindow.document.documentElement?.dataset.ui==='papan');
  await p.evaluate(()=>{
   frameWindow('frame-papan').xms134Room=()=>({game:'c4',type:'rooms-papan',code:'CF0101'});
   localStorage.setItem('xms_last_papan','CF0101');
  });
  await c.setOffline(true);
  await p.waitForFunction(()=>!XMSOnline.allowed()&&!document.getElementById('v134BotBoard')&&!document.querySelector('#frame-papan').hasAttribute('src'));
  await c.setOffline(false);
  await p.waitForFunction(()=>XMSOnline.allowed());
  await p.locator('#resume155').click();
  await p.locator('#xms134Modal').getByText('Lanjutkan CF0101',{exact:true}).click();
  await p.locator('#xms134Modal').getByText(/Sesi sudah berakhir/).waitFor();
  assert.equal(await p.locator('#frame-papan[src]').count(),0);
  await p.evaluate(()=>{clearAuthUser();});
  assert(!await p.evaluate(()=>XMSOnline.allowed()));
  assert.deepEqual(errors,[]);
  console.log('PASS routes, login, synthetic session, board gate, disconnect, reconnect, logout');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
