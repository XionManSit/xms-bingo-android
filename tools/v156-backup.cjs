'use strict';
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { sealSnapshot, openSnapshot } = require('./v156/backup-envelope.cjs');

const snapshot = Buffer.from(JSON.stringify({
  profile: { id: 'synthetic', expUnits: 0 },
  ledger: [{ id: 'demo', delta: 80 }],
}));
const key = randomBytes(32);
const context = { source: 'synthetic', createdAt: Date.now() };
const archive = sealSnapshot(snapshot, key, context);
const second = sealSnapshot(snapshot, key, context);
assert(!archive.iv.equals(second.iv));
assert(!archive.bytes.equals(second.bytes));
assert(openSnapshot(archive, key, 'synthetic').bytes.equals(snapshot));
assert.throws(() => openSnapshot(archive, randomBytes(32), 'synthetic'));
assert.throws(() => openSnapshot(archive, key, 'authorized-export'));
assert.throws(() => openSnapshot({ ...archive, header: { ...archive.header, createdAt: context.createdAt + 1 } }, key, 'synthetic'));
assert.throws(() => openSnapshot({ ...archive, tag: Buffer.alloc(16) }, key, 'synthetic'));
const tampered = Buffer.from(archive.bytes);
tampered[0] ^= 1;
assert.throws(() => openSnapshot({ ...archive, bytes: tampered }, key, 'synthetic'));
assert.throws(() => openSnapshot({ ...archive, bytes: archive.bytes.subarray(1) }, key, 'synthetic'));
assert.throws(() => sealSnapshot(Buffer.alloc(0), key, context));
assert.throws(() => sealSnapshot(snapshot, Buffer.alloc(8), context));
console.log('PASS synthetic backup, distinct IV, authenticated manifest, restore round-trip and eight invalid inputs');
