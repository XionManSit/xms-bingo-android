'use strict';

const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { auditArchive } = require('../functions/backup-audit156');
const { entryDigest } = require('../functions/slots');
const { sealSnapshot, openSnapshot } = require('./v156/backup-envelope.cjs');

const digest = value => createHash('sha256').update(value).digest('hex');
const uid = 'qaPlayer';
const operator = 'qaOwner';
const id = digest('grant');
const entry = {
  uid, id, actor: operator, kind: 'grant', status: 'confirmed', from: operator, to: uid,
  seq: 1, before: 0, after: 50, amount: 50, delta: 50, spin: null,
};
const resultId = digest('match');
const participants = [{ uid, outcome: 'win' }];
const awards = [{ uid, delta: 80, outcome: 'win' }];
const experienceEntry = {
  ...awards[0], resultId, game: 'catur', before: 0, after: 80, seq: 1,
};
const archive = {
  schema: 1,
  scope: [uid],
  coins155: [{
    uid, entries: [entry],
    requests: { [id]: { uid, actor: operator, fingerprint: digest(JSON.stringify(['grant', uid, 50, null])),
      digest: entryDigest(entry) } },
    wallet: { seq: 1, balance: 50, distributed: 50, returned: 0, free: {}, lastByGame: {} },
  }],
  experience156: {
    wallets: [{ uid, units: 80, seq: 1, entries: [experienceEntry] }],
    receipts: [{ id: resultId, entries: [experienceEntry],
      fingerprint: digest(JSON.stringify([1, 'catur', 'ai', 'easy', awards])) }],
    results: [{ id: resultId, result: { schema: 1, game: 'catur', mode: 'ai', difficulty: 'easy', participants } }],
  },
};
const key = randomBytes(32);
const cipher = sealSnapshot(Buffer.from(JSON.stringify(archive)), key, { source: 'synthetic', createdAt: Date.now() });
const decoded = JSON.parse(openSnapshot(cipher, key, 'synthetic').bytes);
assert.deepEqual(auditArchive(decoded), {
  accounts: 1, coinWallets: 1, coinEntries: 1, experience: { wallets: 1, receipts: 1, entries: 1 },
});
for (const change of [
  a => a.scope.push(uid),
  a => { a.scope[0] = 'qaDifferent'; },
  a => { a.experience156.results.push({ id: digest('pending'), result: { participants: [{ uid: 'qaOther' }] } }); },
  a => a.coins155.push(a.coins155[0]),
  a => { a.coins155[0].requests[id].uid = 'qaOther'; },
  a => { a.coins155[0].wallet.balance++; },
  a => { a.experience156.wallets[0].units++; },
]) {
  const mutated = structuredClone(archive);
  change(mutated);
  assert.throws(() => auditArchive(mutated), /integrity/i);
}
console.log('PASS encrypted archive scope, legacy coin replay and V156 EXP reconciliation; 7 inconsistent archives denied');

