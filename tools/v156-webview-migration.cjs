'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [, , oldDir, candidateDir] = process.argv;
assert(oldDir && candidateDir, 'Supply the extracted assets/public directories from V154 and V156 APKs.');
const origin = 'https://localhost';
const preferences = {
  xms_tema: 'retro',
  xms_suara: 'OFF',
  xms_musik: 'OFF',
  xms_hemat_data: 'ON',
  xms_android137: JSON.stringify({ vibration: false, invite: false, turn: true, system: false, battery: true }),
};

(async () => {
  let active = path.resolve(oldDir);
  const browser = await chromium.launch({ executablePath: process.env.XMS_CHROMIUM_PATH,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const name = url.pathname.slice(1);
      const file = path.join(active, name);
      if (url.origin !== origin || !/^[\w-][\w.-]*$/.test(name) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({ path: file, headers: { 'cache-control': 'no-store' } });
    });
    const page = await context.newPage();
    const ready = () => page.waitForFunction(() => window.XMS141Core && window.XMS145?.embedded);
    await page.goto(origin + '/index.html');
    await ready();
    assert.equal(await page.evaluate(() => VERSI_SHELL), 'V154');
    const legacy = await page.evaluate(settings => {
      for (const [key, value] of Object.entries(settings)) localStorage.setItem(key, value);
      return { backup: XMS141Core.encode(localStorage), device: getDeviceId() };
    }, preferences);
    assert.deepEqual(JSON.parse(legacy.backup).settings, preferences);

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
    assert.equal(after.allowed, false);
    const restored = await page.evaluate(backup => {
      for (const key of XMS141Core.keys) localStorage.removeItem(key);
      const count = XMS141Core.restore(localStorage, backup);
      return { count, settings: JSON.parse(XMS141Core.encode(localStorage)).settings };
    }, legacy.backup);
    assert.deepEqual(restored, { count: 5, settings: preferences });
    console.log('PASS V154 to V156 embedded asset swap: five preferences and device ID retained, old settings export restored, guests remain locked');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
