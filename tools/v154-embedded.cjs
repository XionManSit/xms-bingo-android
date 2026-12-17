const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const games=Object.keys(require(path.resolve('xms-room133.js')).prefixes);
const root=path.resolve('www'),out=path.resolve(process.argv[2]||'qa-v155','Tablet');
fs.mkdirSync(out,{recursive:true});
const base='http://localhost/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH||undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
 const ctx=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
 await ctx.route('**/*',r=>{
  if(!r.request().url().startsWith(base))return r.abort();
  const name=path.basename(new URL(r.request().url()).pathname);
  return fs.existsSync(path.join(root,name))?r.fulfill({path:path.join(root,name)}):r.abort();
 });
 const p=await ctx.newPage();
 p.on('dialog',d=>d.dismiss()); p.setDefaultTimeout(8000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const width of [390,320,800]){
  await p.setViewportSize({width,height:844});
  await p.goto(base+'landing.html');
  assert.equal(await p.evaluate(()=>XMS145.embedded),true);
  await p.evaluate(()=>{renderTampilanUser({username:'Pemain'});arenaTab('home')});
  await p.locator('.v150-hero-art').evaluate(e=>e.decode());
  await p.waitForTimeout(280);
  if(width===800)await p.screenshot({path:path.join(out,'Beranda.png')});
  await p.evaluate(()=>arenaTab('games'));
  await p.locator('.arena-catalog').evaluate(e=>e.scrollIntoView());
  let rows=await p.locator('.arena-game[data-game]').evaluateAll(cards=>Promise.all(cards.map(async c=>{
   const g=c.dataset.game,im=c.querySelector('img');
   im.loading='eager';await im.decode();const el=c.querySelector('button');
   if(c.classList.contains('u-arcade')){
    if(!im.src.endsWith('arc-'+g+'-cover.webp')||im.naturalWidth!==512||!el.onclick||c.scrollWidth>c.clientWidth+1)throw Error('Arcade card '+g);
    return g;
   }
   if(im.src!==XMSArt143['cover-'+g]||im.naturalWidth!==576||im.naturalHeight!==324||im.clientWidth<105||c.scrollWidth>c.clientWidth+1||el.clientHeight<40)throw Error('Card '+g);
   if(!el.getAttribute('onclick'))throw Error('No action '+g);
   return g;
  })));
  assert.deepEqual(rows.sort(),[...games,...require("../xms-arcade155.js").games.map(g=>g.id)].sort());
  await p.waitForTimeout(250);
  if(width===800)await p.screenshot({path:path.join(out,'Katalog.png')});
  await p.evaluate(()=>arenaCari('catur'));
  assert.equal(await p.locator('.arena-game:visible').count(),1);
  await p.evaluate(()=>arenaCari(''));
  assert.equal(await p.locator('.arena-game:visible').count(),26);
  console.log(width,'PASS catalog, search, all 26 visible, no horizontal clipping');
  const check=async(g,sel)=>{
   const im=p.locator(sel);
   assert.ok(await im.evaluate(async(im,g)=>{
    await im.decode();
    return im.src===XMSArt143['cover-'+g]&&im.clientWidth>0&&im.naturalHeight===324&&im.closest('.x142-banner').scrollWidth<=im.closest('.x142-banner').clientWidth+1;
   },g),g+' '+sel);
  };
  await p.evaluate(()=>localStorage.setItem('xms_auth',JSON.stringify({username:'Pemain'})));
  for(const id of ['bingo75','multi']){
   await p.goto(base+id+'.html');
   console.log(id,await p.evaluate(()=>[location.pathname,document.documentElement.dataset.ui,!!window.XMS142,!!document.getElementById('home'),document.body.innerText.slice(0,80)]),errors.slice(0,3));await check(id,'#home .x142-cover');
  }
  await p.goto(base+'papan.html');
  for(const id of games.filter(k=>k!=='bingo75'&&k!=='multi')){
   await p.evaluate(id=>window.xmsPapanPilih(id),id);
   await check(id,'#vMenu .x142-cover');
  }
  console.log(width,'PASS 21 lobby covers');
  await p.goto(base+'offline.html');
  assert.equal(await p.evaluate(()=>XMS145.embedded),true);
  for(const id of games){
   await p.locator('#v134BotGame').selectOption(id);
   await check(id,'.x142-picker .x142-cover');
   await p.locator('#v134BotStart').click();
   await check(id,'.x142-picker .compact .x142-cover');
   assert.equal(await p.locator('#v134BotBoard').getAttribute('data-game142'),id);
   if(width===800)await p.screenshot({path:path.join(out,''+id+'.png')});
  }
  console.log(width,'PASS 21 local practice launches and compact banners from embedded www');
 }
 console.log('Page errors',JSON.stringify(errors.slice(0,6)));assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