const { run } = require('./v156-backup-file.cjs');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'xms-v156-archive-qa-'));
try {
  const keyFile = path.join(work, 'key');
  const source = path.join(work, 'source.json');
  const sealed = path.join(work, 'sealed.xms');
  const restored = path.join(work, 'restored.json');
  fs.writeFileSync(keyFile, key, { mode: 0o600 });
  fs.writeFileSync(source, JSON.stringify(archive), { mode: 0o600 });
  run('seal', keyFile, source, sealed);
  const preview = run('preview-archive', keyFile, sealed);
  assert.deepEqual(preview.audit, auditArchive(archive));
  assert(!fs.existsSync(restored));
  assert.deepEqual(run('restore-archive', keyFile, sealed, restored), preview);
  assert.deepEqual(JSON.parse(fs.readFileSync(restored)), archive);
  assert.throws(() => run('restore-archive', keyFile, sealed, restored), /EEXIST/);
  const broken = structuredClone(archive);
  broken.coins155[0].wallet.balance++;
  fs.writeFileSync(source, JSON.stringify(broken));
  const bad = path.join(work, 'bad.xms');
  const rejected = path.join(work, 'rejected.json');
  run('seal', keyFile, source, bad);
  assert.throws(() => run('restore-archive', keyFile, bad, rejected), /integrity/i);
  assert(!fs.existsSync(rejected));
  console.log('PASS file Smart Restore audits before writing, previews without writing, and refuses overwrite');

  const retention = path.join(work, 'retention');
  fs.mkdirSync(retention);
  fs.writeFileSync(source, JSON.stringify(archive));
  const realNow = Date.now;
  const now = realNow();
  try {
    for (const [file, age] of [['recent.xms', 1], ['keep-minimum.xms', 30], ['expired.xms', 40], ['future.xms', -1]]) {
      Date.now = () => now - age * 86400000;
      run('seal', keyFile, source, path.join(retention, file));
    }
  } finally {
    Date.now = realNow;
  }
  fs.copyFileSync(bad, path.join(retention, 'invalid-ledger.xms'));
  const beforeNames = fs.readdirSync(retention).sort();
  const plan = run('plan-retention', keyFile, retention, '7', '2');
  assert.deepEqual(plan.retain.map(row => row.file), ['recent.xms', 'keep-minimum.xms']);
  assert.deepEqual(plan.expired.map(row => row.file), ['expired.xms']);
  assert.deepEqual(plan.unverified, ['future.xms', 'invalid-ledger.xms']);
  assert.deepEqual(fs.readdirSync(retention).sort(), beforeNames);
  console.log('PASS retention preview keeps minimum verified copies, excludes unsafe archives and does not delete files');
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

async function testDemoRestore() {
  const { openDemoRestore } = require('./v156/demo-restore.cjs');
  const demo = await openDemoRestore();
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xms-v156-restore-demo-'));
  try {
    const keyFile = path.join(stagingDir, 'key');
    const source = path.join(stagingDir, 'archive.json');
    const good = path.join(stagingDir, 'valid.xms');
    const bad = path.join(stagingDir, 'bad.xms');
    fs.writeFileSync(keyFile, key, { mode: 0o600 });
    const batch = digest('grant156');
    const row = { uid, seq: 1, amount: 20, before: 0, after: 20 };
    const ledgerEntry = { ...row, actor: operator, batch, kind: 'grant', time: 10 };
    const sourceArchive = { ...archive, testPadding: 'x'.repeat(240000), coins156: {
      wallets: [{ uid, seq: 1, units: 20, entries: [{ id: batch, value: ledgerEntry }] }],
      grantBatches: [{ id: batch, value: { actor: operator, state: 'confirmed', rows: [row], confirmedAt: 10, expiresAt: 20 } }],
      grantAudit: [{ id: batch, value: { actor: operator, batch, time: 10, count: 1 } }],
      returns: [], returnAudit: [],
    } };
    fs.writeFileSync(source, JSON.stringify(sourceArchive), { mode: 0o600 });
    const { sha256 } = run('seal', keyFile, source, good);
    const altered = structuredClone(sourceArchive);
    altered.coins156.wallets[0].units++;
    fs.writeFileSync(source, JSON.stringify(altered));
    run('seal', keyFile, source, bad);
    const sentinel = demo.db.collection('coins156').doc('qaExistingRestoreSentinel');
    const staging = demo.db.collection('qaRestores156');
    await sentinel.create({ units: 125, seq: 1 });

    await assert.rejects(demo.restore(keyFile, bad), /integrity/i);
    assert.equal((await staging.get()).size, 0);
    const [first, second] = await Promise.all([demo.restore(keyFile, good), demo.restore(keyFile, good)]);
    assert.deepEqual(first, second);
    assert.equal(first.parts, 2);
    assert.equal(first.sha256, sha256);
    assert.deepEqual(first.audit, auditArchive(sourceArchive));
    assert.equal((await staging.get()).size, 1);
    assert.deepEqual((await sentinel.get()).data(), { units: 125, seq: 1 });
    assert.equal((await demo.db.collection('experience156').get()).size, 0);

    const firstChunk = staging.doc(sha256).collection('parts').doc('000');
    const changed = Buffer.from((await firstChunk.get()).get('bytes'));
    changed[0] ^= 1;
    await firstChunk.update({ bytes: changed });
    await assert.rejects(demo.verify(sha256), /digest mismatch/);
    await assert.rejects(demo.restore(keyFile, good), /digest mismatch/);
    console.log('PASS demo Firestore staged restore audits legacy coins, EXP and V156 coins; concurrent retry shares one two-part restore');
    console.log('PASS invalid archive yields no writes, altered staged bytes fail verification, and original wallet is untouched');
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
    await demo.close();
  }
}

if (process.argv.includes('--emulator-restore')) {
  testDemoRestore().catch(error => { console.error(error.message); process.exitCode = 1; });
}
