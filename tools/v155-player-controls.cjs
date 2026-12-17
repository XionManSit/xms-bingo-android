// Verify V155 profile and lobby buttons through live parent and child frames in an isolated browser.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Pemain');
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
  await p.evaluate(async()=>{
   Object.assign(window,{getAuthUser:()=>({username:'Nara'}),xmsUid:()=> 'u-test',writes:[],
    xmsApi:async(m,key,data)=>{
     if(m!=='GET'){writes.push([m,key]);return;}
     if(key.includes('/emailIndex/'))return {uid:'u-test',username:'Nara'};
     if(key.startsWith('/statistik/'))return {main:12,menang:9};
     if(key.startsWith('/xms138/chat.json'))return {a:{time:Date.now(),name:'Aria',text:'Ayo coba tantangan baru!'}};
     if(key.startsWith('/xms155/balances/'))return {balance:15};
     return null;
    }});
   await XMSOnline.changed();
  });
  await p.waitForFunction(()=>XMSOnline.allowed());
  await landing.evaluate(()=>renderTampilanUser({username:'Nara'}));
  const tab=k=>landing.locator('.arena-nav button[data-tab='+k+']').click();
  const back=async()=>{await p.evaluate(()=>XMS137.back());await p.waitForTimeout(140);};
  await tab('profile');await landing.getByText('Level 3 · 510 EXP',{exact:true}).waitFor();await shot('Profil');
  const click=name=>landing.locator('.u-screen').getByRole('button',{name,exact:true}).click();
  for(const [name,view] of [['Teman','#xmsOv'],['Avatar klasik','#xmsOv'],['Misi & EXP','#xms134Modal'],['Statistik','#xms138Dialog'],['Riwayat main','#xms134Modal'],['Privasi','#xms138Dialog']]){
   await click(name);
   const dialog=(view==='#xmsOv'?landing:p).locator(view);
   await dialog.waitFor();await p.waitForTimeout(170);await shot(name.replace(/\W+/g,'-'));
   await back();await dialog.waitFor({state:'hidden'});
   console.log('PASS player action',name);
  }
  await tab('rank');await click('Ranking per game');
  const rank=p.locator('#v134RankGame');await rank.waitFor();
  assert.equal(await rank.locator('option').count(),21);await rank.selectOption('catur');await back();
  await tab('chat');await click('Lapor');await p.locator('#v135Panel').waitFor();await shot('Lapor');await back();
  await tab('home');
  for(const [idx,sel] of [['0','#xms138Dialog'],['1','#xms134Modal'],['2','dialog[open]'],['3','dialog[open]']]){
   const name=await landing.locator('.v140quick button').nth(+idx).innerText();
   await landing.locator('.v140quick button').nth(+idx).click();await p.locator(sel).first().waitFor();
   if(idx==='1')await p.evaluate(()=>XMS134.close());else await back();
   await p.locator(sel).first().waitFor({state:'hidden'});console.log('PASS home',name);
  }
  await landing.locator('.v134entry > button').first().click();
  await p.locator('#xms134Modal').waitFor();await back();
  console.log('PASS arena, ranking selector and safety panel');
  assert.deepEqual(errors,[]);
  assert.deepEqual(await p.evaluate(()=>writes.filter(([,k])=>k.includes('xms155')||k.includes('/chat')||k==='/.json')),[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
