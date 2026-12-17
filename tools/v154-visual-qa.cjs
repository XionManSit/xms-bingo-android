/* Run after npm run prepare:embedded. Static Playwright fixture, localhost only. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155');
const games=Object.keys(require('../xms-room133.js').prefixes);
const origin='https://localhost', resources=new Set(fs.readdirSync(app));
const failures=[],records=[];
const fixtures=()=>{
 const user={username:'Nara',role:'player',email:'nara@example.test'};
 const stats={main:32,menang:19,kalah:10,seri:3,game:{bingo75:{m:18,w:10},catur:{m:14,w:9}}};
 const get=async(method,url)=>{
  if(method!=='GET')return null;
  if(url.startsWith('/statistik/'))return stats;
  if(url.startsWith('/statistik.json'))return {Nara:stats,Raka:{main:22,menang:14},Ayu:{main:13,menang:11},Langit:{main:8,menang:4}};
  if(url.startsWith('/xms138/chat.json'))return {a:{name:'Ayu',text:'Ada yang mau main Ludo?',time:Date.now()-75000},b:{name:'Nara',text:'Aku ikut. Buat room dulu, ya.',time:Date.now()}};
  if(url.startsWith('/xms134/favorites/'))return {catur:true,ttt:true};
  if(url.startsWith('/xms134/history/'))return {a:{game:'catur',result:'Menang',time:Date.now()-3600000}};
  return null;
 };
 Object.assign(window,{xmsUid:()=> 'qa-nara',getAuthUser:()=>user,xmsApi:get,xmsAdminTerverifikasi:async()=>false,xmsServerNow:()=>Date.now()});
};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.XMS_CHROMIUM_PATH||undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',locale:'id-ID',reducedMotion:'reduce'});
 await ctx.route('**/*',r=>{
  const url=new URL(r.request().url()),file=url.pathname.slice(1);
  return url.origin===origin&&resources.has(file)?r.fulfill({path:path.join(app,file)}):r.abort();
 });
 await ctx.addInitScript(()=>{
  const handlers=new WeakSet(),register=EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener=function(type,...args){
   if(type==='click')handlers.add(this);
   return register.call(this,type,...args);
  };
  window.auditButtons=()=>Array.from(document.querySelectorAll('button,[role=button],a[href]')).filter(b=>{
   return b.getClientRects().length&&!b.disabled&&getComputedStyle(b).visibility!=='hidden';
  }).map(b=>{
   const label=b.getAttribute('aria-label')||b.innerText.trim()||b.textContent.trim()||b.title||b.querySelector('img')?.alt||'';
   return {label:label.trim().slice(0,65),id:b.id,cls:String(b.className).slice(0,45),
    direct:!!(b.onclick||b.href||handlers.has(b)||b.type==='submit'&&b.form),
    focus:b.tabIndex>=0,w:b.offsetWidth,h:b.offsetHeight};
  });
 });
 const p=await ctx.newPage();p.setDefaultTimeout(3800);
 p.on('pageerror',e=>failures.push(e.message.slice(0,145)));
 p.on('dialog',e=>e.dismiss());
 const go=async file=>{await p.goto(origin+'/'+file+'.html');await p.waitForTimeout(140)};
 async function shot(group,name,sel,full=false){
  const loc=p.locator(sel).first();await loc.waitFor({state:'visible'});
  await p.waitForTimeout(115);
  const status=await loc.evaluate(async host=>{
   const images=Array.from(host.querySelectorAll('img')).filter(x=>x.clientWidth&&x.clientHeight);
   await Promise.all(images.map(e=>{e.loading='eager';return e.decode().catch(()=>{})}));
   return {broken:images.filter(e=>!e.naturalWidth).length,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,inner:host.clientWidth,content:host.scrollWidth};
  });
  if(status.broken||status.scroll>status.width+2||status.content>status.inner+3)failures.push([group,name,status]);
  const dir=path.join(out,group);fs.mkdirSync(dir,{recursive:true});
  await p.screenshot({path:path.join(dir,name+'.png'),fullPage:full,animations:'disabled'});
  records.push({group,name,...status,buttons:await p.evaluate(()=>auditButtons())});
  for(const b of records.at(-1).buttons)if(!b.direct||!b.focus||!b.label)failures.push([group,name,b]);
  console.log(group,name);
 }
 const screen=(...args)=>shot('Halaman',...args);
 await go('landing');
 await screen('01-Selamat-datang','#areaTombolLoginDaftar');
 for(const [id,action] of [['Masuk','bukaPopupMasuk'],['Daftar','bukaPopupDaftar'],['Lupa','bukaPopupLupa'],['Bantuan','bukaPopupBantuan']]){
  await p.evaluate(a=>window[a](),action);
  await screen('02-'+id,'#modal'+id);
  if(id==='Masuk'){
   const eye=p.locator('#modalMasuk .xmsMata');await eye.click();
   assert.equal(await p.locator('#masukPass').getAttribute('type'),'text');await eye.click();
  }
  await p.evaluate(()=>tutupSemuaPopupAuth());
 }
 await p.evaluate(fixtures);
 await p.evaluate(()=>{renderTampilanUser({username:'Nara'});arenaTab('home')});
 await screen('03-Beranda','#areaLoggedIn');
 await p.evaluate(fixtures);
 await p.evaluate(()=>xmsBukaTeman());await screen('03-Teman','#xmsOv .card');await p.evaluate(()=>xmsOvTutup());
 await p.evaluate(()=>arenaTab('games'));await p.locator('.arena-catalog').evaluate(e=>e.scrollIntoView());
 await screen('04-Katalog','.arena-catalog');
 for(const [i,n] of [26,3,9,3,6,5].entries()){
  await p.locator('.lux-categories button').nth(i).click();
  assert.equal(await p.locator('.arena-game:visible').count(),n);
 }
 await p.locator('.lux-categories button').first().click();
 const themes=await p.evaluate(()=>Object.keys(xmsDaftarTema));assert.equal(themes.length,5);
 for(const theme of themes){
  await p.evaluate(t=>xmsSetTema(t),theme);await shot('Tema',theme,'.arena-catalog');
 }
 await p.evaluate(()=>{localStorage.removeItem('xms_tema');localStorage.setItem('xms_auth',JSON.stringify({username:'Nara',role:'player'}))});
 for(const id of ['bingo75','multi','papan']){
  await go(id);
  if(id==='papan')await p.evaluate(()=>xmsPapanPilih('ttt'));
  await screen('05-Lobi-'+id,'.x142-banner');
 }
 await p.evaluate(()=>bukaPopupGabung());await screen('06-Gabung','#popGabung');
 await go('papan');await p.evaluate(()=>{xmsPapanPilih('ular');bukaPopupBuat()});
 await screen('07-Buat-room','#popBuat');
 await go('papan');
 await p.evaluate(()=>{
  kode='TT246810';data={game:'ttt',host:'Nara',pemain:{Nara:{t:1},Ayu:{t:2}},urutan:['Nara','Ayu'],status:'tunggu',dibuat:Date.now(),putaran:1};
  document.querySelector('#vMenu').style.display='none';document.querySelector('#vRoom').style.display='block';
  document.querySelector('#kodeRoom').textContent=kode;gambar();
 });
 await screen('08-Room','#vRoom');
 await p.evaluate(()=>{toggleQR();document.getElementById('boxQR').scrollIntoView({block:'center'})});
 const roomQR=p.locator('#boxQR img');
 await roomQR.evaluate(e=>e.decode());
 assert.ok((await roomQR.getAttribute('src')).startsWith('data:image/svg+xml,'));
 await screen('08-QR','#boxQR');await p.evaluate(()=>{toggleQR();window.scrollTo(0,0)});
 await p.evaluate(()=>{Object.assign(data,{status:'main',papan:'X--OO---X',giliran:'Nara'});gambar()});
 await screen('09-Duel','#papanTtt');
 await go('index');await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
 await p.evaluate(fixtures);
 await p.locator('#btnMenuShell').click();await screen('10-Menu','#popupMenuShell');
 await p.evaluate(()=>{document.getElementById('popupMenuShell').style.display='none';xmsBukaProfil()});
 await screen('11-Profil','#modalProfilHost');await p.evaluate(()=>tutupProfilShell());
 for(const method of ['dashboard','rooms','profile','rankings','hist','favorites','tournaments','invitations']){
  await p.evaluate(m=>XMS134[m](),method);
  await screen('12-Arena-'+method,'#xms134Modal>section');await p.evaluate(()=>XMS134.close());
 }
 await p.evaluate(()=>XMS138.home());await screen('13-Kompetisi','#xms138Dialog');
 for(const [i,key] of ['Ranking','Liga','Turnamen','Klub','Chat','Toko','Statistik','Replay','Server','Privasi'].entries()){
  await p.evaluate(()=>XMS138.home());await p.locator('#xms138Dialog .v138grid button').nth(i).click();
  await screen('14-'+key,i===2?'#xms134Modal>section':'#xms138Dialog');
  await p.evaluate(()=>{XMS134.close();XMS138.close()});
 }
 for(const [m,f] of [['XMS140','appearance'],['XMS140','support'],['XMS141','diagnostics'],['XMS141','backup']]){
  await p.evaluate(([m,f])=>window[m][f](),[m,f]);
  await screen('15-'+f,'dialog[open]');await p.evaluate(m=>window[m].close(),m);
 }
 await p.evaluate(()=>xmsToast('Pengaturan tersimpan'));await screen('15-Notifikasi','#xmsToast');
 await p.evaluate(()=>XMS135.monitor());await screen('16-Kesehatan','#v135Panel');
 await go('admin');
 await p.evaluate(()=>{window.xmsAdminTerverifikasi=async()=>false;syncAuthAdmin()});
 await screen('17-Akses-ditolak','#isiAdminDitolak');
 // Simulate an already verified administrator in this disconnected tab only.
 await p.evaluate(()=>{
  window.getAuthUser=()=>({username:'AdminDemo',role:'admin'});window.xmsAdminTerverifikasi=async()=>true;
  window._xmsAdminVerified=true;syncAuthAdmin();window.api=async()=>null;
 });
 for(const category of ['ringkas','room','akun','pesan','sistem','semua']){
  await p.locator('[data-admin-tab='+category+']').click();await p.evaluate(()=>window.scrollTo(0,0));
  await shot('Admin',category,'#admin',true);
 }
 await go('tentang');await screen('18-Tentang','.w',true);
 await go('404');await screen('19-404','body');
 await go('offline');
 await screen('20-Pilihan-latihan','.x142-picker');
 await p.evaluate(()=>XMS134.close());await screen('21-Offline','.offline-home');
 await p.evaluate(()=>XMS134.practice());
 for(const game of games){
  await p.locator('#v134BotGame').selectOption(game);await p.locator('#v134BotStart').click();
  await p.waitForFunction(g=>document.getElementById('v134BotBoard')?.dataset.game142===g,game);
  if(game==='gomo')await p.locator('.v135grid button').nth(60).click();
  if(game==='c4')await p.locator('.v135grid button').nth(3).click();
  if(game==='ular')await p.locator('button[data-bot]').first().click();
  if(game==='ttt')await p.locator('.v134board button').nth(4).click();
  if(game==='catur')await p.locator('.ng-grid button').nth(52).click();
  if(game==='memory')await p.locator('.v135grid button').first().click();
  if(['bingo75','kilat','multi'].includes(game))await p.locator('#v134BotBoard button[data-bot]').first().click();
  if(['bingo75','kilat','multi'].includes(game)){
   const src=await p.locator('.x142-called.lux-ball').evaluate(e=>getComputedStyle(e).backgroundImage);
   assert.ok(src.startsWith('url("data:image/webp'),game+' sphere');
  }
  if(game==='ular'||game==='ludo')assert.equal(await p.locator('#v134BotBoard .x142-has-control').evaluateAll(items=>items.some(b=>b.textContent.includes('🎲'))),false);
  if(game==='kata')await p.locator('#v135input').fill('BINGO');
  if(game==='gambar'){
   const canvas=p.locator('canvas#v135canvas');await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();
   for(const [i,[x,y]] of [[30,46],[51,19],[73,46],[30,46],[33,46],[33,80],[69,80],[69,46],[56,46],[56,79],[46,79],[46,60],[56,60]].entries()){
    await p.mouse.move(rect.x+x*rect.width/100,rect.y+y*rect.height/100,{steps:2});if(!i)await p.mouse.down();
   }await p.mouse.up();
  }
  await p.locator('#v134BotBoard').evaluate(e=>e.scrollIntoView({block:'end'}));
  await shot('Permainan',game,'#v134BotBoard');
 }
 await p.emulateMedia({reducedMotion:'no-preference'});
 await p.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
 // The motion engine cancels effects on media changes. Allow that event to finish first.
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 await p.evaluate(()=>{XMS144.setMode('balanced');XMS144.victory(document.getElementById('v134BotBoard'),'gambar','demo')});
 await p.waitForTimeout(560);
 console.log('Victory',await p.evaluate(()=>[XMS144.mode(),XMS144.stats().effects,document.getAnimations().filter(a=>a.animationName==='lux-orbit').length]));
 assert.equal(await p.locator('.lux-comet').count(),9);
 const fx=p.locator('.x144-win .x146-trophy');await fx.waitFor({state:'visible',timeout:900});
 await p.screenshot({path:path.join(out,'Halaman','22-Efek-kemenangan.png')});
 await p.waitForTimeout(1800);assert.equal(await fx.count(),0);
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>XMS144.mode()==='off');await p.evaluate(()=>XMS144.victory(document.getElementById('v134BotBoard'),'gambar','low'));
 assert.equal(await fx.count(),0);
 await p.emulateMedia({reducedMotion:'no-preference'});await p.evaluate(()=>XMS144.setMode('eco'));
 await p.waitForFunction(()=>XMS144.mode()==='eco');
 await p.evaluate(()=>XMS144.victory(document.getElementById('v134BotBoard'),'gambar','eco'));
 assert.equal(await fx.count(),0);
 console.log('PASS reduced motion and eco mode suppress victory effects');
 }finally{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'qa.json'),JSON.stringify({records,failures},null,2));await browser.close()}
 console.log(records.length,'captures and victory effect');assert.deepEqual(failures,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
