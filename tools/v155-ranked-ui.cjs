// Host-resolver is disabled. Forward only the test endpoint to the loopback emulator handler.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
module.exports=async({url,a,b,send})=>{
 assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/xms138Ranked$/);
 const browser=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const root=path.resolve(__dirname,'../www'),files=new Set(fs.readdirSync(root));
  const c=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
  const target='https://asia-southeast1-demo-xms-v155.cloudfunctions.net/xms138Ranked';
  const errors=[];
  await c.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),file=u.pathname.slice(1);
   if(u.href===target&&req.method()==='POST'){
    assert.equal(req.headers()['x-firebase-appcheck'],'demo-proof');
    assert.equal(req.headers().authorization,'Bearer demo-user');
    const result=await send(a,req.postDataJSON().data);
    return route.fulfill({json:{result},headers:{'Access-Control-Allow-Origin':'https://localhost'}});
   }
   return u.origin==='https://localhost'&&files.has(file)?route.fulfill({path:path.join(root,file)}):route.abort();
  });
  const p=await c.newPage();p.setDefaultTimeout(7500);
  p.on('pageerror',e=>errors.push(e.message.slice(0,100)));
  p.on('dialog',d=>d.dismiss());
  await p.goto('https://localhost/index.html');
  await p.locator('#splash').waitFor({state:'hidden',timeout:12500});
  await p.evaluate(require('./v155-account-fixture.cjs'));
  await p.evaluate(async()=>{
   window.DB='https://demo-xms-v155-default-rtdb.firebaseio.com';
   window.xmsToken=async()=> 'demo-user';
   frameWindow('frame-landing').firebase.appCheck=()=>({getToken:async()=>({token:'demo-proof'})});
   const api=window.xmsApi;
   window.xmsApi=async(m,k)=>k.includes('/serverConfig')?{ranked:true,project:'demo-xms-v155'}:api(m,k);
   XMS134.identity=async()=>true;
   await XMS138.ranked();
  });
  const dlg=p.locator('#xms138Dialog'),click=name=>dlg.getByRole('button',{name,exact:true}).click();
  await click('Buat · Tic Tac Toe');
  await dlg.getByText(/Menunggu lawan/).waitFor();
  const id=(await dlg.locator('h2').innerText()).match(/RT[A-Z0-9]{6}/)[0];
  await send(b,{op:'join',id});
  await click('Muat ulang');
  for(let i=0;i<3;i++){
   await dlg.getByText('Giliran kamu').waitFor();
   await click('Petak '+(i+1)+' · kosong');
   if(i<2){
    await dlg.getByText('Giliran lawan').waitFor();
    await send(b,{op:'move',id,version:i*2+1,i:i+3});
    if(!i){
     await p.evaluate(()=>XMS138.ranked());
     assert.equal(await dlg.locator('input').inputValue(),id);
     await click('Lanjutkan room');
    }else await click('Muat ulang');
   }
  }
  await dlg.getByText('Kamu menang').waitFor();
  if(process.env.XMS_EVIDENCE)await p.screenshot({path:path.join(process.env.XMS_EVIDENCE,'ranked.png')});
  await p.evaluate(()=>XMS138.ranked());
  await click('Peringkat · Tic Tac Toe');
  await dlg.getByText(/player · 2 menang/).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS verified UI create, join, moves, resume, result and leaderboard via emulator');
 }finally{await browser.close();}
};
