'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { catalog } = require('../functions/catalog156');

const root = path.resolve(__dirname, '../www');
const files = new Set(fs.readdirSync(root));
const origin = 'https://localhost/';
const soakArg = process.argv.indexOf('--soak-seconds');
const soakSeconds = soakArg < 0 ? 0 : Number(process.argv[soakArg + 1]);
if (soakArg >= 0) assert(Number.isInteger(soakSeconds) && soakSeconds >= 60 && soakSeconds <= 10800);

async function soakAI(context, page, boards, errors) {
  const cdp = await context.newCDPSession(page);
  await page.evaluate(() => {
    window.qaAiLifecycleEvents = [];
    window.addEventListener('xms-ai-worker', event => {
      window.qaAiLifecycleEvents.push(event.detail);
    });
  });
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  const snapshot = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return Object.fromEntries(metrics.filter(({ name }) =>
      ['JSHeapUsedSize', 'JSEventListeners', 'Nodes', 'TaskDuration'].includes(name))
      .map(({ name, value }) => [name, value]));
  };
  const baseline = await snapshot();
  const start = performance.now();
  let opened = 0;
  let caturReplies = 0;
  while (performance.now() - start < soakSeconds * 1000) {
    const game = boards[opened % boards.length];
    await page.evaluate(() => { XMS134.close(); XMS134.aiBoard(); });
    const diagnosticStart = await page.evaluate(() => window.qaAiLifecycleEvents.length);
    await page.selectOption('#v134BotGame', game);
    await page.selectOption('#v156Difficulty', 'extreme');
    await page.click('#v134BotStart');
    await page.waitForFunction(id => document.querySelector('#v134BotBoard').dataset.game142 === id &&
      document.querySelector('#v134BotBoard').childElementCount > 0, game);
    let workerSessionId = null;
    if (game === 'catur') {
      await page.evaluate(async () => {
        const first = XMS134.botActions('catur', XMS132.init('catur', ['Kamu','Bot']))[0];
        await xmsGame132Action(first);
      });
      await page.waitForFunction(() => document.querySelectorAll('#aiHistory155 li').length >= 2);
      caturReplies++;
      const events = await page.evaluate(start => window.qaAiLifecycleEvents.slice(start), diagnosticStart);
      const created = events.filter(event => event.phase === 'create');
      assert.equal(created.length, 1, 'One Worker should serve one Catur board session');
      workerSessionId = created[0].sessionId;
      const sessionEvents = events.filter(event => event.sessionId === workerSessionId);
      for (const phase of ['create', 'ready', 'request', 'response'])
        assert(sessionEvents.some(event => event.phase === phase), 'Missing Worker phase ' + phase);
      assert.equal(sessionEvents.filter(event => event.phase === 'ready').length, 1);
      assert.equal(sessionEvents.filter(event => event.phase === 'request').length, 1);
    }
    await page.evaluate(() => XMS134.close());
    assert.equal(await page.locator('#v134BotBoard').count(), 0);
    if (workerSessionId) {
      assert(await page.evaluate(id => window.qaAiLifecycleEvents.some(event =>
        event.sessionId === id && event.phase === 'terminated'), workerSessionId),
        'Closing the Catur board must terminate its Worker');
    }
    assert.equal(await page.evaluate(() => XMSOnline.allowed()), true);
    assert.deepEqual(errors, []);
    opened++;
  }
  await cdp.send('HeapProfiler.collectGarbage');
  const end = await snapshot();
  assert(opened >= boards.length && caturReplies > 0);
  console.log(JSON.stringify({ seconds: Math.round((performance.now() - start) / 1000),
    opened, caturReplies, baseline, end, errors: errors.length }));
  console.log('PASS Chromium AI cycling with no uncaught errors and no orphan board');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.XMS_CHROMIUM_PATH,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const name = url.pathname.slice(1);
      return url.origin + '/' === origin && files.has(name)
        ? route.fulfill({ path: path.join(root, name) }) : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.name + ' ' + error.message));
    page.on('crash', () => errors.push('Chromium page crash'));
    page.on('dialog', dialog => dialog.dismiss());
    await page.goto(origin + 'index.html');
    await page.locator('#splash').waitFor({ state: 'hidden', timeout: 16000 });
    const landing = page.frameLocator('#frame-landing');
    const ids = () => landing.locator('.arena-game-grid .arena-game').evaluateAll(cards => cards.map(el => el.dataset.game));
    assert.deepEqual((await ids()).sort(), catalog.map(g => g.id).sort());
    assert.equal(await landing.locator('.arena-game-grid .arena-game button:disabled').count(), 5);
    await page.evaluate(() => openPapan(null, 'catur'));
    assert.equal(await page.evaluate(() => XMSOnline.allowed()), false);
    assert.equal(await page.locator('#frame-papan[src]').count(), 0);
    if (process.argv.includes('--bingo-gate')) {
      await page.evaluate(() => { openBingo75Home(); openMultiPlayer(); });
      assert.equal(await page.locator('#frame-bingo75[src], #frame-multi[src]').count(), 0);
    }

    await page.evaluate(async () => {
      await (await fetch('xms-catalog156.js')).text();
      const l = frameWindow('frame-landing');
      const actor = 'demo';
      l.firebase.auth = () => ({ currentUser: { uid: actor, email: 'demo@example.invalid' } });
      window.xmsUid = () => actor;
      window.roomReads = [];
      window.roomWrites = 0;
      window.rankConfigReads = 0;
      window.responses = {};
      window.xmsApi = async (method, url) => {
        if (url.includes('emailIndex/')) return { uid: actor, username: 'Demo' };
        if (url === '/xms138/serverConfig.json') { rankConfigReads++; return { ranked: true }; }
        const match = /^\/rooms-papan\/([A-Z0-9]+)\.json$/.exec(url);
        if (match) {
          roomReads.push(match[1]);
          return responses[match[1]] || null;
        }
        return null;
      };
      window.xmsTransaksi = async () => { roomWrites++; };
      setAuthUser({ username: 'Demo' });
      l.renderTampilanUser({ username: 'Demo' });
      await XMSOnline.changed();
    });
    await page.waitForFunction(() => XMSOnline.allowed());
    await page.evaluate(() => openPapan(null, 'ttt'));
    assert.equal(await page.locator('#frame-papan[src]').count(), 0);
    await page.evaluate(() => openPapan(null, 'catur'));
    const board = page.frameLocator('#frame-papan');
    await board.locator('h1').getByText(/Catur/).waitFor();
    const results = await page.evaluate(async () => {
      const f = frameWindow('frame-papan');
      const player = { Demo: { t: 1 } };
      const make = game => ({ game, status: 'tunggu', pemain: player, host: 'Demo' });
      responses.CT123 = make('catur');
      responses.CT444 = make('ludo');
      responses.TT123 = make('ttt');
      responses['333'] = make('ttt');
      responses['456'] = make('catur');
      const opened = () => f.document.querySelector('#kodeRoom').textContent;
      await f.gabungRoom('CT123');const prefixed=opened();f.bersihkan(true);
      await f.gabungRoom('456');const legacy=opened();f.bersihkan(true);
      const count = roomReads.length;
      await f.gabungRoom('TT123');const retiredDirect=roomReads.length===count;
      await f.gabungRoom('CT444');const mismatched=f.document.querySelector('#vRoom').style.display === 'none';
      await f.gabungRoom('333');const retiredNumeric=f.document.querySelector('#vRoom').style.display === 'none';
      const boardGames=f.GAMES.map(g=>g.k).sort();
      switchView('landing');XMS134.aiBoard();
      const ai=Array.from(document.querySelector('#v134BotGame').options, o=>o.value).sort();
      let slotBlocked=false;try { XMSSlots.open('dragon'); } catch { slotBlocked=true; }
      return { prefixed, legacy, retiredDirect, mismatched, retiredNumeric, writes:roomWrites, boardGames, ai, slotBlocked };
    });
    const boards = catalog.filter(g => g.category === 'board').map(g => g.id).sort();
    assert.deepEqual(results, {
      prefixed: 'CT123', legacy: '456', retiredDirect: true, mismatched: true, retiredNumeric: true,
      writes: 0, boardGames: boards, ai: boards, slotBlocked: true,
    });
    if (process.argv.includes('--bingo-gate')) {
      for (const [id, open] of [['bingo75', 'openBingo75Home'], ['multi', 'openMultiPlayer']]) {
        await page.evaluate(async ({ id, open }) => { await window[open](); await xmsMuatFrame(id); }, { id, open });
        await page.locator(`#frame-${id}.aktif[src]`).waitFor();
        await page.frameLocator(`#frame-${id}`).locator('body').waitFor();
        assert.equal(await page.evaluate(id => XMSCatalog156.permitsMode(id, 'ai'), id), false);
        await context.setOffline(true);
        await page.waitForFunction(() => !XMSOnline.allowed() && xmsViewAktif === 'landing');
        assert.equal(await page.locator('#frame-bingo75[src], #frame-multi[src]').count(), 0);
        await page.evaluate(open => window[open](), open);
        assert.equal(await page.locator('#frame-bingo75[src], #frame-multi[src]').count(), 0);
        await context.setOffline(false);
        await page.evaluate(() => XMSOnline.changed());
        await page.waitForFunction(() => XMSOnline.allowed());
        assert.equal(await page.locator('#frame-bingo75[src], #frame-multi[src]').count(), 0);
        console.log('PASS', id, 'requires session and connection, unloads on disconnect, no automatic relaunch or AI mode');
      }
    }
    if (process.argv.includes('--rank-gate')) {
      const rank = await page.evaluate(async () => {
        const messages = [];
        const before = rankConfigReads;
        await XMS138Server.ranked({ show: message => messages.push(message), text: message => messages.push(message) });
        return { messages, reads: rankConfigReads - before };
      });
      assert.deepEqual(rank, { messages: ['Pertandingan terverifikasi',
        'Layanan V156 masih dalam pengujian. Pertandingan santai tersedia dari katalog.'], reads: 0 });
      console.log('PASS V156 verified ranking entry stays closed and makes no legacy backend config request');
    }
    if (process.argv.includes('--ai')) {
      const levels = ['easy', 'normal', 'hard', 'extreme'];
      for (const game of boards) for (const level of levels) {
        await page.selectOption('#v134BotGame', game);
        await page.selectOption('#v156Difficulty', level);
        await page.click('#v134BotStart');
        await page.waitForFunction(id => document.querySelector('#v134BotBoard').dataset.game142 === id &&
          document.querySelector('#v134BotBoard').childElementCount > 0, game);
        if (game === 'catur') {
          await page.evaluate(async () => {
            const first = XMS134.botActions('catur', XMS132.init('catur', ['Kamu','Bot']))[0];
            await xmsGame132Action(first);
          });
          await page.waitForFunction(() => document.querySelectorAll('#aiHistory155 li').length >= 2);
        }
      }
      console.log('PASS UI starts 24 board and level combinations and completes 4 Catur bot replies');
    }
    if (process.argv.includes('--resume-ai')) {
      await page.selectOption('#v134BotGame', 'catur');
      await page.selectOption('#v156Difficulty', 'normal');
      await page.click('#v134BotStart');
      await page.waitForFunction(() => document.querySelector('#v134BotBoard').dataset.game142 === 'catur');
      await page.evaluate(async () => {
        const first = XMS134.botActions('catur', XMS132.init('catur', ['Kamu','Bot']))[0];
        await xmsGame132Action(first);
      });
      await page.waitForFunction(() => document.querySelectorAll('#aiHistory155 li').length === 2);
      const history = await page.locator('#aiHistory155 li').allTextContents();
      await context.setOffline(true);
      await page.waitForFunction(() => !XMSOnline.allowed() && !document.querySelector('#v134BotBoard'));
      await context.setOffline(false);
      await page.evaluate(() => XMSOnline.changed());
      await page.waitForFunction(() => XMSOnline.allowed());
      assert.equal(await page.locator('#v134BotBoard').count(), 0);
      await page.evaluate(() => XMS134.aiBoard());
      await page.locator('#v155ContinueAI').click();
      await page.waitForFunction(() => document.querySelectorAll('#aiHistory155 li').length === 2);
      assert.equal(await page.locator('#v134BotGame').inputValue(), 'catur');
      assert.equal(await page.locator('#v156Difficulty').inputValue(), 'normal');
      assert.deepEqual(await page.locator('#aiHistory155 li').allTextContents(), history);
      console.log('PASS resumed Catur with Normal level and exact move history, no autoplay after reconnect');
    }
    if (soakSeconds) await soakAI(context, page, boards, errors);
    assert.deepEqual(errors, []);
    console.log('PASS embedded catalog 13 cards, 5 locked slots, guest rejection and 6 board/AI options');
    console.log('PASS prefixed and numeric room for Catur, inactive and conflicting room rejection, no writes');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
