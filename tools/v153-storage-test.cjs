// Exercise both packaged web layers on the Capacitor origin across a browser restart.
// Only local files are served. No Firebase account, APK or external network is used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const oldRoot = process.argv[2];
assert.ok(oldRoot,'Pass the extracted V154 source directory after preparing both www/ folders');
const newRoot = path.resolve(__dirname,'..');
const readConfig = root=>JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
const old = readConfig(oldRoot), next = readConfig(newRoot);
assert.equal(old.appId,next.appId);
assert.deepEqual(old.server,next.server);
const origin = old.server.androidScheme+'://'+old.server.hostname;
assert.equal(origin,'https://localhost');
const preferences = {
  xms_tema:'retro',xms_suara:'OFF',xms_musik:'OFF',xms_hemat_data:'ON',
  xms_android137:JSON.stringify({vibration:false,invite:false,turn:true,system:false,battery:true})
};
const data = {
  ...preferences, xms_motion144:'balanced',xms_device_id:'demo-device',xms_last_user:'pemainlama',
  xms_misi:JSON.stringify({streak:7,game:['catur']}),xms_tutor:'1',
  xms138_replay_demo:JSON.stringify({round:{game:'ttt',frames:[{step:3}]}}),
  xms139_notices_demo:JSON.stringify([{text:'Undangan uji'}])
};
async function open(profile,root,version,work) {
  const context = await chromium.launchPersistentContext(profile,{
    executablePath:process.env.XMS_CHROMIUM_PATH,viewport:{width:480,height:960},headless:true,serviceWorkers:'block',
    args:['--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try {
    const dir=path.join(root,'www');
    const files=new Set(fs.readdirSync(dir));
    await context.route('**/*',route=>{
      const url=new URL(route.request().url()), name=url.pathname.slice(1);
      return url.origin===origin && files.has(name) ?
        route.fulfill({path:path.join(dir,name),headers:{'Cache-Control':'no-store'}}) : route.abort();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(origin+'/index.html');
    await page.locator('#splash').waitFor({state:'hidden'});
    assert.deepEqual(await page.evaluate(()=>[location.origin,XMS145.embedded,VERSI_SHELL]),[origin,true,version]);
    return await work(page);
  } finally { await context.close(); }
}
async function menu(page) {
  await page.locator('#btnMenuShell').click();
  await page.locator('summary').filter({hasText:'Tampilan & pengaturan'}).click();
  return page.locator('#btnSuaraShell');
}
async function check(page) {
  assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(data)),data);
  assert.deepEqual(await page.evaluate(()=>[xmsTemaAktif(),xmsSuaraAktif(),xmsHematAktif(),XMS137.battery()]),['retro',false,true,true]);
  assert.match(await (await menu(page)).innerText(),/Suara: OFF/);
}
(async()=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'xms-embedded-'));
  try {
    const backup=await open(profile,oldRoot,'V154',async page=>{
      const sound=await menu(page);
      assert.match(await sound.innerText(),/Suara: ON/);
      await sound.click();
      assert.match(await sound.innerText(),/Suara: OFF/);
      return page.evaluate(items=>{
        for (const [key,value] of Object.entries(items)) if(key!=='xms_suara') localStorage.setItem(key,value);
        return XMS141Core.encode(localStorage);
      },data);
    });
    assert.deepEqual(JSON.parse(backup).settings,preferences);
    await open(profile,newRoot,'V155',async page=>{
      await check(page);
      console.log('PASS V154 to V155 packaged web restart: 12 local entries including preferences, device ID, missions, replays and notices');
      const restored=await page.evaluate(value=>{
        for (const key of XMS141Core.keys) localStorage.removeItem(key);
        const count=XMS141Core.restore(localStorage,value);
        return [count,JSON.parse(XMS141Core.encode(localStorage)).settings];
      },backup);
      assert.deepEqual(restored,[5,preferences]);
    });
    await open(profile,newRoot,'V155',check);
    console.log('PASS V154 settings backup restored, other local data retained after second restart (Chromium, no Android runtime or real account)');
  } finally { fs.rmSync(profile,{recursive:true,force:true}); }
})().catch(e=>{console.error(e);process.exitCode=1;});
