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
   if(['c4','gomo'].includes(id)){
    await p.locator('#v134BotBoard [data-bot]').first().click();
    await p.waitForFunction(()=>!document.querySelector('#v134BotBoard').inert&&/[🔴⚪]/u.test(document.querySelector('#v134BotBoard').innerText));
   }
   await shot('ai-'+id);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS 21 authenticated fixture lobbies and 18 bot starts. No multiplayer match result asserted.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
