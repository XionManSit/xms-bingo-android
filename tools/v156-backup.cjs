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

const fs = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { run } = require('./v156-backup-file.cjs');
const directory = fs.mkdtempSync(path.join(tmpdir(), 'xms-v156-synthetic-'));
try {
  const incoming = path.join(directory, 'snapshot');
  const keyFile = path.join(directory, 'key');
  const sealed = path.join(directory, 'sealed');
  const restored = path.join(directory, 'restored');
  fs.writeFileSync(incoming, snapshot, { mode: 0o600 });
  fs.writeFileSync(keyFile, key, { mode: 0o600 });
  const preview = run('seal', keyFile, incoming, sealed);
  assert.equal(run('preview', keyFile, sealed).sha256, preview.sha256);
  assert(!fs.existsSync(restored));
  assert.equal(run('restore', keyFile, sealed, restored).sha256, preview.sha256);
  assert(fs.readFileSync(restored).equals(snapshot));
  assert.equal(fs.statSync(restored).mode & 0o777, 0o600);
  assert.throws(() => run('restore', keyFile, sealed, restored), /EEXIST/);

  const corrupt = fs.readFileSync(sealed);
  corrupt.writeUInt32BE(513, 8);
  fs.writeFileSync(sealed, corrupt);
  assert.throws(() => run('preview', keyFile, sealed), /Invalid header/);
  const rejected = path.join(directory, 'rejected');
  assert.throws(() => run('restore', keyFile, sealed, rejected));
  assert(!fs.existsSync(rejected));
  console.log('PASS backup file round-trip, preview without write, file permissions, overwrite protection and invalid header');
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
