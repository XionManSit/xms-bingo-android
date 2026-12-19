'use strict';

const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { auditArchive } = require('../../functions/backup-audit156');
const { readSyntheticArchive } = require('../v156-backup-file.cjs');

const projectId = 'demo-xms-v156';
const partSize = 192 * 1024;
const maxBytes = 4 * 1024 * 1024;
const partId = index => String(index).padStart(3, '0');

async function openDemoRestore() {
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/);
  const sdk = require('node:module').createRequire(require.resolve('../../functions/slots'));
  const { initializeApp, deleteApp } = sdk('firebase-admin/app');
  const { getFirestore } = sdk('firebase-admin/firestore');
  const app = initializeApp({ projectId }, 'restore-' + randomUUID());
  const db = getFirestore(app);
  const restores = db.collection('qaRestores156');

  function restoredDocument(id) {
    assert.match(id, /^[a-f0-9]{64}$/);
    return restores.doc(id);
  }

  async function verify(id) {
    const ref = restoredDocument(id);
    const [manifest, chunks] = await db.runTransaction(async tx =>
      Promise.all([tx.get(ref), tx.get(ref.collection('parts'))]), { readOnly: true });
    assert(manifest.exists, 'Missing staged restore');
    const record = manifest.data();
    assert(record.sha256 === id && Number.isSafeInteger(record.size) && record.size > 0 &&
      record.size <= maxBytes && record.parts === Math.ceil(record.size / partSize), 'Invalid restore manifest');
    assert.equal(chunks.size, record.parts, 'Incomplete staged restore');
    const bytes = Buffer.concat(chunks.docs.map((row, index) => {
      const chunk = row.get('bytes');
      assert(row.id === partId(index) && Buffer.isBuffer(chunk) &&
        chunk.length === Math.min(partSize, record.size - index * partSize), 'Invalid restore chunk');
      return chunk;
    }));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), id, 'Staged restore digest mismatch');
    assert.deepEqual(auditArchive(JSON.parse(bytes)), record.audit, 'Staged restore audit mismatch');
    return record;
  }

  async function restore(keyPath, archivePath) {
    const { bytes, header } = readSyntheticArchive(keyPath, archivePath);
    assert(bytes.length <= maxBytes, 'Archive exceeds the demo transaction limit of 4 MiB');
    const audit = auditArchive(JSON.parse(bytes));
    const ref = restoredDocument(header.sha256);
    const parts = Math.ceil(bytes.length / partSize);
    await db.runTransaction(async tx => {
      if ((await tx.get(ref)).exists) return;
      tx.create(ref, { sha256: header.sha256, size: bytes.length, parts, audit });
      for (let index = 0; index < parts; index++) {
        const from = index * partSize;
        tx.create(ref.collection('parts').doc(partId(index)),
          { bytes: bytes.subarray(from, from + partSize) });
      }
    });
    return verify(header.sha256);
  }

  return { db, restore, verify, close: () => deleteApp(app) };
}

module.exports = { openDemoRestore };

if (require.main === module) {
  (async () => {
    assert.equal(process.argv.length, 4, 'Use demo-restore with a key file and a synthetic archive');
    const demo = await openDemoRestore();
    try { console.log(JSON.stringify(await demo.restore(...process.argv.slice(2)))); }
    finally { await demo.close(); }
  })().catch(() => {
    console.error('Demo restore failed. Check emulator configuration and backup integrity.');
    process.exitCode = 1;
  });
}
