'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { startDemoSlot } = require('./v156/demo-slot-http.cjs');
const { previewGrant, confirmGrant, returnCoins } = require('../functions/coin-grants156');
const { catalog } = require('../functions/catalog156');
const { VERSION } = require('../functions/slot-model156');

async function fixture(demo, name) {
  const { auth } = demo.services;
  const email = name + '@example.invalid';
  const password = randomUUID();
  const { uid } = await auth.createUser({ email, password, emailVerified: true });
  await demo.configRoot.update({ ['users/' + name]: { authUid: uid, email, username: name },
    ['emailIndex/' + name + '_at_example,invalid']: { uid, username: name } });
  const response = await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST +
    '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }), redirect: 'error',
  });
  assert.equal(response.status, 200);
  return { uid, email, name, token: (await response.json()).idToken };
}

async function run() {
  const demo = await startDemoSlot();
  try {
    const [owner, player, other] = await Promise.all(['operatorqa', 'playerqa', 'otherqa'].map(name => fixture(demo, name)));
    await demo.configRoot.child('admin/email').set(owner.email);

    async function post(path, token, json, expected, options = {}) {
      const response = await fetch(demo.base + path, {
        method: options.method || 'POST', redirect: 'error',
        headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}),
          'Content-Type': options.contentType || 'application/json' },
        body: options.method === 'GET' ? undefined : options.raw ?? JSON.stringify(json),
      });
      assert.equal(response.headers.get('cache-control'), 'no-store');
      if (response.status === 503 && options.allowTransient) {
        assert.deepEqual(await response.json(), { error: 'Layanan tidak tersedia.' });
        return null;
      }
      assert.equal(response.status, expected, path + ' status');
      const result = await response.json();
      if (expected >= 400) assert.deepEqual(result, { error: 'Permintaan ditolak.' });
      return result;
    }

    if (process.argv.includes('--load')) {
      await measureThemes(demo, owner, other, post);
      return;
    }

    const spin = '/slot/spin';
    const lookup = '/slot/reconcile';
    const input = { requestId: randomUUID(), game: 'zeus', version: VERSION };
    await post(spin, null, input, 401);
    await post(spin, 'invalid.token', input, 401);
    await post(spin, player.token, input, 405, { method: 'GET' });
    await post('/unavailable', player.token, input, 404);
    await post(spin, player.token, input, 400, { raw: '{' });
    await post(spin, player.token, input, 413, { raw: 'x'.repeat(2049) });
    await post(spin, player.token, input, 415, { contentType: 'text/plain' });
    await post(spin, player.token, { ...input, uid: other.uid }, 400);
    await post(spin, player.token, input, 409);
    assert.equal((await demo.services.db.collection('slotReceipts156').get()).size, 0);

    const grant = randomUUID();
    await previewGrant(demo.services, owner.token, grant, [{ username: player.name, amount: 50 }]);
    await confirmGrant(demo.services, owner.token, grant);
    const [first, retry] = await Promise.all([
      post(spin, player.token, input, 200), post(spin, player.token, input, 200),
    ]);
    assert.deepEqual(retry, first);
    assert.deepEqual(demo.diagnostics(), { coalescedSpins: 1, pendingSpins: 0 });
    assert.equal(first.entry.uid, player.uid);
    assert.equal(first.entry.cost, 10);
    assert.equal(first.entry.after, 40 + first.round.payout);
    assert.equal((await demo.services.db.collection('slotReceipts156').get()).size, 1);
    assert.deepEqual(await post(lookup, player.token, { requestId: input.requestId }, 200), { receipt: first });
    assert.deepEqual(await post(lookup, other.token, { requestId: input.requestId }, 200), { receipt: null });
    await post(spin, player.token, { ...input, game: 'aztec' }, 409);

    const returned = await returnCoins(demo.services, player.token, randomUUID(), 5);
    assert.equal(returned.recipient, owner.uid);
    assert.equal(returned.after, first.entry.after - 5);
    await demo.configRoot.child('users/' + player.name + '/nonaktif').set(true);
    await post(lookup, player.token, { requestId: input.requestId }, 403);
    await post(spin, player.token, input, 403);

    console.log('PASS loopback slot HTTP round trip, four protocol errors, malformed/oversize input, unauthenticated denial and zero initial balance');
    console.log('PASS verified admin grant, parallel spin replay returns one receipt, cross-UID isolation and matching player return');
    console.log('PASS blocked profile denied at HTTP recovery and replay after the in-flight result was removed');
  } finally {
    await demo.close();
  }
}

