// Network-isolated fixtures. Use the application, with no production connections.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const out=path.resolve(process.argv[2]||'qa-v155'),base='https://localhost/';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH||undefined,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const ctx=await b.newContext({serviceWorkers:'block',locale:'id-ID',reducedMotion:'no-preference'});
  const files=new Set(require('../web-files.json'));
  await ctx.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   return url.origin+'/'===base&&files.has(file)?r.fulfill({path:path.join(root,file)}):r.abort();
  });
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,150))});p.on('dialog',d=>d.dismiss());
  p.setDefaultTimeout(4600);
  const shot=async name=>{await p.waitForTimeout(110);await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
 await ctx.addInitScript(()=>{
  document.addEventListener('DOMContentLoaded',()=>{
   const css=document.createElement('style');css.textContent='button.a-column{align-items:start!important}';document.head.append(css);
  });
 });
 const {games,puzzle}=require('../xms-arcade155.js');
 await p.setViewportSize({width:844,height:390});
 await p.goto(base+'landing.html');
 await p.evaluate(()=>{window.getAuthUser=()=>({username:'Nara'});window.xmsApi=async()=>null;renderTampilanUser({username:'Nara'});arenaTab('games');});
 assert.equal(await p.locator('.arena-game-grid .arena-game').count(),26);
 await p.locator('.lux-categories').getByText('Arcade').click();
 assert.equal(await p.locator('.arena-game-grid .arena-game:visible').count(),5);
 await p.locator('.u-arcade button').first().click();await p.locator('.u-game').waitFor();await p.keyboard.press('Escape');
 await p.goto(base+'offline.html');
 await p.locator('.a-pick').first().click();
 await p.getByLabel('Kode tantangan').fill('GF004218');await p.getByText('Buka tantangan').click();
 const ctrl=label=>p.locator('.u-game').getByText(label,{exact:true}).click();
 for(const g of games){
  if(g.id!=='golden'){
   await p.locator('.a-pick').first().click();await p.locator('.a-choice.'+g.id).click();
  }
  await p.locator('.a-column').first().waitFor();
  const read=()=>p.locator('.u-game header button').nth(1).textContent(),a=puzzle(await read());
  assert.equal(a.g.id,g.id);
  await ctrl('Aturan');await p.evaluate(()=>XMS155.backTarget()());await p.locator('.u-game[open]').waitFor();
  await ctrl('Petunjuk');assert.equal(await p.locator('.a-column:first-child:focus').count(),1);
  await ctrl('Ulang');
  await p.waitForTimeout(350);
  await shot('game-'+g.id);
  for(const [width,height] of [[320,640],[768,1024],[640,320],[844,390]]){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
   assert(await p.locator('.a-column').evaluateAll(items=>items.every(b=>{
    const r=b.getBoundingClientRect(),icon=b.querySelector('i');
    const cells=Array.from(b.querySelectorAll('.a-cell'),cell=>cell.getBoundingClientRect());
    if(cells.some((c,i)=>c.height<17||i>0&&c.top<cells[i-1].bottom||c.bottom>r.bottom))return false;
    return r.width>=44&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&icon.clientWidth>=15&&icon.clientWidth===icon.clientHeight&&getComputedStyle(icon).backgroundImage.includes(".webp");
   })),g.id+' layout '+width);
  }
  assert(await p.locator('.u-game').evaluate(n=>n.scrollWidth<=n.clientWidth&&n.scrollHeight<=n.clientHeight+2));
  while(!a.solved()){
   const i=a.hint();await p.locator('.a-column').nth(i).click();a.spin(i);await p.waitForTimeout(110);
  }
  await p.locator('.won').waitFor();assert.equal(await p.locator('.match').count(),g.cols);
  if(g.id==='mega')await shot('victory');
  await ctrl('Papan baru');assert.equal(await p.locator('.won').count(),0);
  await ctrl('Keluar');await p.locator('.u-game').waitFor({state:'detached'});
  console.log('PASS',g.title,a.steps);
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
