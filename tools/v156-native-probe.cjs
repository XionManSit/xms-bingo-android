'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { catalog } = require('../functions/catalog156');

const origin = 'https://localhost';
const output = 'native-evidence';
const boards = ['ludo', 'catur', 'gaple', 'kapal', 'kotak', 'ular'];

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

async function connect() {
  const targets = await fetch('http://127.0.0.1:9226/json/list', {
    signal: AbortSignal.timeout(5_000),
  }).then(response => response.json());
  const target = targets.find(item => item.type === 'page' && item.url.startsWith(origin + '/'));
  assert(target?.webSocketDebuggerUrl, 'Packaged Android WebView missing');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('WebView debug connection timeout')), 10_000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener('error', () => { clearTimeout(timer); reject(Error('WebView debug connection failed')); },
      { once: true });
  });
  const pending = new Map();
  const errors = [];
  let id = 0;
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const key = ++id;
      const timer = setTimeout(() => {
        pending.delete(key);
        reject(Error('WebView debug timeout ' + method));
      }, 10_000);
      pending.set(key, { resolve, reject, timer });
      socket.send(JSON.stringify({ id: key, method, params }));
    });
  }
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Fetch.requestPaused') {
      const { request, requestId } = message.params;
      const url = new URL(request.url);
      const local = url.origin === origin || url.protocol === 'data:';
      const operation = local
        ? send('Fetch.continueRequest', { requestId })
        : send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
      operation.catch(error => errors.push(error.message));
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.method === 'Page.javascriptDialogOpening') {
      errors.push('Unexpected dialog: ' + message.params.type);
      send('Page.handleJavaScriptDialog', { accept: false }).catch(error => errors.push(error.message));
    }
    const waiting = pending.get(message.id);
    if (waiting) {
      pending.delete(message.id);
      clearTimeout(waiting.timer);
      if (message.error) waiting.reject(Error(message.error.message));
      else waiting.resolve(message.result);
    }
  });
  async function evaluate(fn, arg) {
    const expression = '(' + fn.toString() + ')(' + (arg === undefined ? '' : JSON.stringify(arg)) + ')';
    const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) {
      throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    }
    return response.result.value;
  }
  async function until(fn, arg, timeout = 8_000) {
    const deadline = performance.now() + timeout;
    do {
      if (await evaluate(fn, arg)) return;
      await delay(100);
    } while (performance.now() < deadline);
    throw Error('WebView condition timeout: ' + fn.toString());
  }
  return { send, evaluate, until, errors, close: () => socket.close() };
}

