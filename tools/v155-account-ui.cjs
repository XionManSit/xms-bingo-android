// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Account');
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
   window.moves=0;window.animated=new Set();window.columnsMoved=new Set();window.notes=[];window.traces=[];
   const play=OscillatorNode.prototype.start,move=Element.prototype.animate;
   OscillatorNode.prototype.start=function(...args){notes.push(this.frequency.value);return play.apply(this,args);};
   Element.prototype.animate=function(...args){
    moves++;
    if(this.matches('.a-column')){columnsMoved.add(this);this.querySelectorAll('.a-glyph').forEach(g=>animated.add(g));}
    if(this.matches('.a-glyph'))animated.add(this);
    return move.apply(this,args);
   };
   XMS144.setMode('balanced');localStorage.setItem('slot155.music','30');localStorage.setItem('xms_suara','ON');localStorage.setItem('xms_musik','ON');
  });
  for(const g of require('../xms-arcade155.js').games){
   await p.setViewportSize({width:390,height:844});
   await p.evaluate(id=>frameWindow('frame-landing').document.querySelector('.u-arcade[data-game="'+id+'"] button').click(),g.id);
   const v=p.locator('#arcade155[data-mode=account]');
   await v.waitFor();await p.waitForFunction(()=>!!document.querySelector('#arcade155 footer .gold:enabled'));
   await p.setViewportSize({width:844,height:390});
   await p.waitForTimeout(350);
   await shot(g.id);
   assert.equal(await v.locator('.a-cell i').evaluateAll(items=>new Set(items.map(i=>i.dataset.tile)).size),10);
   assert(await v.locator('.a-cell i').evaluateAll(items=>items.every(i=>{
    const rule=getComputedStyle(i);
    return rule.backgroundImage.includes(Number(i.dataset.tile)>=5?'-natural.webp':i.closest('.u-game').dataset.game+'.webp')&&parseFloat(rule.backgroundPositionX)===(Number(i.dataset.tile)%5)*25;
   })));
   assert.equal(await v.locator('.a-cell:not(.inactive)').count(),15);
   assert.equal(await v.locator('.a-cell').count(),g.cols*g.h);
   assert(await v.locator('.a-cell').evaluateAll(cs=>cs.every(e=>Math.abs(e.offsetHeight-e.offsetWidth)<=1)));
   await v.getByText('Aturan',{exact:true}).click();await p.locator('table.prizes').waitFor();
   assert.equal(await p.locator('.slot-legend i').count(),10);
   await shot(g.id+'-table');await p.evaluate(()=>XMS155.backTarget()());
   await p.evaluate(()=>{notes.length=0;moves=0;animated.clear();columnsMoved.clear();});
   await v.getByText('Spin · 10',{exact:true}).click();
   await p.waitForFunction(()=>document.querySelector('.a-status')?.textContent.includes('Hadiah'));
   const coverage=await p.evaluate(()=>[columnsMoved.size,animated.size,notes.length]);
   assert.equal(coverage[0],g.cols);assert.equal(coverage[1],g.cols*g.h);assert(coverage[2]>=2);
   console.log('PASS balanced column coverage',g.id,coverage[0],coverage[1]);
   await p.waitForTimeout(600);
   await p.evaluate(()=>{XMS144.setMode('ultra');notes.length=0;moves=0;animated.clear();columnsMoved.clear();});
   await v.getByText('Spin · 10',{exact:true}).click();
   // Let normal effects run. Skip is checked in v155-world-ui.cjs.
   await p.waitForFunction(()=>document.querySelector('.a-status')?.textContent.includes('Hadiah'));
   await p.waitForTimeout(600);
   const m=await p.evaluate(()=>{
    const v=document.querySelector('.u-game'),id=v.dataset.game,[c,h]=XMSSpin.sizes[id],a=[];
    v.querySelectorAll('.a-column').forEach((col,i)=>col.querySelectorAll('.a-glyph').forEach((glyph,y)=>a[i+c*y]=Number(glyph.dataset.tile)));
    const visible=[...v.querySelectorAll('.a-column')].flatMap((col,i)=>[...col.children].flatMap((e,y)=>e.classList.contains('inactive')?[]:[i+c*y])).sort((a,b)=>a-b).join();
    const phase=Array.from({length:h*(c-4)},(_,j)=>j).find(j=>XMSSpin.tracks(id,j).flat().sort((a,b)=>a-b).join()===visible);
    const actual=XMSSpin.score(a,id,phase);
    return {notes:notes.length,moves,actual:actual.prize,shown:v.querySelector('.a-status').textContent,tier:v.dataset.tier||'',expected:actual.tier||(actual.scatter>=3?'Scatter':''),won:v.classList.contains('won')};
   });
   assert.equal(m.tier,m.expected);assert.equal(m.won,m.actual>0);
   assert.equal(Number(m.shown.match(/Hadiah (\d+)/)[1]),m.actual);
   assert(m.notes>=2&&m.moves>=g.h*g.cols);
   assert.equal(await p.evaluate(()=>animated.size),g.h*g.cols);
   await p.evaluate(()=>XMS144.setMode('balanced'));
   console.log('PASS',g.id,JSON.stringify(m));
   await v.getByText('Riwayat',{exact:true}).click();const latest=p.locator('.u-dialog details[data-kind=spin]').first();await latest.waitFor();assert((await latest.innerText()).includes(g.id));
   await p.evaluate(()=>XMS155.backTarget()());
   await p.waitForFunction(()=>!document.querySelector('#arcade155 footer .gold').disabled);
   const classes=await p.evaluate(async id=>{
    const original=qaNext,[c,h]=XMSSpin.sizes[id],active=XMSSpin.tracks(id).flat();
    const results=[];
    try{
     for(const [name,row] of [['Normal Win',[5,6,0,2,3]],['Big Win',[7,2,8,0,9]],['Mega Win',[3,9,3,9,3]],['Super Win',[5,6,1,1,0,2,8,7,2,2]],['Scatter',[4,4,4,2,3]],['Bonus',[4,4,4,4,3]]]){
      const a=Array(c*h).fill(3);active.forEach((idx,i)=>a[idx]=row[i]??i%3+1);
      const r=XMSSpin.score(a,id);qaNext=r;
      await new Promise(resolve=>setTimeout(resolve,360));
      const v=document.querySelector('.u-game'),btn=v.querySelector('footer button.gold');
      const before=notes.length;
      btn.click();
      await new Promise(resolve=>setTimeout(resolve,695));
      if(!v.querySelector('.a-status').textContent.includes('Hadiah '+r.prize)||notes.length<=before)throw Error('Audio or prize mismatch '+name);
      if(['Bonus','Scatter'].includes(name)){
       if(!v.querySelector('.a-status').textContent.includes(name))throw Error(name);
      }else if(v.dataset.tier!==name)throw Error(name);
      if(name==='Scatter'||name==='Bonus'){
       Array.from(v.querySelectorAll('footer button')).find(b=>b.textContent==='Lewati').click();
       await new Promise(resolve=>setTimeout(resolve,70));
      }
      results.push([name,r.prize,notes.length-before,v.getAnimations({subtree:true}).length]);
     }
    }finally{qaNext=original;}
    return results;
   },g.id);
   console.log('PASS fixed outcome presentation',g.id,JSON.stringify(classes));
   await v.getByText('Keluar',{exact:true}).click();await v.waitFor({state:'detached'});
  }
  assert.deepEqual(errors,[]);assert(await p.evaluate(async()=>(await XMSWallet.request()).entries.length>=35));
  console.log('PASS five account screens, rules, synthetic history, Web Audio and motion');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
