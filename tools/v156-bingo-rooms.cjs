'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getAuth } = sdk('firebase-admin/auth');
const { getDatabase } = sdk('firebase-admin/database');

const projectId = 'demo-xms-v156';
const namespace = projectId + '-default-rtdb';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
for (const env of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST']) {
  assert.match(process.env[env] || '', /^127\.0\.0\.1:\d+$/);
}
const app = initializeApp({ projectId, databaseURL: 'https://' + namespace + '.firebaseio.com' });
const auth = getAuth(app);
const db = getDatabase(app);
const staticRoot = path.resolve(process.env.XMS_QA_WEB_ROOT || path.join(__dirname, '../www'));
let appOrigin = 'https://localhost';
const streamMode = process.argv.includes('--sse');
const boardsMode = process.argv.includes('--boards');
const selectedBoards = process.argv.find(option => option.startsWith('--board-titles='))?.split('=')[1].split(',');
const measureMode = process.argv.includes('--measure');
const transport = streamMode ? 'SSE' : 'polling';
const streams = { connections: 0, bytes: 0 };

async function localStreamRelay() {
  const relay = http.createServer((req, res) => {
    const url = new URL(req.url, appOrigin);
    if (req.method !== 'GET' || !/^\/qa-stream\/rooms(?:-multi)?\/[A-Z0-9]+\.json$/.test(url.pathname)) {
      res.writeHead(404).end();
      return;
    }
    const upstream = new URL(url.pathname.slice('/qa-stream'.length) + url.search,
      'http://' + process.env.FIREBASE_DATABASE_EMULATOR_HOST);
    upstream.searchParams.set('ns', namespace);
    const connection = http.get(upstream, { headers: { accept: 'text/event-stream' } }, response => {
      res.writeHead(response.statusCode, { 'content-type': response.headers['content-type'] || 'text/event-stream' });
      res.flushHeaders();
      if (response.statusCode === 200) {
        streams.connections++;
        response.on('data', chunk => { streams.bytes += chunk.length; });
      }
      response.pipe(res);
    });
    connection.on('error', () => res.destroy());
    res.on('close', () => connection.destroy());
  });
  await new Promise(resolve => relay.listen(0, '127.0.0.1', resolve));
  appOrigin = 'http://127.0.0.1:' + relay.address().port;
  return relay;
}

async function account(name) {
  const email = name + '@example.invalid';
  const password = randomUUID();
  const { uid } = await auth.createUser({ email, password, emailVerified: true });
  await db.ref('config').update({
    ['users/' + name]: { authUid: uid, email, username: name },
    ['emailIndex/' + name + '_at_example,invalid']: { uid, username: name },
  });
  const response = await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST +
    '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert.equal(response.status, 200);
  return { name, uid, email, token: (await response.json()).idToken };
}