async function compareWorkerTransport(evaluate) {
  const results = {};
  for (const mode of ['path', 'blob']) {
    results[mode] = await evaluate(async variant => {
      const game = 'catur';
      const initial = XMS132.init(game, ['Kamu', 'Bot']);
      const { f, t, p } = XMS132.chLegal(initial.chess)[0];
      const position = XMS132.move(game, initial, 0, 2, { type: 'chess', f, t, ...(p ? { p } : {}) });
      const legal = XMS134.botActions(game, position, true);
      const state = XMSBot135.visibleState(game, position, legal);
      let url = 'xms-extreme155.js';
      if (variant === 'blob') {
        const sources = await Promise.all(['xms-game132.js', 'xms-bot135.js', url].map(async name => {
          const response = await fetch(name);
          if (!response.ok) throw Error('Missing packaged script: ' + name);
          return response.text();
        }));
        const imports = "if(!node)importScripts('xms-game132.js','xms-bot135.js');";
        let contents = sources[2];
        if (!contents.includes('/* XMS embedded AI dependencies */')) {
          if (!contents.includes(imports)) throw Error('Unexpected Worker import bootstrap');
          contents = [sources[0], sources[1], contents.replace(imports, '')].join('\n;\n');
        }
        url = URL.createObjectURL(new Blob([contents], { type: 'application/javascript' }));
      }
      const start = performance.now();
      try {
        return await new Promise(resolve => {
          const worker = new Worker(url);
          const timer = setTimeout(() => finish('timeout'), 6000);
          function finish(status, detail) {
            clearTimeout(timer);
            worker.terminate();
            resolve({ status, elapsedMs: Math.round(performance.now() - start), detail });
          }
          worker.onerror = event => finish('error', event.message?.slice(0, 160));
          worker.onmessage = event => {
            const action = event.data?.action;
            const valid = action && legal.some(move => move.f === action.f && move.t === action.t &&
              (move.p || '') === (action.p || ''));
            finish(valid ? 'legal' : 'invalid');
          };
          worker.postMessage({ g: game, state, budget: 200, difficulty: 'extreme' });
        });
      } finally {
        if (variant === 'blob') URL.revokeObjectURL(url);
      }
    }, mode);
  }
  return results;
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const { send, evaluate, until, errors, close } = await connect();
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
    await until(() => Boolean(window.XMSOnline && window.XMSSlots &&
      window.Capacitor?.Plugins?.XmsNative && frameWindow('frame-landing')?.firebase), undefined, 20_000);
    await until(() => frameWindow('frame-landing')?.document.readyState === 'complete' &&
      document.querySelector('#splash')?.style.display === 'none', undefined, 20_000);
    assert.equal(await evaluate(() => XMS145.embedded), true);
    assert.equal(await evaluate(() => XMS_BUILD.versionCode), 15601);
    assert.equal(await evaluate(() => XMSOnline.allowed()), false);
    const catalogState = await evaluate(() => {
      const cards = [...frameWindow('frame-landing').document.querySelectorAll('.arena-game-grid .arena-game')];
      return { ids: cards.map(item => item.dataset.game).sort(),
        disabled: cards.filter(item => item.querySelector('button:disabled')).length,
        catalogModule: typeof frameWindow('frame-landing').XMSCatalog156,
      };
    });
    console.log('Android catalog readiness', JSON.stringify(catalogState));
    assert.deepEqual(catalogState.ids, catalog.map(game => game.id).sort());
    assert.equal(catalogState.disabled, 5);
    await evaluate(() => { openPapan(null, 'catur'); XMS134.aiBoard(); });
    assert.equal(await evaluate(() => !!document.querySelector('#frame-papan[src], #v134BotBoard')), false);
    console.log('PASS packaged catalog, five slots closed and guest access denied');

    await evaluate(async () => {
      await frameWindow('frame-landing').xmsAuthSiap;
    });
    console.log('Starting local synthetic session after Firebase Auth initialization');
    await evaluate(() => {
      // This fixture changes only the WebView's reported connection state. The
      // emulator stays in airplane mode and CDP still blocks external requests.
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
      const landing = frameWindow('frame-landing');
      landing.firebase.auth = () => ({ currentUser: { uid: 'demo', email: 'demo@example.invalid' } });
      window.xmsUid = () => 'demo';
      window.xmsApi = async (method, url) => url.includes('emailIndex/') ? { uid: 'demo', username: 'Demo' } : null;
      localStorage.setItem('xms_suara', 'OFF');
      setAuthUser({ username: 'Demo' });
      landing.renderTampilanUser({ username: 'Demo' });
      void XMSOnline.changed();
    });
    console.log('Synthetic session state', JSON.stringify(await evaluate(() => ({
      online: navigator.onLine, visible: !document.hidden, profile: !!getAuthUser()?.username,
    }))));
    await until(() => XMSOnline.allowed(), undefined, 15_000);
    console.log('PASS synthetic session verified by the packaged online guard');

    // The AVD remains physically isolated before and after this probe.
    // Do not pause Worker script loads through the debug transport.
    await send('Fetch.disable');
    const workerAsset = await evaluate(async () => {
      const response = await fetch('xms-extreme155.js', { cache: 'no-store' });
      const body = await response.text();
      return { status: response.status, contentType: response.headers.get('content-type'),
        bundled: body.includes('/* XMS embedded AI dependencies */'),
        imports: body.includes("importScripts('xms-game132.js','xms-bot135.js')") };
    });
    console.log('Packaged Worker asset', JSON.stringify(workerAsset));
    assert.equal(workerAsset.status, 200);
    assert(workerAsset.bundled && !workerAsset.imports, 'Embedded AI Worker must carry its own dependencies');
    await evaluate(() => {
      XMS144.setMode('eco');
      const NativeWorker = window.Worker;
      const events = window.qaAiWorkerEvents = [];
      window.Worker = class ObservedWorker extends NativeWorker {
        constructor(url, options) {
          const record = { source: new URL(url, location.href).pathname, events: [] };
          if (events.length === 12) events.shift();
          events.push(record);
          super(url, options);
          this.eventsForQa = record.events;
          this.addEventListener('message', ({ data }) => {
            record.events.push(data?.ready === true ? 'ready' : 'response');
          });
          this.addEventListener('messageerror', () => record.events.push('invalid response'), { once: true });
          this.addEventListener('error', event => {
            record.events.push(event.message?.slice(0, 160) || 'worker error without message');
          }, { once: true });
        }
        terminate() {
          this.eventsForQa.push('terminate');
          return super.terminate();
        }
      };
    });
    console.log('Starting Android AI smoke check in Eco');
    assert.equal(await evaluate(() => {
      XMS134.aiBoard();
      return !!document.querySelector('#v134BotGame');
    }), true);
    console.log('PASS native AI game picker');
    console.log('Starting WebView frame callbacks');
    await evaluate(() => {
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
      if (opened < boards.length) console.log('Opening native AI board', game);
      if (opened > 0) await evaluate(() => XMS134.aiBoard());
      if (opened === 0) console.log('Selecting the first native AI board');
      assert.equal(await evaluate(id => {
        const gamePicker = document.querySelector('#v134BotGame');
        const levelPicker = document.querySelector('#v156Difficulty');
        gamePicker.value = id;
        gamePicker.dispatchEvent(new Event('change', { bubbles: true }));
        levelPicker.value = 'extreme';
        levelPicker.dispatchEvent(new Event('change', { bubbles: true }));
        return gamePicker.value === id && levelPicker.value === 'extreme';
      }, game), true);
      if (opened < boards.length) console.log('Starting selected native AI board', game);
      await evaluate(() => document.querySelector('#v134BotStart').click());
      await until(id => {
        const board = document.querySelector('#v134BotBoard');
        return board?.dataset.game142 === id && board.childElementCount > 0;
      }, game);
      if (game === 'catur') {
        if (!caturMs.length) console.log('Requesting the first native Catur reply');
        const moveStarted = performance.now();
        try {
          await evaluate(async () => {
            const first = XMS134.botActions('catur', XMS132.init('catur', ['Kamu', 'Bot']))[0];
            await xmsGame132Action(first);
          });
          await until(() => document.querySelectorAll('#aiHistory155 li').length >= 2, undefined, 11_000);
        } catch (error) {
          const diagnosis = await evaluate(() => ({
            history: document.querySelectorAll('#aiHistory155 li').length,
            boardStatus: document.querySelector('#v134BotInfo')?.textContent.trim(),
            message: document.querySelector('.v134msg')?.textContent.trim(),
            online: XMSOnline.allowed(),
            workers: window.qaAiWorkerEvents,
          }));
          fs.writeFileSync(output + '/catur-diagnosis.json', JSON.stringify(diagnosis, null, 2) + '\n');
          console.error('Android Catur diagnosis', JSON.stringify(diagnosis));
          try {
            const transport = await compareWorkerTransport(evaluate);
            fs.writeFileSync(output + '/worker-transport.json', JSON.stringify(transport, null, 2) + '\n');
            console.error('Android Catur Worker transport', JSON.stringify(transport));
          } catch (diagnosticError) {
            console.error('Android Worker transport diagnostic failed', diagnosticError.message);
          }
          throw error;
        }
        caturMs.push(Math.round(performance.now() - moveStarted));
      }
      if (opened < boards.length) console.log('PASS native AI board', game);
      await evaluate(() => XMS134.close());
      assert.equal(await evaluate(() => !!document.querySelector('#v134BotBoard')), false);
      assert.deepEqual(errors, []);
      opened++;
    }
    const intervals = await evaluate(() => {
      const sample = window.qaAndroidFrames;
      cancelAnimationFrame(sample.request);
      delete window.qaAndroidFrames;
      return sample.intervals;
    });
    const seconds = Math.round((performance.now() - started) / 1000);
    assert(intervals.length > 100 && caturMs.length > 0);
    intervals.sort((a, b) => a - b);
    const result = {
      graphics: 'eco', seconds, opened, caturMs,
      rafMs: { count: intervals.length, p50: intervals[Math.ceil(intervals.length * 0.5) - 1],
        p95: intervals[Math.ceil(intervals.length * 0.95) - 1], max: intervals.at(-1) },
    };
    fs.writeFileSync(output + '/metrics.json', JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
    console.log('PASS Android WebView AI Extreme timing on isolated emulator');

    for (const landscape of [true, false]) {
      await evaluate(enable => Capacitor.Plugins.XmsNative.slotMode({ enable }), landscape);
      await until(enable => (innerWidth > innerHeight) === enable, landscape);
      await delay(900);
      const viewport = await evaluate(() => ({ width: innerWidth, height: innerHeight }));
      console.log('PASS native orientation bridge', JSON.stringify({ landscape, viewport, screenshot: capture(landscape) }));
    }
    assert.deepEqual(errors, []);
  } finally {
    close();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
