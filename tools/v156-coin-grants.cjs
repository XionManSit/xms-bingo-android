'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getFirestore } = sdk('firebase-admin/firestore');
const { previewGrant, confirmGrant } = require('../functions/coin-grants156');

assert.equal(process.env.GCLOUD_PROJECT, 'demo-xms-v156');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/);
const app = initializeApp({ projectId: 'demo-xms-v156' });
const db = getFirestore(app);
const at = 1_770_000_000_000;
const accounts = Object.fromEntries(['owner', 'alice', 'bobby', 'carla'].map(uid => [
  uid, { uid, email: uid + '@example.invalid', emailVerified: true },
]));
const records = {
  'admin/email': accounts.owner.email,
  'users/alice': { authUid: 'alice', email: accounts.alice.email },
  'users/bobby': { authUid: 'bobby', email: accounts.bobby.email },
};
const services = {
  db,
  auth: {
    verifyIdToken: async (token, checkRevoked) => {
      assert.equal(checkRevoked, true);
      return { ...accounts[token], email_verified: true, auth_time: Math.floor(at / 1000) };
    },
    getUser: async uid => accounts[uid],
  },
  config: { read: async key => records[key] ?? null },
};
const preview = (id, rows, token = 'owner') => previewGrant(services, token, id, rows, at);
const confirm = (id, delta = 0) => confirmGrant(services, 'owner', id, at + delta);
const read = async name => (await db.collection('coins156').doc(name).get()).data();

async function run() {
  const rows = [{ username: 'Bobby', amount: 6 }, { username: 'alice', amount: 4 }];
  const id = randomUUID();
  await assert.rejects(preview(id, rows, 'alice'), { code: 'admin-required' });
  await assert.rejects(preview(id, [...rows, { username: 'ALICE', amount: 1 }]), /duplicate/);
  await assert.rejects(preview(id, [{ username: '../alice', amount: 1 }]), /invalid/);
  const plan = await preview(id, rows);
  assert.deepEqual(plan.entries.map(e => [e.username, e.before, e.after]), [['alice', 0, 4], ['bobby', 0, 6]]);
  assert.deepEqual(await preview(id, [...rows].reverse()), plan);
  assert.equal(await read('alice'), undefined);
  await assert.rejects(preview(id, [{ username: 'alice', amount: 9 }]), /conflict/);

  const recipient = records['users/bobby'];
  records['users/bobby'] = { authUid: 'carla', email: accounts.carla.email };
  await assert.rejects(confirm(id), /recipient changed/);
  records['users/bobby'] = { ...recipient, nonaktif: true };
  await assert.rejects(confirm(id), /unavailable/);
  records['users/bobby'] = recipient;
  await assert.rejects(confirm(id, 300000), /expired/);

  const competing = randomUUID();
  await preview(competing, rows);
  const confirmed = await Promise.all(Array.from({ length: 4 }, () => confirm(id)));
  assert.equal(confirmed[0].state, 'confirmed');
  confirmed.forEach(value => assert.deepEqual(value, confirmed[0]));
  await assert.rejects(confirm(competing), /wallet changed/);
  assert.deepEqual(await read('alice'), { units: 4, seq: 1 });
  assert.deepEqual(await read('bobby'), { units: 6, seq: 1 });
  assert.equal((await db.collection('coinGrantAudit156').get()).size, 1);
  assert.equal((await db.collection('coins156').doc('alice').collection('entries').get()).size, 1);
  assert.equal((await db.collection('slotWallets155').get()).size, 0);
  console.log('PASS grant draft without balance mutation, 4 confirmations converge, 8 denials, atomic V156 ledger and audit');
}
run().catch(error => {
  console.error(error.name, error.message.slice(0, 200));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
