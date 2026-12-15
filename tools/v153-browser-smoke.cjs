const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=process.cwd(), files=new Set(JSON.parse(fs.readFileSync('web-files.json','utf8')));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon'};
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
 const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 try{
 const games=Object.keys(require(path.join(root,'xms-room133.js')).prefixes);
 assert.equal(games.length,21);
 fs.mkdirSync('qa-screenshots',{recursive:true});
 for(const [device,viewport] of [['phone',{width:390,height:844}],['tablet',{width:800,height:1280}]]){
 const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
 await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/offline.html');
 await page.locator('#v134BotGame').waitFor();
 assert.equal(await page.locator('#v134BotGame option').count(),21);
 for(const g of games){
  await page.locator('#v134BotGame').selectOption(g);
  for(const d of ['easy','normal','hard']){
   await page.locator('#v135Difficulty').selectOption(d);
   await page.locator('#v134BotStart').click();
   await page.waitForFunction(()=>document.querySelector('#v134BotBoard')?.children.length>0);
   assert.ok(await page.locator('#v134BotBoard').isVisible(),device+' '+g+' '+d);
   if(device==='phone'&&d==='normal')await page.screenshot({path:'qa-screenshots/'+g+'.png'});
  }
  console.log('PASS offline board launch: '+device+' '+g+' (three levels)');
 }
 assert.deepEqual(errors,[],device+' browser runtime errors');
 await ctx.close();
 }
 console.log('PASS 126 offline board launches; screenshots of 21 games. Not multiplayer or full-match tests.');
 // A separate context tests real service-worker installation and cached offline navigation.
 // The host resolver blocks external hosts, so no production Firebase requests are made.
 const pwa=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
 const page=await pwa.newPage();
 await page.goto(base+'/offline.html');
 await page.locator('#v134BotGame').waitFor();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000});
 const cacheState=await page.evaluate(async()=>{
  const keys=await caches.keys(),cache=await caches.open('xms-bingo-v153');
  const shell=await cache.match(new URL('index.html',location.href));
  return {keys,version:shell?await shell.text():null,files:(await cache.keys()).map(x=>new URL(x.url).pathname)};
 });
 assert.ok(cacheState.keys.includes('xms-bingo-v153'));
 assert.ok(cacheState.version?.includes("VERSI_SHELL = 'V153'"));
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
 console.log('PASS V153 service worker cache, manifest and 21 actual offline game board launches (not APK/TWA).');

 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
