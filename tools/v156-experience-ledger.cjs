'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getFirestore } = sdk('firebase-admin/firestore');
const { settleExperience } = require('../functions/experience-ledger156');

assert.equal(process.env.GCLOUD_PROJECT, 'demo-xms-v155');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/);

const app = initializeApp({ projectId: 'demo-xms-v155' });
const db = getFirestore(app);
const id = key => createHash('sha256').update(key).digest('hex');
const results = db.collection('officialResults156');
const wallets = db.collection('experience156');
const receipts = db.collection('experienceReceipts156');

async function run() {
  const result = {
    schema: 1, game: 'catur', mode: 'multi',
    participants: [{ uid: 'qaOne', outcome: 'win' }, { uid: 'qaTwo', outcome: 'loss' }],
  };
  const first = id('match-one');
  await assert.rejects(settleExperience(db, first), /missing official result/);
  await assert.rejects(settleExperience(db, 'arbitrary-client-id'), /invalid result ID/);
  await results.doc(first).create(result);
  const retries = await Promise.all(Array.from({ length: 4 }, () => settleExperience(db, first)));
  for (const entries of retries) {
    assert.deepEqual(entries, retries[0]);
    assert.deepEqual(entries.map(({ delta, before, after, seq }) => [delta, before, after, seq]),
      [[320, 0, 320, 1], [60, 0, 60, 1]]);
  }
  assert.equal((await receipts.get()).size, 1);
  assert.equal((await wallets.doc('qaTwo').collection('entries').get()).size, 1);
  await results.doc(first).update({ participants: result.participants.map(row => ({ ...row, outcome: 'draw' })) });
  await assert.rejects(settleExperience(db, first), /immutable result changed/);

  const bad = [
    { ...result, participants: [...result.participants, result.participants[0]] },
    { ...result, participants: result.participants.map(row => ({ ...row, outcome: 'win' })) },
    { ...result, participants: result.participants.map(row => ({ ...row, outcome: 'quit' })) },
    { ...result, game: 'phoenix' },
    { schema: 1, mode: 'ai', difficulty: 'extreme', game: 'bingo75', participants: [result.participants[0]] },
  ];
  for (const [n, source] of bad.entries()) {
    const report = id('bad-' + n);
    await results.doc(report).create(source);
    await assert.rejects(settleExperience(db, report));
    assert.equal((await receipts.doc(report).get()).exists, false);
  }
  assert.deepEqual((await wallets.doc('qaOne').get()).data(), { units: 320, seq: 1 });
  await wallets.doc('qaTwo').set({ units: Number.MAX_SAFE_INTEGER, seq: 1 });
  const overflow = id('overflow');
  await results.doc(overflow).create(result);
  await assert.rejects(settleExperience(db, overflow), /invalid balance or sequence/);
  assert.deepEqual((await wallets.doc('qaOne').get()).data(), { units: 320, seq: 1 });
  assert.equal((await receipts.get()).size, 1);
  console.log('PASS Firestore EXP atomic award, 4 retries, immutable result, 8 invalid cases and overflow rollback');
}
run().catch(error => {
  console.error(error.name, error.message.slice(0, 170));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
