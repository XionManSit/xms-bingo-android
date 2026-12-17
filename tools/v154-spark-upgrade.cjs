const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const types={html:'text/html',js:'application/javascript',css:'text/css',json:'application/json',png:'image/png',ico:'image/x-icon',webp:'image/webp'};
if(!process.argv[2]||!process.argv[3])throw Error('Give paths to V154 Web and V155 Spark folders');
let version=path.resolve(process.argv[2]);
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.slice(1);
 if(!/^[-a-zA-Z0-9]+\.(html|js|css|json|png|ico|webp)$/.test(name)||!fs.readdirSync(version).includes(name)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':types[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});
 res.end(fs.readFileSync(path.join(version,name)));
});
(async()=>{
 await new Promise(cb=>server.listen(0,'127.0.0.1',cb));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true,executablePath:process.env.XMS_CHROMIUM_PATH||undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const page=await ctx.newPage();
  page.on('dialog',d=>d.dismiss());
  page.setDefaultTimeout(15000);
  await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(()=>window.VERSI_SHELL),'V154');
  const prefs={xms_tema:'retro',xms_suara:'OFF',xms_musik:'OFF',xms_hemat_data:'ON',xms_android137:JSON.stringify({vibration:false,invite:false,turn:true,system:false,battery:true})};
  const old=await page.evaluate(p=>{
   for(const [k,v] of Object.entries(p))localStorage.setItem(k,v);
   return XMS141Core.encode(localStorage)
  },prefs);
  assert.deepEqual(JSON.parse(old).settings,prefs);
  console.log('PASS V154 shell, settings backup and active worker',await page.evaluate(()=>caches.keys()));
  version=path.resolve(process.argv[3]);
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
  await page.locator('#bannerVersi').waitFor();
  console.log('Update prompt',await page.locator('#bannerVersi').innerText());
  await page.locator('#bannerVersi').click();
  try {
    await page.waitForFunction(()=>!!window.XMSArt143?.['cover-arena']);
  } catch(err) {
    console.log('State',await page.evaluate(async()=>[window.VERSI_SHELL,document.getElementById('bannerVersi')?.textContent,await caches.keys()]));
    throw err;
  }
  await page.waitForFunction(async()=>{const k=await caches.keys();return k.includes('xms-bingo-v155')&&!k.includes('xms-bingo-v154')});
  await page.waitForFunction(()=>window.VERSI_SHELL==='V155'&&!!window.XMS141Core);
  const now=await page.evaluate(()=>XMS141Core.encode(localStorage));
  assert.deepEqual(JSON.parse(now).settings,prefs);
  const migrated=await page.evaluate(data=>{
   for (const key of XMS141Core.keys)localStorage.removeItem(key);
   const n=XMS141Core.restore(localStorage,data);
   return [n,JSON.parse(XMS141Core.encode(localStorage)).settings]
  },old);
  assert.deepEqual(migrated,[5,prefs]);
  console.log('PASS V155 shell, V154 cache replaced, five preferences retained, V154 settings backup restored');
  await ctx.setOffline(true);
  await page.goto(base+'offline.html',{waitUntil:'domcontentloaded'});
  await page.locator('#v134BotGame').waitFor();
  assert.equal(await page.locator('#v134BotGame option').count(),21);
  await page.waitForFunction(()=>!!window.XMSArt143?.['cover-arena']);
  for(const game of await page.locator('#v134BotGame option').evaluateAll(items=>items.map(x=>x.value))){
   await page.locator('#v134BotGame').selectOption(game);
   assert.ok(await page.locator('.x142-cover').evaluate(async(img,key)=>{await img.decode();return img.src===window.XMSArt143['cover-'+key]&&img.naturalWidth===576},game));
  }
  assert.equal(await page.evaluate(async()=>{
   const files=XMSArcade.games.flatMap(g=>['','-sky','-cover'].map(x=>'arc-'+g.id+x+'.webp'));
   await Promise.all(files.map(async path=>{const i=new Image();i.src=path;await i.decode();}));
   return files.length;
  }),15);
  console.log('PASS all five offline atlases, backgrounds and covers');
  console.log('PASS all 21 refreshed covers appear after V154 web cache migration while offline');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
