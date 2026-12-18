'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createHash, randomBytes } = require('node:crypto');
const { run } = require('./v156-backup-file.cjs');
const { tmpdir } = require('node:os');
const path = require('node:path');

const rows = [];
let holding = false;
const sheet = {
  getLastRow: () => rows.length,
  getMaxRows: () => 1000,
  getRange(start, column, height, width) {
    return {
      getValues: () => Array.from({ length: height }, (_, i) => Array.from({ length: width },
        (_, j) => rows[start + i - 1]?.[column + j - 1] ?? '')),
      setValues(values) {
        assert(holding);
        values.forEach((row, i) => { rows[start + i - 1] = [...row]; });
      },
      createTextFinder(key) {
        return { matchEntireCell() { return this; }, matchCase() { return this; },
          findAll: () => rows.flatMap((row, i) => i >= start - 1 && i < start + height - 1 &&
            row[column - 1] === key ? [{ getRow: () => i + 1 }] : []) };
      },
    };
  },
};
const spreadsheet = { getSheetByName: () => rows.length ? sheet : null, insertSheet: () => sheet };
const context = vm.createContext({
  SpreadsheetApp: { getActive: () => spreadsheet, flush: () => assert(holding) },
  LockService: { getDocumentLock: () => ({
    tryLock() { if (holding) return false; holding = true; return true; },
    releaseLock() { assert(holding); holding = false; },
  }) },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256' },
    computeDigest: (type, bytes) => [...createHash(type).update(Buffer.from(bytes)).digest()],
    newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
    base64Decode: text => [...Buffer.from(text, 'base64')],
    base64Encode: bytes => Buffer.from(bytes).toString('base64'),
  },
});
vm.runInContext(fs.readFileSync('ops/v156-sheets/Backup.gs', 'utf8'), context);

const directory = fs.mkdtempSync(path.join(tmpdir(), 'xms-sheet-fixture-'));
try {
  const input = path.join(directory, 'fixture');
  const key = path.join(directory, 'key');
  const out = path.join(directory, 'encrypted');
  const imported = path.join(directory, 'imported');
  const restored = path.join(directory, 'restored');
  fs.writeFileSync(input, Buffer.alloc(38000, 7));
  fs.writeFileSync(key, randomBytes(32), { mode: 0o600 });
  run('seal', key, input, out);
  const archive = fs.readFileSync(out);
  const id = 'sha256:' + createHash('sha256').update(archive).digest('hex');
  const base64 = archive.toString('base64');

  assert.equal(context.previewSyntheticBackup(id), null);
  assert.equal(rows.length, 0);
  const wrongSource = Buffer.from(archive);
  wrongSource.write('real-data', wrongSource.indexOf('synthetic'), 'ascii');
  const wrongId = 'sha256:' + createHash('sha256').update(wrongSource).digest('hex');
  assert.throws(() => context.saveSyntheticBackup(wrongSource.toString('base64'), wrongId), /synthetic archive/);
  const saved = context.saveSyntheticBackup(base64, id);
  assert.equal(saved.parts, 2);
  assert.equal(saved.size, archive.length);
  assert.equal(context.saveSyntheticBackup(base64, id).capturedAt, saved.capturedAt);
  assert.equal(rows.length, 3);
  const summary = context.previewSyntheticBackup(id);
  assert.equal(summary.id, id);
  assert(!Object.hasOwn(summary, 'archive'));
  fs.writeFileSync(imported, Buffer.from(context.exportSyntheticBackup(id), 'base64'));
  run('restore', key, imported, restored);
  assert(fs.readFileSync(restored).equals(fs.readFileSync(input)));
  assert.throws(() => context.saveSyntheticBackup(Buffer.from('plain').toString('base64'), id));
  assert.throws(() => context.saveSyntheticBackup(base64, 'sha256:' + '0'.repeat(64)), /digest/);

  rows[1][3] = rows[1][3].slice(0, -1) + (rows[1][3].endsWith('A') ? 'B' : 'A');
  assert.throws(() => context.previewSyntheticBackup(id), /digest/);
  rows[2][0] = 'sha256:' + '1'.repeat(64);
  assert.throws(() => context.exportSyntheticBackup(id), /chunk/);
  assert.equal(holding, false);
  console.log('PASS Sheets contract mock: multi-cell archive, replay, encrypted round-trip, 5 invalid archives and lock release');
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