async function browserPlayer(browser, account) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const denied = [];
  if (streamMode) await context.addInitScript(() => {
    const NativeEventSource = window.EventSource;
    window.qaRoomEvents = 0;
    window.EventSource = class extends NativeEventSource {
      constructor(url, options) {
        const original = new URL(url);
        if (!original.hostname.endsWith('.firebasedatabase.app') ||
            !/^\/rooms(?:-multi)?\/[A-Z0-9]+\.json$/.test(original.pathname)) {
          super(original.href, options);
          return;
        }
        const local = new URL('/qa-stream' + original.pathname + original.search, location.origin);
        super(local.href, options);
        for (const event of ['put', 'patch']) this.addEventListener(event, () => { window.qaRoomEvents++; });
      }
    };
  });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const file = url.pathname.slice(1);
    if (url.origin === appOrigin && /^[\w-][\w.-]*$/.test(file) && fs.existsSync(path.join(staticRoot, file))) {
      return route.fulfill({ path: path.join(staticRoot, file) });
    }
    if (streamMode && url.origin === appOrigin && url.pathname.startsWith('/qa-stream/') &&
        request.resourceType() === 'eventsource') return route.continue();
    // Forward only Firebase database REST traffic to the demo emulator. When
    // requested, native EventSource above tests the separate streaming path.
    if (!url.hostname.endsWith('.firebasedatabase.app') || !url.pathname.endsWith('.json') ||
        request.resourceType() === 'eventsource') return route.abort();
    const cors = { 'access-control-allow-origin': appOrigin,
      'access-control-allow-methods': 'GET,PUT,PATCH,DELETE,OPTIONS',
      'access-control-allow-headers': 'content-type,if-match,x-firebase-etag',
      'access-control-expose-headers': 'etag,date' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const target = new URL(url.pathname + url.search, 'http://' + process.env.FIREBASE_DATABASE_EMULATOR_HOST);
    target.searchParams.set('ns', namespace);
    const headers = Object.fromEntries(Object.entries(request.headers()).filter(([key]) =>
      ['content-type', 'if-match', 'x-firebase-etag'].includes(key)));
    const response = await fetch(target, { method: request.method(), headers, body: request.postData() ?? undefined });
    if (response.status === 401 || response.status === 403) denied.push(request.method() + ' ' + url.pathname);
    const etag = response.headers.get('etag');
    const date = response.headers.get('date');
    return route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text(),
      headers: { ...cors, ...(etag ? { etag } : {}), ...(date ? { date } : {}) } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.dismiss());
  await page.goto(appOrigin + '/index.html');
  await page.locator('#splash').waitFor({ state: 'hidden', timeout: 16000 });
  await page.evaluate(async account => {
    const frame = frameWindow('frame-landing');
    const actor = { uid: account.uid, email: account.email, emailVerified: true,
      getIdToken: async () => account.token };
    frame.firebase.auth = () => ({ currentUser: actor });
    frame.xmsAuthSiap = Promise.resolve();
    setAuthUser({ username: account.name });
    frame.renderTampilanUser({ username: account.name });
    await XMSOnline.changed();
  }, account);
  await page.waitForFunction(() => XMSOnline.allowed());
  return { context, page, name: account.name, uid: account.uid, errors, denied };
}

async function open(player, game) {
  await player.page.evaluate(async game => { switchView(game); await xmsMuatFrame(game); }, game);
  return player.page.frames().find(frame => new URL(frame.url()).pathname === '/' + game + '.html');
}

async function until(read, check, message) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const result = await read();
    if (check(result)) return result;
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  assert.fail(message);
}

async function reconnect(player, game, code) {
  await player.context.setOffline(true);
  await player.page.waitForFunction(() => !XMSOnline.allowed() && xmsViewAktif === 'landing');
  assert.equal(await player.page.locator('#frame-' + game + '[src]').count(), 0);
  await player.context.setOffline(false);
  await player.page.evaluate(() => XMSOnline.changed());
  const resume = player.page.getByRole('button', { name: 'Lanjutkan room ' + code });
  await resume.waitFor();
  await resume.click();
  await player.page.getByRole('button', { name: 'Lanjutkan ' + code, exact: true }).click();
  await player.page.waitForFunction(({ game, code }) =>
    xmsViewAktif === game && frameWindow('frame-' + game)?.xms134Room?.()?.code === code, { game, code });
  return open(player, game);
}

async function pollFallback(frame) {
  if (!streamMode) await frame.evaluate(() => pollOnce());
}

async function verifyStream(frame) {
  if (streamMode) await frame.waitForFunction(() => window.qaRoomEvents > 0);
}

async function fixedCard(frame, seed) {
  if (!measureMode) return;
  await frame.evaluate(seed => {
    const shuffleCard = acakKartu;
    window.acakKartu = function () {
      const random = Math.random;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 0x100000000;
      };
      try { return shuffleCard(); } finally { Math.random = random; }
    };
  }, seed);
}