async function measureThemes(demo, owner, other, post) {
  const themes = catalog.filter(game => game.category === 'slot');
  const players = await Promise.all(themes.map(({ id }) => fixture(demo, 'load' + id)));
  const openingBalance = 200;
  const grant = randomUUID();
  await previewGrant(demo.services, owner.token, grant,
    players.map(player => ({ username: player.name, amount: openingBalance })));
  await confirmGrant(demo.services, owner.token, grant);
  const samples = { clientA: [], clientB: [], recovery: [] };
  let busyResponses = 0;

  async function recover(path, player, body) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const receipt = await post(path, player.token, body, 200, { allowTransient: true });
      if (receipt !== null) return receipt;
      busyResponses++;
      await delay(150 * 2 ** attempt);
      if (path === '/slot/spin') {
        const recorded = await post('/slot/reconcile', player.token, { requestId: body.requestId }, 200,
          { allowTransient: true });
        if (recorded?.receipt) return recorded.receipt;
      }
    }
    throw Error('Demo backpressure exceeded the bounded recovery budget');
  }

  async function timed(stage, path, player, body) {
    const start = performance.now();
    const result = await recover(path, player, body);
    samples[stage].push({ ms: performance.now() - start,
      bytes: Buffer.byteLength(JSON.stringify(body)) + Buffer.byteLength(JSON.stringify(result)) });
    return result;
  }

  const summary = await Promise.all(themes.map(async ({ id: game }, i) => {
    const player = players[i];
    let balance = openingBalance;
    const rounds = 6;
    for (let j = 0; j < rounds; j++) {
      const requestId = randomUUID();
      const spin = { requestId, game, version: VERSION };
      const [first, replay] = await Promise.all([
        timed('clientA', '/slot/spin', player, spin),
        timed('clientB', '/slot/spin', player, spin),
      ]);
      assert.deepEqual(first, replay);
      assert.equal(first.entry.game, game);
      assert.equal(first.entry.uid, player.uid);
      assert.equal(first.entry.before, balance);
      balance += first.entry.payout - first.entry.cost;
      assert.equal(first.entry.after, balance);
      assert(balance >= 0);
      const lookup = { requestId };
      assert.deepEqual(await timed('recovery', '/slot/reconcile', player, lookup), { receipt: first });
      assert.deepEqual(await post('/slot/reconcile', other.token, lookup, 200), { receipt: null });
    }
    const wallet = demo.services.db.collection('coins156').doc(player.uid);
    const [state, ledger] = await Promise.all([wallet.get(), wallet.collection('entries').get()]);
    assert.equal(state.data().units, balance);
    assert.equal(ledger.docs.filter(doc => doc.data().kind === 'spin').length, rounds);
    return { game, rounds };
  }));
  assert.equal((await demo.services.db.collection('slotReceipts156').get()).size, 30);
  const traffic = Object.fromEntries(Object.entries(samples).map(([stage, observations]) => {
    observations.sort((a, b) => a.ms - b.ms);
    const percentile = q => Math.round(observations[Math.ceil(observations.length * q) - 1].ms);
    return [stage, { count: observations.length, p50ms: percentile(0.5), p95ms: percentile(0.95),
      successfulJsonBytes: observations.reduce((bytes, observation) => bytes + observation.bytes, 0) }];
  }));
  const counts = demo.diagnostics();
  assert(counts.coalescedSpins > 0);
  assert.equal(counts.pendingSpins, 0);
  console.log(JSON.stringify({ summary, traffic, extraCrossUidRequests: 30,
    maxConcurrentSpinRequests: 10, busyResponses, ...counts }));
  console.log('PASS 30 unique rounds across all five themes, with replay, official demo recovery, UID isolation and final ledger reconciliation');
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
