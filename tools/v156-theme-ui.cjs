'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const origin = 'https://localhost';
const webRoot = path.resolve(process.argv[2] || path.join(__dirname, '../www'));
const evidenceDir = process.argv[3] && path.resolve(process.argv[3]);
const responsive = process.env.XMS_QA_RESPONSIVE === '1';
const roles = [
  { theme: 'obsidian', background: '#08090d', surface: '#191b23', text: '#fff4d6', accent: '#d4af37' },
  { theme: 'sapphire', background: '#050d20', surface: '#102a56', text: '#e5efff', accent: '#287bff' },
];

function luminance(hex) {
  const rgb = hex.slice(1).match(/.{2}/g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function contrast(color, background) {
  const [light, dark] = [luminance(color), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const viewports = [{ width: 320, height: 640 }, { width: 390, height: 844 },
  { width: 844, height: 390 }, { width: 820, height: 1024 }];

async function checkLoginLayout(page, frame) {
  const entry = frame.locator('#areaTombolLoginDaftar').getByRole('button', { name: 'Masuk', exact: true });
  const dialog = frame.locator('#modalMasuk');
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await entry.press('Enter');
    await dialog.waitFor();
    await frame.waitForFunction(() => document.activeElement?.id === 'masukUser');
    const modal = await dialog.locator(':scope > div').evaluate(element => {
      const box = element.getBoundingClientRect();
      return { left: box.left, right: box.right, width: innerWidth,
        scroll: element.scrollWidth, client: element.clientWidth };
    });
    assert(modal.left >= 0 && modal.right <= modal.width && modal.scroll <= modal.client + 1,
      'login dialog horizontal overflow at ' + viewport.width + '×' + viewport.height);
    await frame.evaluate(() => tutupPopupMasuk());
    await dialog.waitFor({ state: 'hidden' });
  }
  await page.setViewportSize(viewports[1]);
  console.log('PASS keyboard opens login and focuses username; dialog fits four portrait, landscape and tablet viewports');
}

async function checkNavigationLayout(page, frame) {
  const nav = frame.locator('.arena-nav');
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await nav.waitFor();
    const buttons = await nav.locator('button').evaluateAll(items => items.map(item => {
      const { left, right, height } = item.getBoundingClientRect();
      return { left, right, height, width: innerWidth };
    }));
    assert.equal(buttons.length, 5);
    assert(buttons.every(({ left, right, width, height }) => left >= 0 && right <= width + 1 && height >= 44),
      'navigation is clipped or shorter than 44 CSS px at ' + viewport.width + '×' + viewport.height);
  }
  await page.setViewportSize(viewports[1]);
  console.log('PASS five lobby navigation targets fit four viewports with at least 44 CSS px height');
}

async function checkStyle(frame, palette) {
  await frame.waitForFunction(theme => document.documentElement.dataset.tema === theme, palette.theme);
  const actual = await frame.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const props = ['--ui-bg', '--card-bg', '--text-main', '--ui-primary'];
    const rgbToHex = color => '#' + color.match(/\d+/g).slice(0, 3)
      .map(value => Number(value).toString(16).padStart(2, '0')).join('');
    const body = getComputedStyle(document.body);
    return { colors: props.map(key => root.getPropertyValue(key).trim().toLowerCase()),
      text: rgbToHex(body.color), background: rgbToHex(body.backgroundColor) };
  });
  assert.deepEqual(actual.colors, [palette.background, palette.surface, palette.text, palette.accent]);
  assert.equal(actual.text, palette.text);
  assert.equal(actual.background, palette.background);
  for (const factor of [contrast(palette.text, palette.background), contrast(palette.text, palette.surface),
    contrast(palette.accent, palette.background)]) assert(factor >= 4.5, palette.theme + ' contrast ' + factor);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.XMS_CHROMIUM_PATH,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const name = url.pathname.slice(1);
      if (url.origin !== origin || !/^[\w-][\w.-]*$/.test(name)) return route.abort();
      const file = path.join(webRoot, name);
      return fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
    });
    const page = await context.newPage();
    const capture = async name => {
      if (evidenceDir) {
        fs.mkdirSync(evidenceDir, { recursive: true });
        await page.screenshot({ path: path.join(evidenceDir, name + '.png'), animations: 'disabled' });
      }
    };
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.dismiss());
    await page.goto(origin + '/index.html');
    await page.locator('#splash').waitFor({ state: 'hidden', timeout: 16000 });
    assert.equal(await page.locator('#network155').isVisible(), false);
    await checkStyle(page, roles[0]);
    const locate = id => page.frames().find(frame => new URL(frame.url()).pathname === '/' + id + '.html');
    await checkStyle(locate('landing'), roles[0]);
    if (responsive) await checkLoginLayout(page, locate('landing'));
    await capture('landing-guest-obsidian');
    const menu = await page.evaluate(() => {
      xmsGambarTema();
      return [...document.querySelectorAll('#daftarTemaShell button')].map(button => button.textContent);
    });
    assert.deepEqual(menu, ['Royal Obsidian Gold', 'Galactic Sapphire Diamond']);
    const signIn = admin => page.evaluate(admin => {
      const landing = frameWindow('frame-landing');
      const name = admin ? 'admin' : 'Demo';
      const user = { uid: name, email: name + '@example.invalid' };
      landing.firebase.auth = () => ({ currentUser: user });
      window.xmsApi = async (method, url) => url.includes('emailIndex') ? { username: name, uid: user.uid } : null;
      window.xmsAdminTerverifikasi = async () => admin;
      localStorage.setItem('xms_tema', 'retro');
      setAuthUser({ username: name, role: admin ? 'admin' : 'player' });
      landing.renderTampilanUser({ username: name, role: admin ? 'admin' : 'player' });
      return XMSOnline.changed();
    }, admin);
    assert(await signIn(false));
    if (responsive) await checkNavigationLayout(page, locate('landing'));
    const hero = page.frameLocator('#frame-landing').locator('.v134entry');
    assert.equal(await hero.locator('b').textContent(), '13 permainan dalam katalog');
    assert.equal(await hero.getByRole('button', { name: 'Buka Arena', exact: true }).count(), 1);
    assert.equal(await page.locator('#versiBadgeSatu').textContent(), 'VERSI V156');
    const online = page.locator('#network155');
    await online.waitFor();
    assert.match(await online.textContent(), /^Online · \d+ ms$/);
    const badge = await online.boundingBox();
    assert(Math.abs(badge.x + badge.width / 2 - 195) < 1 && badge.y < 30);
    for (const palette of roles) {
      await page.evaluate(theme => xmsSetTema(theme), palette.theme);
      await checkStyle(page, palette);
      for (const id of ['landing', 'bingo75', 'multi', 'papan']) {
        await page.evaluate(async view => { switchView(view); await xmsMuatFrame(view); }, id);
        await checkStyle(locate(id), palette);
        await capture(id + '-' + palette.theme);
      }
    }
    assert(await signIn(true));
    await page.evaluate(async () => { switchView('admin'); await xmsMuatFrame('admin'); });
    for (const palette of roles) {
      await page.evaluate(theme => xmsSetTema(theme), palette.theme);
      await checkStyle(locate('admin'), palette);
      await capture('admin-' + palette.theme);
    }
    const persisted = await page.evaluate(() => ({
      legacy: localStorage.getItem('xms_tema'), selected: localStorage.getItem('xms_theme156'),
      settings: JSON.parse(XMS141Core.encode(localStorage)).settings,
    }));
    assert.deepEqual([persisted.legacy, persisted.selected, persisted.settings.xms_theme156],
      ['retro', 'sapphire', 'sapphire']);
    assert.deepEqual(errors, []);
    console.log('PASS both V156 themes across shell, landing, Bingo 75, Multiplayer, board and admin; semantic colors AA on tested surfaces');
    console.log('PASS exactly two choices; explicit selection exported while V154/V155 preference remains intact');
    console.log('PASS verified network status centered at the top and hidden before login');
    console.log('PASS lobby and admin badge use the V156 version and 13-title catalog');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
