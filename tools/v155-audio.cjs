// Chromium, embedded files only. Synthetic profile and stubbed API after signed-out checks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Audio');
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
   const ctx=window.AudioContext,conn=AudioNode.prototype.connect,disc=AudioNode.prototype.disconnect;
   const nodes=new Set(),counts={};
   const contexts=[];
   window.AudioContext=class extends ctx{constructor(...args){super(...args);contexts.push(this);}};
   AudioNode.prototype.connect=function(...args){
    nodes.add(this);const key=this.constructor.name;counts[key]=(counts[key]||0)+1;
    return conn.apply(this,args);
   };
   AudioNode.prototype.disconnect=function(...args){nodes.delete(this);return disc.apply(this,args);};
   window.measureAudio=()=>({active:[...nodes].filter(node=>node.context.state!=='closed').length,
    pending:nodes.size,contexts:contexts.map(c=>c.state),counts});
   localStorage.setItem('slot155.music','0');localStorage.setItem('slot155.fx','60');
   localStorage.setItem('xms_suara','ON');localStorage.setItem('xms_musik','ON');
  });
  const v=p.locator('#arcade155');
  const open=async()=>{await p.evaluate(()=>XMSSlots.open('dragon'));await v.locator('footer .gold:enabled').waitFor();};
  const close=async()=>{await p.evaluate(()=>XMS137.back());await v.waitFor({state:'detached'});};
  const play=async()=>{await v.locator('footer .gold').click();await v.locator('footer .gold:enabled').waitFor();};
  await open();
  for(let j=0;j<3;j++)await play();
  await p.waitForFunction(()=>measureAudio().pending===0);
  const effects=await p.evaluate(()=>measureAudio());
  assert(effects.counts.StereoPannerNode>=6);
  assert.equal(effects.counts.GainNode,effects.counts.OscillatorNode);
  console.log('PASS completed voices, gain and shared stereo nodes released',JSON.stringify(effects));
  await close();
  await p.evaluate(()=>{localStorage.setItem('slot155.fx','0');localStorage.setItem('slot155.music','33');});
  await open();await play();await p.waitForTimeout(970);
  const music=await p.evaluate(()=>measureAudio());
  assert(music.counts.OscillatorNode>effects.counts.OscillatorNode);
  assert.equal(music.counts.StereoPannerNode,effects.counts.StereoPannerNode);
  assert(music.active<=4);
  await close();
  await p.evaluate(()=>localStorage.setItem('slot155.music','0'));
  await open();await play();await close();
  const mute=await p.evaluate(()=>measureAudio());
  assert.equal(mute.contexts.length,2);assert(mute.contexts.every(s=>s==='closed'));
  assert.equal(mute.active,0);assert.equal(mute.pending,0);
  assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('reels-open155')),false);
  assert.deepEqual(errors,[]);
  console.log('PASS music-only, mute without extra AudioContext, close, catalog visible',JSON.stringify(mute));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
