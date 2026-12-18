'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getAuth } = sdk('firebase-admin/auth');
const { getDatabase } = sdk('firebase-admin/database');
const { verifySession } = require('../functions/session156');

const projectId = 'demo-xms-v156';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
for (const name of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST']) {
  assert.match(process.env[name] || '', /^127\.0\.0\.1:\d+$/);
}
const app = initializeApp({ projectId, databaseURL: 'https://' + projectId + '.firebaseio.com' });
const auth = getAuth(app);
const root = getDatabase(app).ref('config');
const config = { read: async path => (await root.child(path).get()).val() };

async function fixture(name, emailVerified = true) {
  const email = name + '@example.invalid';
  const password = randomUUID();
  const user = await auth.createUser({ email, password, emailVerified });
  const renew = async () => {
    const response = await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST +
      '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
      method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    assert.equal(response.status, 200);
    return (await response.json()).idToken;
  };
  const profile = { email, authUid: user.uid };
  const index = 'emailIndex/' + name + '_at_example,invalid';
  await root.update({ [index]: { username: name, uid: user.uid }, ['users/' + name]: profile });
  return { email, uid: user.uid, token: await renew(), renew, index };
}

async function run() {
  const player = await fixture('pqa');
  const owner = await fixture('oqa');
  const pending = await fixture('uqa', false);
  const check = (token, audience = 'player', now) => verifySession({ auth, config }, token, audience, now);
  const deny = (token, code, audience, now) => assert.rejects(check(token, audience, now), { code });

  await root.child('admin/email').set(owner.email);
  assert.deepEqual(await check(player.token), { uid: player.uid, role: 'player', username: 'pqa' });
  assert.deepEqual(await check(owner.token, 'admin'), { uid: owner.uid, role: 'admin' });
  await deny('bad token', 'invalid-token');
  await deny(player.token, 'admin-required', 'admin');
  await deny(owner.token, 'reauth-required', 'admin', Date.now() + 301000);
  await deny(pending.token, 'unverified-email');

  await auth.updateUser(pending.uid, { emailVerified: true });
  await deny(pending.token, 'unverified-email');
  assert.equal((await check(await pending.renew())).uid, pending.uid);

  await root.child(player.index + '/uid').set(owner.uid);
  await deny(player.token, 'profile-required');
  await root.child(player.index + '/uid').set(player.uid);
  await root.child('hosts/pqa').set({ authUid: owner.uid, email: owner.email });
  await deny(player.token, 'profile-required');
  await root.child('hosts/pqa').remove();
  await root.child('users/pqa/email').set(owner.email);
  await deny(player.token, 'profile-required');
  await root.child('users/pqa/email').set(player.email);

  await root.child('blokir/pqa/sampai').set(Date.now() + 60000);
  await deny(player.token, 'blocked');
  await root.child('blokir/pqa/sampai').set(Date.now() - 10000);
  assert.equal((await check(player.token)).uid, player.uid);
  await root.child('users/pqa/nonaktif').set(true);
  await deny(player.token, 'blocked');
  await root.child('users/pqa/nonaktif').remove();

  await auth.updateUser(player.uid, { disabled: true });
  await deny(player.token, 'auth/user-disabled');
  await auth.updateUser(player.uid, { disabled: false });
  await new Promise(resolve => setTimeout(resolve, 1200));
  await auth.revokeRefreshTokens(player.uid);
  await deny(player.token, 'auth/id-token-revoked');
  assert.equal((await check(await player.renew())).uid, player.uid);
  console.log('PASS Firebase Auth and RTDB demo session: 5 verified contexts, 12 denied, revoked session recovers with new sign-in');
}

run().catch(error => {
  console.error(error.name, error.code || '', error.message.slice(0, 150));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
