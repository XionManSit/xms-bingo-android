'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getFirestore } = sdk('firebase-admin/firestore');
const { settleExperience, auditSnapshot } = require('../functions/experience-ledger156');

assert.equal(process.env.GCLOUD_PROJECT, 'demo-xms-v155');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/);

const app = initializeApp({ projectId: 'demo-xms-v155' });
const db = getFirestore(app);
const id = key => createHash('sha256').update(key).digest('hex');
const results = db.collection('officialResults156');
const wallets = db.collection('experience156');
const receipts = db.collection('experienceReceipts156');

async function checkClientRules() {
  const { initializeTestEnvironment, assertFails } = require('@firebase/rules-unit-testing');
  const { doc, getDoc, setDoc } = require('firebase/firestore');
  const { readFileSync } = require('node:fs');
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
  const env = await initializeTestEnvironment({
    projectId: 'demo-xms-v155',
    firestore: { host, port: Number(port), rules: readFileSync('firestore.rules', 'utf8') },
  });
  try {
    const clients = [env.unauthenticatedContext(), env.authenticatedContext('qaOne'),
      env.authenticatedContext('qaOther'), env.authenticatedContext('qaOperator', { admin: true })];
    for (const context of clients) {
      const client = context.firestore();
      for (const path of ['officialResults156/' + id('match-one'), 'experience156/qaOne',
        'experience156/qaOne/entries/' + id('match-one'), 'experienceReceipts156/' + id('match-one')]) {
        await assertFails(getDoc(doc(client, path)));
        await assertFails(setDoc(doc(client, path), { fixture: true }));
      }
    }
    console.log('PASS 32 client denials for synthetic official results, EXP wallets, entries and receipts');
  } finally {
    await env.cleanup();
  }
}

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
  const exportState = {
    results: [{ id: first, result }],
    receipts: [{ id: first, ...(await receipts.doc(first).get()).data() }],
    wallets: await Promise.all(['qaOne', 'qaTwo'].map(async uid => ({
      uid, ...(await wallets.doc(uid).get()).data(),
      entries: (await wallets.doc(uid).collection('entries').orderBy('seq').get()).docs.map(doc => doc.data()),
    }))),
  };
  const cipher = require('./v156/backup-envelope.cjs');
  const key = require('node:crypto').randomBytes(32);
  const archive = cipher.sealSnapshot(Buffer.from(JSON.stringify(exportState)), key,
    { source: 'synthetic', createdAt: Date.now() });
  const restored = JSON.parse(cipher.openSnapshot(archive, key, 'synthetic').bytes);
  assert.deepEqual(auditSnapshot(restored), { wallets: 2, receipts: 1, entries: 2 });
  for (const modify of [
    archive => archive.receipts.push(archive.receipts[0]),
    archive => { archive.results.length = 0; },
    archive => archive.wallets.pop(),
    archive => { archive.wallets[0].units++; },
    archive => { archive.wallets[0].entries[0].after++; },
    archive => { archive.results[0].result.participants.reverse(); archive.receipts[0].entries.reverse(); },
  ]) {
    const altered = structuredClone(restored);
    modify(altered);
    assert.throws(() => auditSnapshot(altered), /EXP integrity/);
  }
  console.log('PASS encrypted EXP snapshot verified against result, receipt, entries and balance. Six inconsistent snapshots rejected.');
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
  await checkClientRules();
  console.log('PASS Firestore EXP atomic award, 4 retries, immutable result, 8 invalid cases and overflow rollback');
}
run().catch(error => {
  console.error(error.name, error.message.slice(0, 170));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
