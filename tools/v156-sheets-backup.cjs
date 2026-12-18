'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createHash, randomBytes } = require('node:crypto');
const { run } = require('./v156-backup-file.cjs');
const { tmpdir } = require('node:os');
const path = require('node:path');

let holding = false;
const tables = new Map();
const triggers = [];
let email = 'operator@example.invalid';
function createSheet(rows) { return {
  getLastRow: () => rows.length,
  deleteRows: (start, count) => rows.splice(start - 1, count),
  getMaxRows: () => 1000,
  getRange(start, column, height, width) {
    return {
      getValue: () => rows[start - 1]?.[column - 1],
      getValues: () => Array.from({ length: height }, (_, i) => Array.from({ length: width },
        (_, j) => rows[start + i - 1]?.[column + j - 1] ?? '')),
      setValues(values) {
        assert(holding);
        values.forEach((row, i) => {
          const line = rows[start + i - 1] ?? [];
          row.forEach((value, j) => { line[column + j - 1] = value; });
          rows[start + i - 1] = line;
        });
      },
      createTextFinder(key) {
        return { matchEntireCell() { return this; }, matchCase() { return this; },
          findAll: () => rows.flatMap((row, i) => i >= start - 1 && i < start + height - 1 &&
            row[column - 1] === key ? [{ getRow: () => i + 1 }] : []) };
      },
    };
  },
}; }
const spreadsheet = {
  getName: () => 'XMS Bingo V156 Database',
  getSheetByName: name => tables.has(name) ? createSheet(tables.get(name)) : null,
  insertSheet(name) { const data = []; tables.set(name, data); return createSheet(data); },
};
const context = vm.createContext({
  SpreadsheetApp: { openById: id => { assert.equal(id, 'test_sheet_identifier'); return spreadsheet; },
    flush: () => assert(holding) },
  Session: { getEffectiveUser: () => ({ getEmail: () => email }) },
  ScriptApp: {
    getProjectTriggers: () => [...triggers],
    newTrigger: name => ({ timeBased() { return this; }, everyHours(n) { assert.equal(n, 1); return this; },
      create() { triggers.push({ getHandlerFunction: () => name }); } }),
    deleteTrigger: trigger => triggers.splice(triggers.indexOf(trigger), 1),
  },
  LockService: { getScriptLock: () => ({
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
vm.runInContext(fs.readFileSync('ops/v156-sheets/Backup.gs', 'utf8')
  .replace("V156_SHEET_ID = ''", "V156_SHEET_ID = 'test_sheet_identifier'")
  .replace("V156_OPERATOR_EMAIL = ''", "V156_OPERATOR_EMAIL = 'operator@example.invalid'")
  .replace('V156_AUTO_RETENTION = false', 'V156_AUTO_RETENTION = true'), context);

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
  assert.equal(tables.size, 0);
  const wrongSource = Buffer.from(archive);
  wrongSource.write('real-data', wrongSource.indexOf('synthetic'), 'ascii');
  const wrongId = 'sha256:' + createHash('sha256').update(wrongSource).digest('hex');
  assert.throws(() => context.saveSyntheticBackup(wrongSource.toString('base64'), wrongId), /synthetic archive/);
  const saved = context.saveSyntheticBackup(base64, id);
  assert.equal(saved.parts, 2);
  assert.equal(saved.size, archive.length);
  assert.equal(context.saveSyntheticBackup(base64, id).capturedAt, saved.capturedAt);
  const rows = tables.get('V156 Encrypted Backups');
  assert.equal(rows.length, 3);
  const summary = context.previewSyntheticBackup(id);
  assert.equal(summary.id, id);
  assert(!Object.hasOwn(summary, 'archive'));
  fs.writeFileSync(imported, Buffer.from(context.exportSyntheticBackup(id), 'base64'));
  run('restore', key, imported, restored);
  assert(fs.readFileSync(restored).equals(fs.readFileSync(input)));
  assert.throws(() => context.saveSyntheticBackup(Buffer.from('plain').toString('base64'), id));
  assert.throws(() => context.saveSyntheticBackup(base64, 'sha256:' + '0'.repeat(64)), /digest/);

  const original = rows.map(row => [...row]);
  rows[1][3] = rows[1][3].slice(0, -1) + (rows[1][3].endsWith('A') ? 'B' : 'A');
  assert.throws(() => context.previewSyntheticBackup(id), /digest/);
  rows[2][0] = 'sha256:' + '1'.repeat(64);
  assert.throws(() => context.exportSyntheticBackup(id), /chunk/);
  rows.splice(0, rows.length, ...original);
  assert.equal(context.v156TestKoneksi().status, 'OK');
  context.v156Setup();
  assert.equal(context.v156InstallHourly().status, 'INSTALLED');
  assert.equal(context.v156InstallHourly().status, 'EXISTS');
  assert.equal(triggers.length, 1);
  email = 'other@example.invalid';
  assert.throws(() => context.v156BackupHourly(), /Operator/);
  email = 'operator@example.invalid';
  const queue = tables.get('V156 Queue');
  const make = i => {
    const file = path.join(directory, 'queued-' + i);
    fs.writeFileSync(input, Buffer.from(JSON.stringify({ data: 'synthetic', round: i })));
    run('seal', key, input, file);
    const bytes = fs.readFileSync(file);
    return ['sha256:' + createHash('sha256').update(bytes).digest('hex'), bytes.toString('base64'), 'READY'];
  };
  rows[1][4] = rows[2][4] = Date.now() - 31 * 86400000;
  queue.push(make(1), make(2), make(3));
  assert.equal(context.v156BackupHourly().saved, 3);
  assert.equal(rows.length, 4);
  assert(queue.slice(1).every(row => row[2] === 'DONE' && row[1] === ''));
  assert.equal(context.v156BackupHourly().saved, 0);
  assert.equal(context.previewSyntheticBackup(id), null);
  const restore = tables.get('V156 Restore');
  restore.push([queue[1][0]]);
  assert.equal(context.v156SmartRestore().status, 'PREVIEW_ONLY');
  assert(restore[1][5].startsWith('WE1TQjE1Ngo'));
  restore[1][0] = id;
  assert.throws(() => context.v156SmartRestore(), /tidak ditemukan/);
  assert.equal(restore[1][5], '');
  assert.equal(context.v156PreviewRetention().eligible.length, 0);
  assert.equal(context.v156RemoveHourly().removed, 1);
  assert.equal(triggers.length, 0);
  assert.throws(() => context.v156ProvisionSynthetic(), /Matikan penghapusan/);
  const provision = vm.createContext(Object.fromEntries(
    ['SpreadsheetApp', 'Session', 'ScriptApp', 'LockService', 'Utilities'].map(name => [name, context[name]])));
  vm.runInContext(fs.readFileSync('ops/v156-sheets/Backup.gs', 'utf8')
    .replace("V156_SHEET_ID = ''", "V156_SHEET_ID = 'test_sheet_identifier'")
    .replace("V156_OPERATOR_EMAIL = ''", "V156_OPERATOR_EMAIL = 'operator@example.invalid'"), provision);
  assert.equal(provision.v156ProvisionSynthetic().trigger, 'INSTALLED');
  const rowCount = rows.length;
  assert.equal(provision.v156ProvisionSynthetic().trigger, 'EXISTS');
  assert.equal(rows.length, rowCount);
  assert.equal(triggers.length, 1);
  console.log('PASS single-run synthetic verification before trigger creation, without retention deletion');
  console.log('PASS owner-only, one hourly trigger, processed queue, 30-day retention preserves 3, restore preview and stale export clearing');
  assert.equal(holding, false);
  console.log('PASS Sheets contract mock: multi-cell archive, replay, encrypted round-trip, 5 invalid archives and lock release');
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
