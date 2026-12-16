// Exercise the real landing-page login with synthetic users on the RTDB emulator.
// The sign-in dialog and Firebase Auth are simulated, never connected to an account.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {initializeTestEnvironment} = require('@firebase/rules-unit-testing');
const {ref, get, set} = require('firebase/database');
function section(file, start, end) {
  const html = fs.readFileSync(file, 'utf8');
  const i = html.indexOf(start), j = html.indexOf(end, i + 1);
  assert.ok(i >= 0 && j > i, 'Missing application code in ' + file);
  return html.slice(i, j);
}
const login = section('landing.html','function xmsEmailKey(email)', 'function xmsPesanErrorAuth(')
  + section('landing.html','function xmsLoginIdentifier(raw)', 'var _xmsDaftarTerakhir');
const transactions = section('index.html','async function xmsTransaksi(', 'async function xmsBuatRoom(');

async function test(env, name, options = {}) {
  const email = name+'@example.test', uid = 'test-'+name;
  const user = {uid,email,emailVerified:options.verified !== false};
  const key = name+'_at_example,test';
  const indexPath = 'config/emailIndex/'+key, profilePath = 'config/users/'+name;
  const old = {username:name,email,role:options.host?'host':'player',createdAt:1500000000000,
    nama:'Nama lama',avatar:'⭐',settings:{warna:'biru'},...options.profile};
  const history = {main:42,menang:9,game:{ttt:{m:3,w:1}}};
  const seed = {'statistik':{[name]:history},config:{}};
  if (!options.empty) seed.config[options.host?'hosts':'users'] = {[name]:old};
  if (!options.missingIndex) seed.config.emailIndex = {[key]:options.boundIndex?{username:name,uid}:{username:name}};
  await env.withSecurityRulesDisabled(ctx=>set(ref(ctx.database()),seed));
  const db = env.authenticatedContext(uid,{email,email_verified:user.emailVerified}).database();
  let saved = null, changed = false, attempts = 0;
  const messages = [], writes = [];
  const fields = {masukUser:{value:options.useEmail?email:name},masukPass:{value:'fixture'},btnMasukEmail:{}};
  const pathOf = path=>path.replace(/^\//,'').replace(/\.json$/,'');
  async function apiReq(method,path,body) {
    const target = pathOf(path);
    try {
      if (method === 'GET') return (await get(ref(db,target))).val();
      assert.equal(method,'PUT');
      await set(ref(db,target),JSON.parse(JSON.stringify(body)));
      writes.push(target);
    } catch (e) {
      if (/permission.denied/i.test(e.message)) e.status=403;
      throw e;
    }
  }
  // Transport adapter for the application's conditional PUT loop. Inject a
  // single stale read to check that a second edit survives the retry.
  const parent = vm.createContext({
    setAuthUser:u=>{saved=u;}, xmsUid:()=>uid,
    xmsRequest:async (method,path,body,headers)=>{
      if (method==='GET') return {data:await apiReq(method,path),etag:'fixture-v'+attempts};
      assert.equal(headers['If-Match'],'fixture-v'+attempts);
      attempts++;
      if(options.concurrent && !changed && pathOf(path)===profilePath) {
        changed=true;
        await env.withSecurityRulesDisabled(ctx=>set(ref(ctx.database(),profilePath+'/nama'),'Edit baru'));
        throw Object.assign(Error('conflict'),{status:412});
      }
      await apiReq(method,path,body);
    }
  });
  vm.runInContext(transactions,parent);
  const auth = {signInWithEmailAndPassword:async value=>{
    assert.equal(value,email);
    if(options.editInput) fields.masukUser.value='changed';
    return {user};
  },signOut:async()=>{}};
  const context = vm.createContext({
    parent,apiReq,document:{getElementById:id=>fields[id]},firebase:{auth:()=>auth},
    serverNow:()=>1700000000000,getDeviceId:()=>'demo-device',xmsInitAuth:()=>true,
    xmsCekAdminEmail:async()=>false,xmsCekBlokir:async()=>null,tanyaLanding:async()=>true,
    xmsTampilPesanEmail:msg=>messages.push(msg),xmsPesanErrorAuth:e=>e.message,
    sembunyikanAlertAuth(){},renderTampilanUser(){},tampilSambutan(){}
  });
  await vm.runInContext(login+';xmsMasukEmail()',context);
  assert.equal(fields.btnMasukEmail.disabled,false);
  if (options.stop) {
    assert.equal(saved,null);
    assert.match(messages.join(' '),options.stop);
    assert.deepEqual(writes,[]);
  } else {
    assert.equal(saved?.username,name,name+' failed: '+messages.join(' '));
    assert.equal(saved.role,old.role);
    assert.equal(fields.masukPass.value,'');
    if(options.concurrent) assert.ok(changed);
  }
  await env.withSecurityRulesDisabled(async ctx=>{
    const actual=(await get(ref(ctx.database()))).val();
    assert.deepEqual(actual.statistik,seed.statistik);
    if(options.stop) return assert.deepEqual(actual,seed);
    if(options.host) {
      assert.deepEqual(actual.config.hosts,seed.config.hosts);
      assert.equal(actual.config.users,undefined);
    } else {
      const expected = {...old,authUid:uid,emailVerified:user.emailVerified};
      if (options.concurrent) expected.nama='Edit baru';
      assert.deepEqual(actual.config.users,{[name]:expected});
      if (options.profile?.authUid && options.profile.emailVerified)
        assert.ok(!writes.includes(profilePath),'Already linked profile was rewritten');
    }
    if (options.missingIndex && !options.host)
      assert.deepEqual(actual.config.emailIndex,{[key]:{username:name,uid}});
    else assert.deepEqual(actual.config.emailIndex,seed.config.emailIndex);
    assert.equal(actual.config.userAktif[name].username,name);
  });
  console.log('PASS profile migration: '+name);
}
(async()=>{
  const env=await initializeTestEnvironment({projectId:'demo-xms-v153',database:{
    host:'127.0.0.1',port:9000,rules:fs.readFileSync('database.rules.json','utf8')}});
  try {
    await test(env,'legacy');
    await test(env,'verified',{useEmail:true,profile:{emailVerified:true}});
    await test(env,'relink',{missingIndex:true,editInput:true,profile:{authUid:'test-relink',emailVerified:true}});
    await test(env,'retry',{concurrent:true,missingIndex:true});
    await test(env,'oldhost',{host:true,missingIndex:true});
    await test(env,'disabled',{missingIndex:true,profile:{nonaktif:true},stop:/dinonaktifkan/});
    await test(env,'unknown',{useEmail:true,missingIndex:true,stop:/username lama/});
    await test(env,'bound',{boundIndex:true,verified:false,profile:{authUid:'test-bound',emailVerified:false}});
    await test(env,'pending',{verified:false,stop:/Verifikasi email/});
    await test(env,'removed',{empty:true,boundIndex:true,useEmail:true,stop:/Hubungi admin/});
    console.log('PASS 10 login migration cases on demo RTDB. Auth, UI and ETag conflict simulated.');
  } finally { await env.cleanup(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
