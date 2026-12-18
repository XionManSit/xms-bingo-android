// Real SDK and shipped forms. Only the two local demo emulators can receive requests.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const app=path.resolve(__dirname,'../www'),out=path.resolve(process.argv[2]||'qa-v155','Auth');
const origin='https://localhost',legacy=process.env.XMS_V154_WWW;
let source=legacy||app,files=new Set(fs.readdirSync(source)),legacyClockErrors=0;
const auth=process.env.FIREBASE_AUTH_EMULATOR_HOST,db=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
assert.match(auth||'',/^127\.0\.0\.1:\d+$/);assert.match(db||'',/^127\.0\.0\.1:\d+$/);
const project='demo-xms-v155';assert.equal(process.env.GCLOUD_PROJECT,project);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XMS_CHROMIUM_PATH,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
 const name='qa'+randomUUID().slice(0,8),email=name+'@example.invalid',pass=randomUUID();
 const denied=[],errors=[];let authPosts=0;
 async function visit(){
  const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},locale:'id-ID'});
  await c.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),file=u.pathname.slice(1);
   if(u.origin===origin&&files.has(file)){
    if(!file.endsWith('.html'))return r.fulfill({path:path.join(source,file)});
    let body=fs.readFileSync(path.join(source,file),'utf8').replace(/https:\/\/[-.\w]+\.firebasedatabase\.app/g,origin+'/db');
    if(file==='landing.html'){
     const start=body.indexOf('_xmsAuthApp = firebase.initializeApp({');
     assert(start>0);const end=body.indexOf('});',start)+3;
     body=body.slice(0,start)+"_xmsAuthApp=firebase.initializeApp({apiKey:'demo',projectId:'"+project+"',authDomain:'localhost'});firebase.auth().useEmulator('http://"+auth+"',{disableWarnings:true});"+body.slice(end);
    }
    return r.fulfill({contentType:'text/html',body});
   }
   if(u.origin==='http://'+auth){
    if(req.method()==='POST')authPosts++;
    const res=await fetch(u,{method:req.method(),headers:{'content-type':'application/json'},body:req.postData()||undefined,redirect:'error'});
    if(!res.ok)console.log('Auth response',res.status,u.pathname.split(':').pop());
    return r.fulfill({status:res.status,body:await res.text(),headers:{'content-type':'application/json','access-control-allow-origin':origin}});
   }
   if(u.origin!==origin||!u.pathname.startsWith('/db/'))return r.abort();
   const url=new URL('http://'+db+u.pathname.slice(3));url.search=u.search;url.searchParams.set('ns',project+'-default-rtdb');
   assert.equal(url.host,db);
   const headers={'content-type':'application/json'};
   for(const h of ['x-firebase-etag','if-match'])if(req.headers()[h])headers[h]=req.headers()[h];
   const res=await fetch(url,{method:req.method(),headers,body:req.postData()||undefined,redirect:'error'});
   if(!res.ok&&source===legacy&&u.pathname==='/db/.info/serverTimeOffset.json'&&res.status===400)legacyClockErrors++;
   else if(!res.ok)denied.push([req.method(),u.pathname.split('/').slice(0,4).join('/'),res.status]);
   return r.fulfill({status:res.status,body:await res.text(),headers:{'content-type':'application/json',etag:res.headers.get('etag')||'',date:res.headers.get('date')||''}});
  });
  const p=await c.newPage();
  p.on('pageerror',e=>errors.push(e.name));p.on('dialog',d=>d.dismiss());p.setDefaultTimeout(8400);
  await p.goto(origin+'/index.html');await p.locator('#splash').waitFor({state:'hidden',timeout:15500});
  const l=p.frameLocator('#frame-landing');await l.locator('#areaTombolLoginDaftar').waitFor();
  const shot=id=>p.screenshot({path:path.join(out,id+'.png'),animations:'disabled'});
  return {p,l,c,shot};
 }
 try{
  const {p,l,c,shot}=await visit();
  await shot('tamu');
  const guest=l.locator('#areaTombolLoginDaftar button');assert.equal(await guest.count(),2);
  await guest.last().click();await l.locator('#emailDaftar').waitFor();await shot('daftar');
  await l.locator('#emailDaftar').fill(email);await l.locator('#daftarPass').fill(pass);
  await l.locator('#btnLanjutDaftar').click();
  await l.locator('#daftarUser').fill('admin');await l.locator('#btnLanjutDaftar').click();
  await l.locator('#msgDaftar').filter({hasText:'tidak tersedia'}).waitFor();
  await l.locator('#daftarUser').fill(name);await shot('username');
  await l.locator('#btnLanjutDaftar').click();await l.locator('#btnDaftarEmail').waitFor();
  await shot('avatar');await l.locator('#btnDaftarEmail').click();
  const identity=async p=>{
   try{await p.waitForFunction(()=>XMSOnline.allowed());}
   catch(e){
    console.log('Auth forms',await p.evaluate(()=>{const f=frameWindow('frame-landing');return ['msgDaftar','msgMasuk','emailPopupIsi'].map(id=>f.document.getElementById(id)?.textContent.replace(/[a-z0-9]+@\S+/ig,'[demo]').slice(0,120));}));
    throw e;
   }
   const u=await p.evaluate(()=>({uid:xmsUid(),name:getAuthUser().username,admin:XMSOnline.allowed('admin')}));
   assert.equal(u.name,name);assert.equal(u.admin,false);assert(u.uid);return u.uid;
  };
  if(legacy){
   const upgrade=()=>{source=app;files=new Set(fs.readdirSync(app));};
   await require('./v155-migrate.cjs')({p,shot,name,email,upgrade,identity,project});
   await c.close();assert.deepEqual(errors,[]);assert.deepEqual(denied,[]);
   console.log('PASS V155 no denied database requests. Legacy clock HTTP 400',legacyClockErrors);
   return;
  }
  const id=await identity(p);await shot('masuk-otomatis');
  console.log('PASS real registration and automatic login, player role only');
  await c.close();
  for(const login of [name,email]){
   const t=await visit();await t.l.locator('#areaTombolLoginDaftar button').first().click();await t.l.locator('#masukUser').waitFor();
   if(login===name)await t.shot('masuk');
   await t.l.locator('#masukUser').fill(login);await t.l.locator('#masukPass').fill(pass);
   await t.l.locator('#btnMasukEmail').click();
   assert.equal(await identity(t.p),id);
   await t.c.setOffline(true);await t.p.waitForFunction(()=>!XMSOnline.allowed());
   await t.c.close();
  }
  // Request a reset through the shipped UI. Firebase emulates delivery inside
  // the isolated project. No email, credentials, URL or code are logged.
  const reset=await visit(),nextPass=randomUUID();
  await reset.l.locator('#areaTombolLoginDaftar button').first().click();
  await reset.l.locator('#modalMasuk button').filter({hasText:/Lupa password/i}).first().click();
  await reset.l.locator('#lupaUser').fill(email);
  await reset.l.locator('#btnLupaPassword').click();
  await reset.l.locator('#msgLupa').filter({hasText:/periksa inbox/i}).waitFor();
  await reset.shot('reset');
  const oob=await fetch('http://'+auth+'/emulator/v1/projects/'+project+'/oobCodes',{redirect:'error'});
  assert.equal(oob.status,200);
  const codes=(await oob.json()).oobCodes.filter(v=>v.requestType==='PASSWORD_RESET'&&v.email===email);
  assert.equal(codes.length,1);
  await reset.p.evaluate(async({code,newValue})=>{
   const sdk=frameWindow('frame-landing').firebase.auth();
   await sdk.confirmPasswordReset(code,newValue);
  },{code:codes[0].oobCode,newValue:nextPass});
  await reset.c.close();
  const fresh=await visit();
  await fresh.l.locator('#areaTombolLoginDaftar button').first().click();
  await fresh.l.locator('#masukUser').fill(name);await fresh.l.locator('#masukPass').fill(nextPass);
  await fresh.l.locator('#btnMasukEmail').click();
  assert.equal(await identity(fresh.p),id);
  await fresh.p.evaluate(async()=>{
   await frameWindow('frame-landing').firebase.auth().signOut();
   await XMSOnline.changed();
  });
  assert(await fresh.p.evaluate(()=>!xmsUid()&&!XMSOnline.allowed()));
  await fresh.c.close();
  console.log('PASS emulator reset request, simulated delivery, SDK reset, new sign-in, identical UID and sign-out guard');
  assert(authPosts>=4);assert.deepEqual(errors,[]);assert.deepEqual(denied,[]);
  console.log('PASS independent browser contexts with username and email, UID retained, offline rejected. Auth requests',authPosts,'RTDB denials',denied.length);
 }finally{
  if(denied.length||errors.length)console.log('Diagnostics',JSON.stringify({denied:denied.slice(0,8),errors,authPosts}));
  await b.close();
 }
})().catch(e=>{console.error(e.name,e.message.slice(0,170),e.stack?.match(/v155-auth-ui.cjs:\d+/)?.[0]);process.exitCode=1;});
