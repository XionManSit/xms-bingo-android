// Check route destinations in the actual embedded shell.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Navigasi');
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
     if(key.includes('/emailIndex/'))return {username:'Nara',uid:'u-test'};
     if(key.startsWith('/statistik/'))return {main:12,menang:9};
     if(key.startsWith('/xms138/chat.json'))return {a:{time:Date.now(),name:'Aria',text:'Ayo coba tantangan baru!'}};
     if(key.startsWith('/xms155/balances/'))return {balance:15};
     return null;
    }});
  });
  await landing.evaluate(()=>renderTampilanUser({username:'Nara'}));
  const games=Object.keys(require('../xms-room133.js').prefixes);
  const tab=k=>landing.locator('.arena-nav button[data-tab='+k+']').click();
  await p.evaluate(()=>localStorage.setItem('xms_auth',JSON.stringify({username:'Nara'})));
  assert(await p.evaluate(()=>XMSOnline.changed()));
  await tab('games');
  for(const g of process.argv.includes("--admin-only")?[]:games){
   const dest=['bingo75','multi'].includes(g)?g:'papan';
   const card=landing.locator('.arena-game[data-game='+g+'] button');await card.click();
   await p.locator('#frame-'+dest+'.aktif').waitFor();
   await p.waitForFunction(([id,kind])=>{
    const w=document.getElementById('frame-'+kind).contentWindow;
    const im=w.document.querySelector((kind==='papan'?'#vMenu':'#home')+' .x142-cover');
    return im?.naturalWidth>0&&im.src===w.XMSArt143?.['cover-'+id];
   },[g,dest]);
   await shot('Lobi-'+g);
   await p.evaluate(()=>switchView('landing'));
   await landing.evaluate(()=>arenaTab('games'));
   console.log('PASS card to lobby',g);
  }
  await landing.evaluate(()=>{firebase.auth=()=>({currentUser:{uid:'qaAdmin',email:'admin@example.invalid'}});});
  await p.evaluate(async()=>{
   window.getAuthUser=()=>({username:'admin',role:'admin'});
   window._xmsAdminVerified=true;
   window.xmsAdminTerverifikasi=async()=>true;
   window.xmsUid=()=> 'qaAdmin';await XMSOnline.changed();switchView('admin');
  });
  const a=p.frameLocator('#frame-admin');
  await a.locator('#x153Actions').waitFor();
  const nav=a.locator('.arena-admin-nav button');
  assert.deepEqual(await nav.evaluateAll(items=>items.map(e=>e.dataset.adminTab)),['ringkas','akun','koin','game','lain']);
  // Six distinct dashboard actions are independent of the five navigation tabs.
  const actions=a.locator('#x153Actions button');
  assert.equal(await actions.count(),12);
  for(let i=0;i<6;i++){
   await a.locator('#x153Actions button').nth(i).click();
   const h=a.locator('#x153Results h3');await h.waitFor();await h.scrollIntoViewIfNeeded();
   const txt=await h.innerText();console.log('PASS admin read control',i,txt);await shot('Admin-'+i);
  }
  for(let i=6;i<12;i++){
   await actions.nth(i).click();
   const panel=p.locator('dialog[open],div[role=dialog]:visible').last();
   await panel.waitFor();await shot('Pintasan-'+i);console.log('PASS shortcut',i,await actions.nth(i).textContent());
   await p.evaluate(()=>XMS137.back());await p.waitForTimeout(260);await panel.waitFor({state:'hidden'});
  }
  await nav.last().click();
  await a.locator('#u-control').getByText('Keamanan',{exact:true}).click();
  await a.locator('#u-control .u-state').waitFor();await shot('Admin-keamanan');
  await a.locator('#u-control').getByText('Moderasi chat',{exact:true}).click();
  await p.locator('dialog[open]').first().waitFor();await shot('Admin-moderasi');
  console.log('PASS security and moderation');
  assert.deepEqual(errors,[]);
  assert.deepEqual(await p.evaluate(()=>writes.filter(([,k])=>!k.startsWith('/config/userAktif/')&&!k.includes('presence')&&!k.includes('/identity/')&&!k.includes('/directory/'))),[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
