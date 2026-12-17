// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Worlds');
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
  const shot=name=>p.screenshot({path:path.join(out,name+'.png'),animations:'allow'});
  await c.setOffline(true);
  await p.goto(origin+'index.html');
  await p.locator('#splash').waitFor({state:'hidden',timeout:15000});
  assert(await p.evaluate(()=>!navigator.onLine&&!XMSSlots.practice&&!XMSSlots.choose&&!XMSOnline.allowed()));
  await c.setOffline(false);
  await p.evaluate(require('./v155-account-fixture.cjs'));
  await p.waitForFunction(()=>XMSOnline.allowed());
  await p.evaluate(()=>{
   XMS144.setMode('balanced');
   localStorage.setItem('slot155.music','26');localStorage.setItem('xms_suara','ON');localStorage.setItem('xms_musik','ON');
   window.moves=0;window.notes=[];window.traces=[];
   const start=OscillatorNode.prototype.start;
   OscillatorNode.prototype.start=function(...a){notes.push([this.type,this.frequency.value]);return start.apply(this,a);};
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(...a){if(this.classList.contains('a-triumph'))traces.push(this.className);return animate.apply(this,a);};
   window.fakeRound=(id,row)=>{
    const [c,h]=XMSSpin.sizes[id],a=Array(c*h).fill(4); // scatter outside the tracks never counts
    XMSSpin.tracks(id).flat().forEach((index,i)=>a[index]=row[i]??i%3+1);
    const result=XMSSpin.score(a,id,0);
    qaNext=result;
    return result.prize;
   };
  });
  const v=p.locator('#arcade155'),spin=v.locator('footer button.gold');
  const wait=()=>p.waitForFunction(()=>!!document.querySelector('#arcade155 footer button.gold:enabled'));
  const world=()=>v.getAttribute('data-world');
  const opened=id=>p.evaluate(id=>XMSSlots.open(id),id);
  const back=async()=>{await p.evaluate(()=>XMS137.back());await v.waitFor({state:'detached'});};
  async function round(id,row){
   await wait();
   const prize=await p.evaluate(([id,row])=>fakeRound(id,row),[id,row]);
   await spin.click();
   await p.waitForFunction(prize=>document.querySelector('.a-status').textContent.includes('Hadiah '+prize),prize);
   return prize;
  }
  const trigger=[4,4,4,2,3],plain=[4,4,1,2,3];
  const ids=require('../xms-arcade155.js').games.map(g=>g.id);
  for(const id of ids){
   await p.setViewportSize({width:844,height:390});await opened(id);await wait();
   assert.equal(await world(),'main');
   await round(id,plain);await wait();assert.equal(await world(),'main');
   await p.evaluate(()=>{notes.length=0;});
   await round(id,trigger);await v.locator('.a-cross[data-direction=in]').waitFor();
   await p.waitForTimeout(325);await shot(id+'-gate');
   await p.waitForTimeout(455);await shot(id+'-arrival');await wait();
   assert.equal(await world(),'bonus');assert.equal(await spin.innerText(),'Free Spin');
   const state=await v.evaluate(async v=>{
    const bg=getComputedStyle(v.querySelector('.a-sky')).backgroundImage;
    const img=new Image();img.src=bg.split('"')[1];await img.decode();
    return {bg:img.src.split('/').pop(),width:img.naturalWidth,notes:notes.length,frame:v.classList.contains('bonus155'),name:v.querySelector('strong').textContent};
   });
   assert(state.frame&&state.notes>=6&&state.width===1280&&state.bg===('arc-'+id+'-bonus.webp'),JSON.stringify(state));
   await shot(id+'-bonus');await p.setViewportSize({width:390,height:844});await p.waitForTimeout(185);
   assert(await v.evaluate(v=>v.scrollHeight<=v.clientHeight+1&&v.scrollWidth<=v.clientWidth+1));await shot(id+'-portrait');
   const a=await round(id,[1,1,1,2,3]);await wait();assert.equal(a,10);
   await back();await opened(id);await wait();
   assert.equal(await world(),'bonus');
   assert.match(await v.locator('header small').innerText(),/Free 2/);
   await p.setViewportSize({width:844,height:390});
   const b=await round(id,[1,1,1,1,2]);await wait();assert.equal(b,25);
   const d=await round(id,plain);assert.equal(d,0);
   await v.locator('.a-cross[data-direction=out]').waitFor();await wait();
   assert.equal(await world(),'main');
   assert.match(await v.locator('.a-summary').innerText(),/3 Free Spin · Hadiah 35/);
   assert.equal(await p.evaluate(id=>localStorage.getItem('slot155.practice.v2.'+id),id),null);
   await shot(id+'-summary');
   for(const [name,row] of [['Mega',[3,3,3,3,3]],['Super',[1,1,1,1,1,2,2,2,2,2]]]){
    await round(id,row);await wait();await p.waitForTimeout(390);await shot(id+'-'+name);
    assert.equal(await v.getAttribute('data-tier'),name+' Win');
   }
   await back();
   console.log('PASS world, both directions, two scatters rejected, portrait, restoration, 3 free = 35, audio',id,JSON.stringify(state));
  }
  assert.equal(await p.evaluate(()=>new Set(traces).size),15);
  await opened('mega');await wait();await round('mega',trigger);
  await v.locator('.a-cross').waitFor();await v.getByText('Lewati',{exact:true}).click();await wait();
  assert.equal(await world(),'bonus');assert.equal(await v.locator('.a-cross').count(),0);
  await v.getByText('Aturan',{exact:true}).click();
  const panel=p.locator('.u-dialog');
  for(const m of ['eco','balanced','ultra','auto'])await panel.getByLabel('Kualitas grafis').selectOption(m);
  await panel.getByLabel('Hemat baterai').check();
  await panel.getByLabel('Getaran').uncheck();
  await panel.locator('input[type=range]').evaluateAll(els=>els.forEach(e=>{e.value=0;e.dispatchEvent(new Event('input'));}));
  await panel.getByText('Tutup').click();
  await p.evaluate(()=>{notes.length=0;});
  await round('mega',trigger);await wait();
  assert.match(await v.locator('header small').innerText(),/Free 5/);
  assert.equal(await p.evaluate(()=>notes.length),0);
  await back();
  await p.evaluate(()=>localStorage.setItem('slot155.practice.v2.mega',JSON.stringify({at:Date.now(),chain:[[0,[4,4,4]]]})));
  await opened('mega');await wait();assert.equal(await world(),'bonus');assert.match(await v.locator('header small').innerText(),/Free 5/);await back();
  assert.deepEqual(errors,[]);assert(await p.evaluate(async()=>(await XMSWallet.request()).entries.length>=35));
  console.log('PASS 15 distinct tier scenes, skip, retrigger, mute, battery saver, old local record ignored, synthetic wallet restored');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
