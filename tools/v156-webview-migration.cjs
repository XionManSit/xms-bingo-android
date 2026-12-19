'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { randomUUID } = require('node:crypto');

const [, , oldDir, candidateDir] = process.argv;
assert(oldDir && candidateDir, 'Supply baseline and V156 embedded asset directories.');
const origin = 'https://localhost';
const project = 'demo-xms-v156';
const namespace = project + '-default-rtdb';
const testAccount = process.argv.includes('--account');
const legacyLink = process.argv.includes('--legacy-link');
const fromV155 = process.argv.includes('--from-v155');
const baselineVersion = fromV155 ? 'V155' : 'V154';
const baselineCode = fromV155 ? 15501 : 15401;
assert(!legacyLink || testAccount, '--legacy-link requires --account');
const preferences = {
  xms_tema: 'retro',
  xms_suara: 'OFF',
  xms_musik: 'OFF',
  xms_hemat_data: 'ON',
  xms_android137: JSON.stringify({ vibration: false, invite: false, turn: true, system: false, battery: true }),
};

async function accountFixture() {
  assert.equal(process.env.GCLOUD_PROJECT, project);
  for (const name of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST']) {
    assert.match(process.env[name] || '', /^127\.0\.0\.1:\d+$/);
  }
  const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
  const { initializeApp, deleteApp } = sdk('firebase-admin/app');
  const { getAuth } = sdk('firebase-admin/auth');
  const { getDatabase } = sdk('firebase-admin/database');
  const app = initializeApp({ projectId: project, databaseURL: 'https://' + namespace + '.firebaseio.com' });
  const auth = getAuth(app);
  const db = getDatabase(app);
  const username = 'migrasiqa';
  const email = username + '@example.invalid';
  const password = randomUUID();
  try {
    const { uid } = await auth.createUser({ email, password, emailVerified: true });
    const firstEntry = { uid, actor: 'synthetic-operator', name: username, id: randomUUID(), kind: 'issue',
      amount: 50, balance: 50, seq: 1, time: 1_740_000_000_000 };
    const latestEntry = { uid, actor: uid, name: username, id: randomUUID(), kind: 'return',
      amount: 5, balance: 45, seq: 2, time: 1_740_000_001_000 };
    const recordPaths = ['config/users/' + username, 'config/emailIndex/migrasiqa_at_example,invalid',
      'statistik/' + username, 'xms155/balances/' + uid,
      'xms155/entries/' + firstEntry.id, 'xms155/entries/' + latestEntry.id];
    const values = [{ username, authUid: uid, email, role: 'player', emailVerified: true, createdAt: baselineCode },
      { username, uid }, { game: { bingo75: { w: 3, m: 9 } } }, latestEntry, firstEntry, latestEntry];
    const seed = structuredClone(values);
    if (legacyLink) {
      delete seed[0].authUid;
      delete seed[0].emailVerified;
      seed[0].nama = values[0].nama = 'Pemain QA Lama';
      seed[1] = null;
    }
    await db.ref().update(Object.fromEntries(recordPaths.map((key, index) => [key, seed[index]])));
    return { email, password, uid, username, values, playerPaths: recordPaths.slice(2),
      read: () => Promise.all(recordPaths.map(key => db.ref(key).get().then(row => row.val()))),
      count: () => auth.listUsers().then(result => result.users.length), close: () => deleteApp(app) };
  } catch (error) {
    await deleteApp(app);
    throw error;
  }
}

function configureDemoAuth(html) {
  const start = html.indexOf('_xmsAuthApp = firebase.initializeApp({');
  const end = html.indexOf('});', start) + 3;
  assert(start > 0 && end > start);
  return html.slice(0, start) +
    `_xmsAuthApp = firebase.initializeApp({apiKey:'demo',authDomain:'localhost',projectId:'${project}'});
     firebase.auth().useEmulator('${origin}/', {disableWarnings:true});` + html.slice(end);
}

async function emulatorRequest(route, url) {
  const request = route.request();
  const isAuth = url.origin === origin && /^\/(identitytoolkit|securetoken)\.googleapis\.com\//.test(url.pathname);
  const isDatabase = url.hostname.endsWith('.firebasedatabase.app') && url.pathname.endsWith('.json');
  if (!isAuth && !isDatabase) return route.abort();
  const cors = { 'access-control-allow-origin': origin, 'access-control-expose-headers': 'etag,date',
    'access-control-allow-methods': 'GET,PATCH,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type,if-match,x-firebase-etag' };
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const host = isAuth ? process.env.FIREBASE_AUTH_EMULATOR_HOST : process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  const target = new URL(url.pathname + url.search, 'http://' + host);
  if (!isAuth) target.searchParams.set('ns', namespace);
  const headers = Object.fromEntries(Object.entries(request.headers()).filter(([key]) =>
    ['content-type', 'if-match', 'x-firebase-etag'].includes(key)));
  const response = await fetch(target, { method: request.method(), headers, body: request.postData() ?? undefined });
  return route.fulfill({ status: response.status, body: await response.text(), contentType: 'application/json',
    headers: { ...cors, ...Object.fromEntries(['etag', 'date'].filter(key => response.headers.has(key))
      .map(key => [key, response.headers.get(key)])) } });
}