async function classic(host, player) {
  const code = 'BG6156';
  const root = db.ref('rooms/' + code);
  const read = async () => (await root.get()).val();
  const h = await open(host, 'bingo75');
  let p = await open(player, 'bingo75');
  await fixedCard(p, 6175);
  await h.evaluate(() => {
    document.getElementById('inputKodeRoom').value = '6156';
    return konfirmasiPinHost();
  });
  assert.equal((await read())?.hostUid, host.uid, host.denied.join(', '));
  await p.evaluate(code => { document.getElementById('kode').value = code; return gabung(); }, code);
  assert.ok((await read()).pending?.[player.name], player.denied.join(', '));
  await h.evaluate(name => setujui(name), player.name);
  const card = (await read()).pemain?.[player.name]?.kartu;
  assert.equal(card?.length, 25, host.denied.join(', '));
  await pollFallback(p);
  await verifyStream(p);
  for (const [index, number] of card.slice(0, 5).entries()) {
    await h.evaluate(({ number, prior }) => {
      const random = Math.random;
      // Choose the next fixture ball through the normal spin path.
      Math.random = () => {
        const pool = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !prior.includes(n));
        return (pool.indexOf(number) + 0.5) / pool.length;
      };
      terakhirSpin = 0;
      return spin().finally(() => { Math.random = random; });
    }, { number, prior: card.slice(0, index) });
    assert.deepEqual((await read()).riwayat, card.slice(0, index + 1), host.denied.join(', '));
    await pollFallback(p);
    await pollFallback(h);
    if (index === 1) {
      p = await reconnect(player, 'bingo75', code);
      await verifyStream(p);
    }
  }
  await until(read, value => value?.pemenang === player.name, 'Bingo 75 winner not recorded');
  await verifyStream(h);
  console.log('PASS Bingo 75 via Auth and RTDB emulator: host, pending approval, five draws, reconnect and winner (' + transport + ')');
}

async function multi(north, south) {
  const code = 'MP7156';
  const root = db.ref('rooms-multi/' + code);
  const read = async () => (await root.get()).val();
  const a = await open(north, 'multi');
  let b = await open(south, 'multi');
  await fixedCard(a, 7310);
  await fixedCard(b, 7311);
  await a.evaluate(() => {
    document.getElementById('kodeBuat').value = '7156';
    return buatRoom();
  });
  assert.equal((await read())?.hostUid, north.uid, north.denied.join(', '));
  await b.evaluate(code => { document.getElementById('kodeGabung').value = code; return gabungRoom(); }, code);
  assert.deepEqual(Object.keys((await read()).pemain || {}).sort(), [north.name, south.name].sort(),
    south.denied.join(', '));
  await a.evaluate(() => tekanReady());
  await b.evaluate(() => tekanReady());
  await pollFallback(a);
  await verifyStream(a);
  await verifyStream(b);
  let state = await until(read, value => value?.status === 'main', 'Multiplayer did not start');
  for (let number = 1; number <= 25 && !state.pemenang; number++) {
    const frame = state.giliran === north.name ? a : b;
    await frame.evaluate(number => pilihAngka(number), number);
    const moved = await read();
    // An SSE-delivered claim can close the room between this read and the
    // next player's action. The last draw must remain unchanged in that case.
    if (moved.pemenang && moved.riwayat.length === number - 1) break;
    assert.equal(moved.riwayat?.length, number, [...north.denied, ...south.denied].join(', '));
    assert.equal(moved.riwayat.at(-1), number);
    await pollFallback(a);
    await pollFallback(b);
    if (number === 2) {
      b = await reconnect(south, 'multi', code);
      await verifyStream(b);
    }
    state = await read();
  }
  state = await until(read, value => value?.pemenang, 'Multiplayer winner not recorded');
  assert.equal(Object.keys(state.buktiBingo || {}).length, 5);
  assert.equal(new Set(state.riwayat).size, state.riwayat.length);
  console.log('PASS Bingo Multiplayer via Auth and RTDB emulator: two players, ready, alternating draws, reconnect and five-line proof (' + transport + ')');
  if (measureMode) console.log(JSON.stringify({ scenario: 'bingo-matches', classicDraws: 5, multiDraws: state.riwayat.length }));
}

