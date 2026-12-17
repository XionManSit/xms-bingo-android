const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const games=Object.keys(require('../xms-room133.js').prefixes);
assert.equal(games.length,21);
(async()=>{
 let target;
 for(let attempt=0;attempt<30;attempt++){
  try{
   const response=await fetch('http://127.0.0.1:9222/json/list',{signal:AbortSignal.timeout(2000)});
   if(response.ok){
    const targets=await response.json();
    target=targets.find(t=>t.type==='page'&&t.url.startsWith('https://localhost/')&&t.webSocketDebuggerUrl);
    if(target)break;
   }
  }catch(e){if(attempt===29)console.error('Last WebView target probe:',e.message);}
  await sleep(1000);
 }
 assert.ok(target?.webSocketDebuggerUrl,'No packaged WebView target after bounded readiness checks');
 const ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('CDP open timeout')),15000);ws.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});ws.addEventListener('error',()=>{clearTimeout(timer);reject(Error('CDP connection failed'));},{once:true});});
 let id=0;const pending=new Map(),errors=[],blocked=[],networkErrors=[];
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Fetch.requestPaused'){const p=m.params,url=p.request.url;const local=url.startsWith('https://localhost/')||url.startsWith('data:')||url.startsWith('blob:https://localhost/');if(!local)blocked.push(url);call(local?'Fetch.continueRequest':'Fetch.failRequest',local?{requestId:p.requestId}:{requestId:p.requestId,errorReason:'BlockedByClient'}).catch(e=>networkErrors.push(e.message));}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+(m.params.exceptionDetails.exception?.description||''));const cb=pending.get(m.id);if(cb){pending.delete(m.id);clearTimeout(cb.timer);m.error?cb.reject(Error(JSON.stringify(m.error))):cb.resolve(m.result);}});
 function call(method,params={}){return new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout '+method));},20000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});}
 async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 async function until(expression){for(let i=0;i<120;i++){try{if(await evaluate(expression))return;}catch(e){if(!/context|navigation/i.test(e.message))throw e;}await sleep(250);}throw Error('WebView condition timeout: '+expression);}
 try{
  await call('Page.enable');await call('Runtime.enable');
  // WebView navigator.onLine can report true on an emulator's virtual Ethernet.
  // Keep OS airplane mode and additionally deny every non-packaged network request.
  await call('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});

  await until("window.XMSOnline && window.XMSSlots && window.Capacitor?.Plugins?.XmsNative");
  assert.equal(await evaluate("XMSOnline.allowed()"),false);
  assert.equal(await evaluate("XMS145.embedded"),true);
  assert.equal(await evaluate("document.getElementById('frame-landing').contentDocument.querySelectorAll('.arena-game').length"),26);
  assert.equal(await evaluate("(()=>{try{XMSSlots.open('dragon')}catch{}return !!document.querySelector('#arcade155')})()"),false);
  assert.equal(await evaluate("(()=>{openPapan();XMS134.aiBoard();return !!document.querySelector('#v134BotBoard,#frame-papan[src]')})()"),false);
  console.log('PASS guest denial inside isolated WebView');
  for(const enable of [true,false]){
   await evaluate('Capacitor.Plugins.XmsNative.slotMode({enable:'+enable+'}).then(()=>true)');
   await until(enable?'innerWidth>innerHeight':'innerWidth<innerHeight');
   await sleep(900);
   const metrics=await evaluate('({width:innerWidth,height:innerHeight,ratio:devicePixelRatio})');
   const png=execFileSync('adb',['exec-out','screencap','-p'],{maxBuffer:16000000});
   const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
   assert.ok(width>0&&height>0&&png.length>4000);
   assert.equal(width>height,enable);
   assert.equal(metrics.width>metrics.height,enable);
   fs.writeFileSync('dist/'+(enable?'landscape':'portrait')+'.png',png);
   console.log('PASS XmsNative.slotMode',enable,metrics,'screenshot',width,height);
  }
  assert.deepEqual(networkErrors,[]);assert.deepEqual(errors,[]);
 }finally{ws.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