async function login(page, account, identifier, version) {
  const landing = page.frames().find(frame => new URL(frame.url()).pathname === '/landing.html');
  await landing.evaluate(async ({ identifier, password }) => {
    await xmsAuthSiap;
    document.getElementById('masukUser').value = identifier;
    document.getElementById('masukPass').value = password;
    await xmsMasukEmail();
  }, { identifier, password: account.password });
  const session = await landing.evaluate(() => ({ uid: parent.xmsUid(), username: parent.getAuthUser()?.username,
    message: document.getElementById('msgMasuk').textContent }));
  assert.ok(session.uid === account.uid && session.username === account.username, version + ' login: ' + session.message);
}

(async () => {
  let active = path.resolve(oldDir);
  const browser = await chromium.launch({ executablePath: process.env.XMS_CHROMIUM_PATH,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
  let account;
  try {
    if (testAccount) account = await accountFixture();
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const name = url.pathname.slice(1);
      const file = path.join(active, name);
      if (url.origin !== origin || !/^[\w-][\w.-]*$/.test(name) || !fs.existsSync(file)) {
        return account ? emulatorRequest(route, url) : route.abort();
      }
      if (account && name === 'landing.html') return route.fulfill({ contentType: 'text/html',
        body: configureDemoAuth(fs.readFileSync(file, 'utf8')), headers: { 'cache-control': 'no-store' } });
      return route.fulfill({ path: file, headers: { 'cache-control': 'no-store' } });
    });
    const page = await context.newPage();
    const ready = () => page.waitForFunction(() => window.XMS141Core && window.XMS145?.embedded);
    await page.goto(origin + '/index.html');
    await ready();
    assert.equal(await page.evaluate(() => VERSI_SHELL), baselineVersion);
    const legacy = await page.evaluate(settings => {
      for (const [key, value] of Object.entries(settings)) localStorage.setItem(key, value);
      return { backup: XMS141Core.encode(localStorage), device: getDeviceId() };
    }, preferences);
    assert.deepEqual(JSON.parse(legacy.backup).settings, preferences);
    if (account && !legacyLink) await login(page, account, account.email, baselineVersion);

    active = path.resolve(candidateDir);
    await page.reload();
    await ready();
    assert.equal(await page.evaluate(() => VERSI_SHELL), 'V156');
    assert.deepEqual(await page.evaluate(() => XMS_BUILD), { versionName: '1.56.0', versionCode: 15601 });
    const after = await page.evaluate(() => ({
      device: getDeviceId(), backup: XMS141Core.encode(localStorage), allowed: XMSOnline.allowed(),
    }));
    assert.equal(after.device, legacy.device);
    assert.deepEqual(JSON.parse(after.backup).settings, preferences);
    if (account) {
      if (legacyLink) {
        assert.equal(after.allowed, false);
        await login(page, account, account.username, 'V156 legacy repair');
      }
      await page.waitForFunction(() => XMSOnline.allowed());
      assert.deepEqual(await page.evaluate(() => [xmsUid(), getAuthUser()?.username]), [account.uid, account.username]);
      assert.deepEqual(await account.read(), account.values);
      assert.equal(await account.count(), 1);
      const legacyData = await page.evaluate(paths => Promise.all(paths.map(path =>
        xmsApi('GET', '/' + path + '.json'))), account.playerPaths);
      assert.deepEqual(legacyData, account.values.slice(2));
      assert.equal(legacyData[2].balance - legacyData[3].amount, legacyData[1].balance);
      console.log('PASS same UID reads two unchanged legacy ledger entries and their reconciled balance through RTDB Rules');
      console.log(legacyLink
        ? 'PASS V156 repairs verified legacy username with missing profile UID and index; original fields and history retained'
        : 'PASS ' + baselineVersion + ' to V156 Chromium retains Firebase Emulator UID and original profile, statistics and legacy balance');
    } else {
      assert.equal(after.allowed, false);
    }
    const restored = await page.evaluate(backup => {
      for (const key of XMS141Core.keys) localStorage.removeItem(key);
      const count = XMS141Core.restore(localStorage, backup);
      return { count, settings: JSON.parse(XMS141Core.encode(localStorage)).settings };
    }, legacy.backup);
    assert.deepEqual(restored, { count: 5, settings: preferences });
    console.log('PASS ' + baselineVersion + ' to V156 embedded asset swap: five preferences and device ID retained, old settings export restored' +
      (account ? '' : ', guests remain locked'));
  } finally {
    await browser.close();
    await account?.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
