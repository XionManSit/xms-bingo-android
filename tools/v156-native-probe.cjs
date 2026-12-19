'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { setTimeout: delay } = require('node:timers/promises');
const { catalog } = require('../functions/catalog156');
const frames = require('./v155-frames.cjs');

const pkg = 'io.github.xionmansit.twa.test';
const origin = 'https://localhost';
const output = 'native-evidence';
const boards = ['catur', 'gaple', 'kapal', 'kotak', 'ludo', 'ular'];

function adb(...args) {
  return execFileSync('adb', args, { maxBuffer: 16_000_000, timeout: 20_000 });
}

function capture(landscape) {
  const png = adb('exec-out', 'screencap', '-p');
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  assert(width > 0 && height > 0 && (width > height) === landscape);
  fs.writeFileSync(output + '/' + (landscape ? 'landscape' : 'portrait') + '.png', png);
  return { width, height };
}

function frameStats() {
  return frames.parse(adb('shell', 'dumpsys', 'gfxinfo', pkg, 'framestats').toString());
}

function memory() {
  const report = adb('shell', 'dumpsys', 'meminfo', pkg).toString();
  const pss = Number(/TOTAL PSS:\s*(\d+)/.exec(report)?.[1]);
  const rss = Number(/TOTAL RSS:\s*(\d+)/.exec(report)?.[1]);
  assert(pss > 0 && rss > 0, 'Android memory counters missing');
  return { pssKiB: pss, rssKiB: rss };
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9226', { timeout: 30_000 });
  try {
    const context = browser.contexts()[0];
    const page = context.pages().find(candidate => candidate.url().startsWith(origin + '/'));
    assert(page, 'Packaged Android WebView missing');
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin || url.protocol === 'data:' ? route.continue() : route.abort();
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.name));
    const cdp = await context.newCDPSession(page);
    await page.waitForFunction(() => window.XMSOnline && window.XMSSlots &&
      window.Capacitor?.Plugins?.XmsNative && frameWindow('frame-landing')?.firebase);
    assert.equal(await page.evaluate(() => XMS145.embedded), true);
    assert.equal(await page.evaluate(() => XMSOnline.allowed()), false);
    const landing = page.frameLocator('#frame-landing');
    const cards = landing.locator('.arena-game-grid .arena-game');
    assert.deepEqual((await cards.evaluateAll(elements => elements.map(item => item.dataset.game))).sort(),
      catalog.map(game => game.id).sort());
    assert.equal(await landing.locator('.arena-game-grid .arena-game button:disabled').count(), 5);
    await page.evaluate(() => { openPapan(null, 'catur'); XMS134.aiBoard(); });
    assert.equal(await page.locator('#frame-papan[src], #v134BotBoard').count(), 0);
    console.log('PASS packaged catalog, five slots closed and guest access denied');

    for (const landscape of [true, false]) {
      await page.evaluate(enable => Capacitor.Plugins.XmsNative.slotMode({ enable }), landscape);
      await page.waitForFunction(enable => (innerWidth > innerHeight) === enable, landscape);
      await delay(900);
      const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
      console.log('PASS native orientation bridge', JSON.stringify({ landscape, viewport, screenshot: capture(landscape) }));
    }

    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 1, downloadThroughput: -1, uploadThroughput: -1,
    });
    await page.evaluate(async () => {
      const landing = frameWindow('frame-landing');
      landing.firebase.auth = () => ({ currentUser: { uid: 'demo', email: 'demo@example.invalid' } });
      window.xmsUid = () => 'demo';
      window.xmsApi = async (method, url) => url.includes('emailIndex/') ? { uid: 'demo', username: 'Demo' } : null;
      localStorage.setItem('xms_suara', 'OFF');
      setAuthUser({ username: 'Demo' });
      landing.renderTampilanUser({ username: 'Demo' });
      await XMSOnline.changed();
    });
    await page.waitForFunction(() => XMSOnline.allowed());
    await cdp.send('Performance.enable');
    const snapshot = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const { metrics } = await cdp.send('Performance.getMetrics');
      return { ...memory(), ...Object.fromEntries(metrics.filter(({ name }) =>
        ['JSHeapUsedSize', 'JSEventListeners', 'Nodes', 'TaskDuration'].includes(name))
        .map(({ name, value }) => [name, value])) };
    };
    const baseline = await snapshot();
    const hwui = frameStats();
    await page.evaluate(() => {
      const sample = { last: null, intervals: [], request: null };
      function tick(time) {
        if (sample.last !== null) sample.intervals.push(time - sample.last);
        sample.last = time;
        sample.request = requestAnimationFrame(tick);
      }
      sample.request = requestAnimationFrame(tick);
      window.qaAndroidFrames = sample;
    });

    const started = performance.now();
    const caturMs = [];
    let opened = 0;
    while (performance.now() - started < 60_000 || opened < boards.length) {
      const game = boards[opened % boards.length];
      await page.evaluate(() => { XMS134.close(); XMS134.aiBoard(); });
      await page.selectOption('#v134BotGame', game, { timeout: 8_000 });
      await page.selectOption('#v156Difficulty', 'extreme', { timeout: 8_000 });
      await page.click('#v134BotStart', { timeout: 8_000 });
      await page.waitForFunction(id => {
        const board = document.querySelector('#v134BotBoard');
        return board?.dataset.game142 === id && board.childElementCount > 0;
      }, game, { timeout: 8_000 });
      if (game === 'catur') {
        const moveStarted = performance.now();
        await page.evaluate(async () => {
          const first = XMS134.botActions('catur', XMS132.init('catur', ['Kamu', 'Bot']))[0];
          await xmsGame132Action(first);
        });
        await page.waitForFunction(() => document.querySelectorAll('#aiHistory155 li').length >= 2,
          undefined, { timeout: 8_000 });
        caturMs.push(Math.round(performance.now() - moveStarted));
      }
      await page.evaluate(() => XMS134.close());
      assert.equal(await page.locator('#v134BotBoard').count(), 0);
      assert.deepEqual(errors, []);
      opened++;
    }
    const intervals = await page.evaluate(() => {
      const sample = window.qaAndroidFrames;
      cancelAnimationFrame(sample.request);
      delete window.qaAndroidFrames;
      return sample.intervals;
    });
    const seconds = Math.round((performance.now() - started) / 1000);
    const android = frames.delta(hwui, frameStats());
    const end = await snapshot();
    assert(intervals.length > 100 && caturMs.length > 0 && android.androidFrames > 0);
    intervals.sort((a, b) => a - b);
    const result = {
      seconds, opened, caturMs, baseline, end, android,
      rafMs: { count: intervals.length, p50: intervals[Math.ceil(intervals.length * 0.5) - 1],
        p95: intervals[Math.ceil(intervals.length * 0.95) - 1], max: intervals.at(-1) },
    };
    fs.writeFileSync(output + '/metrics.json', JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
    console.log('PASS Android WebView AI Extreme timing on isolated emulator');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
