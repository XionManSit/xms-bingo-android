'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { startDemoSlot } = require('./v156/demo-slot-http.cjs');
const { previewGrant, confirmGrant, returnCoins } = require('../functions/coin-grants156');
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
      assert.equal(response.status, expected, path + ' status');
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const result = await response.json();
      if (expected >= 400) assert.deepEqual(result, { error: 'Permintaan ditolak.' });
      return result;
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

    console.log('PASS loopback slot HTTP round trip, four protocol errors, malformed/oversize input, unauthenticated denial and zero initial balance');
    console.log('PASS verified admin grant, parallel spin replay returns one receipt, cross-UID isolation and matching player return');
    console.log('PASS blocked profile denied at HTTP recovery, with rules and service limited to demo');
  } finally {
    await demo.close();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