async function boardGames(host, player) {
  const games = ['ular', 'ludo', 'gaple', 'kapal', 'kotak', 'catur'];
  assert(!selectedBoards || selectedBoards.every(game => games.includes(game)), 'unknown board title');
  const gameplay = state => JSON.stringify([state.status, state.giliran, state.pemenang, state.baru, state.posisi, state.dadu]);
  const h = await open(host, 'papan');
  let p = await open(player, 'papan');
  for (const [index, game] of games.entries()) {
    if (selectedBoards && !selectedBoards.includes(game)) continue;
    const code = await h.evaluate(async ({ game, digits }) => {
      xmsPapanPilih(game);
      await buatRoom(game, digits);
      return document.getElementById('kodeRoom').textContent;
    }, { game, digits: String(8350 + index) });
    assert.match(code, /^[A-Z]{2}835\d$/, game + ' create ' + host.denied.join(', '));
    const root = db.ref('rooms-papan/' + code);
    const read = async () => (await root.get()).val();
    await p.evaluate(async ({ game, code }) => { xmsPapanPilih(game); await gabungRoom(code); }, { game, code });
    assert.deepEqual(Object.keys((await read()).pemain).sort(), [host.name, player.name].sort(), game + ' join');
    await h.evaluate(() => segarkan());
    await h.waitForFunction(() => Object.keys(data?.pemain || {}).length === 2);
    await h.evaluate(() => mulai());
    let state = await until(read, value => value?.status === 'main', game + ' not started');
    let moves = 0;
    while (state.status === 'main') {
      assert(moves < 600, game + ' exceeded QA match move cap');
      const active = state.giliran === host.name ? h : p;
      await active.evaluate(() => segarkan());
      await active.waitForFunction(name => data?.giliran === name, state.giliran);
      await active.evaluate(async n => {
        if (data.game === 'ular') return lemparDadu();
        const options = () => [...document.querySelectorAll('#areaBaru button[data-action]:not(:disabled)')];
        if (data.game === 'catur') {
          const [from, to] = [[101, 85], [20, 52], [102, 70], [3, 71]][n];
          await options().find(button => JSON.parse(button.dataset.action).i === from)?.onclick();
          const target = options().find(button => JSON.parse(button.dataset.action).i === to);
          if (!target) throw Error('Chess fixture square is not playable');
          return target.onclick();
        }
        const choice = options()[0];
        if (!choice) throw Error('No legal fixture action available for ' + data.game);
        return choice.onclick();
      }, moves);
      const before = gameplay(state);
      state = await until(read, value => value && gameplay(value) !== before,
        game + ' move did not persist: ' + [...host.denied, ...player.denied].join(', '));
      moves++;
      if (moves === 1 && game === 'catur') {
        await p.evaluate(() => segarkan());
        p = await reconnect(player, 'papan', code);
        assert.equal((await read()).putaran, state.putaran);
      }
    }
    assert.equal(state.status, 'selesai');
    assert([host.name, player.name, 'seri'].includes(state.pemenang), game + ': unexpected winner');
    console.log('PASS', game, 'two authenticated browser players, create/join, terminal result, moves', moves);
    await h.evaluate(() => bersihkan(true));
    await p.evaluate(() => bersihkan(true));
  }
}

(async () => {
  const names = boardsMode ? ['boardnorth', 'boardsouth'] : ['bingohost', 'bingoplayer', 'multinorth', 'multisouth'];
  const accounts = await Promise.all(names.map(account));
  const browser = await chromium.launch({ executablePath: process.env.XMS_CHROMIUM_PATH,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const relay = streamMode ? await localStreamRelay() : null;
  try {
    const players = await Promise.all(accounts.map(account => browserPlayer(browser, account)));
    if (boardsMode) await boardGames(players[0], players[1]);
    else {
      await classic(players[0], players[1]);
      await multi(players[2], players[3]);
    }
    for (const player of players) assert.deepEqual(player.errors, []);
    const counters = await Promise.all(players.map(player => player.page.evaluate(() => XMSHealth.snapshot().rtdb)));
    const totals = {};
    for (const metric of ['requests', 'reads', 'writes', 'bodyBytes', 'totalMs']) {
      totals[metric] = counters.reduce((sum, row) => sum + (row?.[metric] || 0), 0);
    }
    assert.equal(totals.reads + totals.writes, totals.requests);
    console.log(JSON.stringify({ scope: boardsMode ? 'boards' : 'bingo', transport, clients: players.length,
      ...totals, meanRequestMs: Math.round(totals.totalMs / totals.requests), streams }));
  } finally {
    await browser.close();
    relay?.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; }).finally(() => deleteApp(app));
