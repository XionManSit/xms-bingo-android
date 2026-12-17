const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=process.cwd(), files=new Set(JSON.parse(fs.readFileSync('web-files.json','utf8')));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
 try{const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\//,'')||'offline.html';
 if(!files.has(name)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream','Cache-Control':'no-store'});
 res.end(fs.readFileSync(path.join(root,name)));
 }catch(e){res.writeHead(500);res.end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 try{
 const games=Object.keys(require(path.join(root,'xms-room133.js')).prefixes);
 assert.equal(games.length,21);
 fs.mkdirSync(process.env.XMS_SHOTS||'qa-screenshots',{recursive:true});
 for(const [device,viewport] of [['phone',{width:390,height:844}],['tablet',{width:800,height:1280}]]){
 const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
 await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/offline.html');
 await page.locator('#v134BotGame').waitFor();
 assert.equal(await page.locator('#v134BotGame option').count(),21);
 // Decode production artwork in a real browser with non-local requests denied.
 const decoded=await page.evaluate(async()=>{
  const keys=[];
  for(const c of ['w','b'])for(const p of ['k','q','r','b','n','p'])keys.push('chess-'+p+'-'+c);
  for(let i=0;i<=6;i++)for(let j=i;j<=6;j++)keys.push('domino-'+i+'-'+j);
  for(let i=1;i<=6;i++)keys.push('dice-'+i);
  for(const c of ['red','blue','green','yellow','black','white'])keys.push('piece-'+c);
  for(const c of ['red','blue','green','yellow'])keys.push('pawn-'+c);
  keys.push('obj-x','obj-o','obj-ship','obj-hit');
  return Promise.all(keys.map(async key=>{
   const image=new Image(),uri=window.XMS142.asset(key);
   image.src=uri;
   try{await image.decode();return {key,local:uri.startsWith(/^(chess|pawn|piece)-/.test(key)?'data:image/webp;base64,':'data:image/svg+xml,'),width:image.naturalWidth,height:image.naturalHeight};}
   catch(e){return {key,error:String(e)};}
  }));
 });
 assert.equal(decoded.length,60);
 for(const asset of decoded)assert.ok(asset.local&&asset.width>0&&asset.height>0,device+' invalid sprite '+JSON.stringify(asset));
 console.log('PASS 60 local SVG and WebP decodes: '+device);

 const collection=await page.evaluate(async ids=>{
  const sources=new Set();
  for(const id of ids){
   for(const prefix of ['cover-','icon-']){
    const key=prefix+id,img=new Image();
    img.src=XMS142.asset(key);
    await img.decode();
    const ratio=prefix==='cover-'?16/9:1;
    if(!img.src.startsWith('data:image/webp;base64,')||img.naturalWidth/img.naturalHeight!==ratio)
     throw new Error('Invalid game art '+key);
    sources.add(img.src);
   }
  }
  return sources.size;
 },games);
 assert.equal(collection,42,device+' distinct local covers and icons');
 console.log('PASS 21 game covers and 21 icons: '+device);

 for(const g of games){
  await page.locator('#v134BotGame').selectOption(g);
  const cover=page.locator('.x142-picker .x142-cover');
  assert.ok(await cover.evaluate(async(img,id)=>{
   await img.decode();
   return img.src===XMS142.asset('cover-'+id)&&img.clientWidth>0;
  },g),device+' '+g+' practice cover');
  for(const d of ['easy','normal','hard']){
   await page.locator('#v135Difficulty').selectOption(d);
   await page.locator('#v134BotStart').click();
   await page.waitForFunction(()=>document.querySelector('#v134BotBoard')?.children.length>0);
   assert.ok(await page.locator('#v134BotBoard').isVisible(),device+' '+g+' '+d);
   if(d==='normal'){
    await page.waitForFunction(game=>document.querySelector('#v134BotBoard')?.dataset.game142===game,g);
    const visuals=await page.locator('#v134BotBoard').evaluate(async board=>{
     const imgs=[...board.querySelectorAll('img[data-art143]')];
     await Promise.all(imgs.map(im=>im.decode().catch(()=>{})));
     return {broken:imgs.filter(im=>!im.naturalWidth||!im.naturalHeight).map(im=>im.dataset.art143),
      remote:imgs.filter(im=>!im.src.startsWith('data:')&&new URL(im.src).origin!==location.origin).map(im=>im.src),
      width:board.clientWidth,scroll:board.scrollWidth};
    });
    assert.deepEqual(visuals.broken,[],device+' '+g+' broken artwork');
    assert.deepEqual(visuals.remote,[],device+' '+g+' remote artwork');
    assert.ok(visuals.width>0&&visuals.scroll<=visuals.width+2,device+' '+g+' horizontal board overflow '+JSON.stringify(visuals));
    if(device==='phone')await page.screenshot({path:(process.env.XMS_SHOTS||'qa-screenshots')+'/'+g+'.png'});
   }
  }
  console.log('PASS offline board launch: '+device+' '+g+' (three levels)');
 }
 await page.goto(base+'/landing.html');
 await page.evaluate(()=>{
  renderTampilanUser({username:'Pemain'});
  arenaTab('games');
 });
 const cards=await page.locator('.arena-game[data-game]:not(.u-arcade)').evaluateAll(async list=>Promise.all(list.map(async card=>{
  const img=card.querySelector('.x142-catalog-cover');
  img.loading='eager';
  await img.decode();
  if(img.src!==XMS142.asset('cover-'+card.dataset.game)||!img.clientWidth||card.scrollWidth>card.clientWidth+1)
   throw new Error('Invalid catalogue card '+card.dataset.game);
  return card.dataset.game;
 })));
 assert.deepEqual(cards.sort(),[...games].sort(),device+' catalogue');
 console.log('PASS 21 visible catalogue covers: '+device);
 assert.deepEqual(errors,[],device+' browser runtime errors');
 await ctx.close();
 }
 console.log('PASS 126 offline board launches; screenshots of 21 games; 42 normal-difficulty board artwork and width checks. Not multiplayer or full-match tests.');
 // Cover the small Android viewport separately. A width of 100% plus the
 // canvas border used to exceed the available space below 375 CSS pixels.
 const small=await browser.newContext({viewport:{width:320,height:640},serviceWorkers:'block'});
 await small.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 const compact=await small.newPage();
 await compact.goto(base+'/offline.html');
 for(const g of ['reversi','catur','gambar']){
  await compact.locator('#v134BotGame').selectOption(g);
  await compact.locator('#v135Difficulty').selectOption('normal');
  await compact.locator('#v134BotStart').click();
  await compact.locator('#v134BotBoard[data-game142="'+g+'"]').waitFor();
  if(g==='catur')assert.equal(await compact.locator('#v134BotBoard img[data-art143^="chess-"]').count(),32);
 }
 for(const width of [320,340,350,360,375,390,412,800]){
  await compact.setViewportSize({width,height:640});
  const sizes=await compact.locator('#v135canvas').evaluate(canvas=>{
   const b=canvas.closest('#v134BotBoard');
   return {available:b.clientWidth,used:b.scrollWidth,canvas:canvas.getBoundingClientRect().width};
  });
  assert.ok(sizes.canvas>0&&sizes.canvas<=sizes.available&&sizes.used<=sizes.available,
   'Tebak Gambar overflow at '+width+'px: '+JSON.stringify(sizes));
 }
 await compact.goto(base+'/index.html');
 const expected='V'+JSON.parse(fs.readFileSync('package.json','utf8')).version.split('.').slice(0,2).join('');
 assert.equal(await compact.evaluate(()=>window.VERSI_SHELL),expected);
 for(const [module,method,selector] of [
  ['XMS134','dashboard','#xms134Modal header b'],
  ['XMS138','home','#xms138Dialog header h2'],
  ['XMS141','diagnostics','#xms141Dialog header h2']
 ]){
  await compact.evaluate(([m,f])=>window[m][f](),[module,method]);
  assert.ok((await compact.locator(selector).innerText()).endsWith('· '+expected),module+' version');
  if(module==='XMS141')assert.equal(JSON.parse(await compact.locator('#xms141Dialog pre').innerText()).version,expected);
  await compact.evaluate(m=>window[m].close(),module);
 }
 await small.close();
 console.log('PASS narrow Reversi/Chess/Drawing, canvas fit at eight widths, menu and diagnostic versions.');
 // A separate context tests real service-worker installation and cached offline navigation.
 // The host resolver blocks external hosts, so no production Firebase requests are made.
 const pwa=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
 const page=await pwa.newPage();
 await page.goto(base+'/offline.html');
 await page.locator('#v134BotGame').waitFor();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000});
 const cacheState=await page.evaluate(async()=>{
  const keys=await caches.keys(),cache=await caches.open('xms-bingo-v155');
  const shell=await cache.match(new URL('index.html',location.href));
  return {keys,version:shell?await shell.text():null,files:(await cache.keys()).map(x=>new URL(x.url).pathname)};
 });
 assert.ok(cacheState.keys.includes('xms-bingo-v155'));
 assert.ok(cacheState.version?.includes("VERSI_SHELL = 'V155'"));
 const expectedFiles=JSON.parse(fs.readFileSync('web-files.json','utf8')).filter(x=>!['robots.txt','sw.js'].includes(x));
 for(const file of expectedFiles)assert.ok(cacheState.files.includes('/'+file),'Missing cached file '+file);
 const manifest=await page.evaluate(async()=>await (await fetch('manifest.json')).json());
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'index.html');
 await pwa.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#v134BotGame').waitFor();
 for(const g of games){
  await page.locator('#v134BotGame').selectOption(g);
  await page.locator('#v134BotStart').click();
  await page.waitForFunction(()=>document.querySelector('#v134BotBoard')?.children.length>0);
  assert.ok(await page.locator('#v134BotBoard').isVisible(),g+' actual offline');
 }
 await pwa.setOffline(false);
 await pwa.close();
 console.log('PASS V155 service worker cache, manifest and 21 actual offline game board launches (not APK/TWA).');

 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
