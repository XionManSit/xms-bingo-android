// Bound Apps Script module. Call from an authorized operator script, not a web app.
// No Firebase credentials, decryption keys, spreadsheet IDs or account data.
// Fill these two values in the private Apps Script project before running setup.
const V156_SHEET_ID = '';
const V156_OPERATOR_EMAIL = '';
const V156_AUTO_RETENTION = false;
const BACKUP_SHEET = 'V156 Encrypted Backups';
const BACKUP_HEADER = ['archive', 'part', 'parts', 'payload', 'capturedAt', 'source'];
const BACKUP_PREFIX = 'b64:';
const BACKUP_BLOCK = 32000;
const BACKUP_MAX = 8 * 1024 * 1024;

function backupSheet_(create) {
  const spreadsheet = v156Spreadsheet_();
  let sheet = spreadsheet.getSheetByName(BACKUP_SHEET);
  if (!sheet && !create) return null;
  if (!sheet) {
    sheet = spreadsheet.insertSheet(BACKUP_SHEET);
    sheet.getRange(1, 1, 1, BACKUP_HEADER.length).setValues([BACKUP_HEADER]);
  }
  const header = sheet.getRange(1, 1, 1, BACKUP_HEADER.length).getValues()[0];
  if (header.some((item, i) => item !== BACKUP_HEADER[i])) throw new Error('Unexpected backup sheet header');
  return sheet;
}

function backupLock_(operation, create = false) {
  v156AssertOperator_();
  const lock = LockService.getScriptLock();
  if (!lock || !lock.tryLock(5000)) throw new Error('The backup sheet is busy');
  try {
    const result = operation(backupSheet_(create));
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function checkArchiveId_(id) {
  if (typeof id !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(id)) throw new Error('Invalid archive ID');
}

function readOpaqueArchive_(base64) {
  if (typeof base64 !== 'string' || base64.length > Math.ceil(BACKUP_MAX / 3) * 4 ||
      !base64.startsWith('WE1TQjE1Ngo') || /[^A-Za-z0-9+/=]/.test(base64)) {
    throw new Error('Expected a V156 archive');
  }
  const bytes = Utilities.base64Decode(base64);
  if (bytes.length < 41 || bytes.length > BACKUP_MAX || Utilities.base64Encode(bytes) !== base64) {
    throw new Error('Invalid archive size or encoding');
  }
  // The magic marker is checked above. Validate the public envelope length.
  const headerLength = bytes.slice(8, 12).reduce((n, byte) => n * 256 + (byte & 255), 0);
  if (!headerLength || headerLength > 512 || bytes.length <= 12 + headerLength + 28) {
    throw new Error('Invalid archive envelope');
  }
  const header = JSON.parse(Utilities.newBlob(bytes.slice(12, 12 + headerLength)).getDataAsString('UTF-8'));
  if (header?.format !== 1 || header.source !== 'synthetic' ||
      !Number.isSafeInteger(header.createdAt) || header.createdAt < 0 ||
      header.size !== bytes.length - 12 - headerLength - 28 ||
      typeof header.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(header.sha256)) {
    throw new Error('Expected a synthetic archive envelope');
  }
  const hex = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)
    .map(byte => (byte & 255).toString(16).padStart(2, '0')).join('');
  return { id: 'sha256:' + hex, size: bytes.length };
}

function storedArchive_(sheet, id) {
  checkArchiveId_(id);
  if (!sheet) return null;
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const hits = sheet.getRange(2, 1, last - 1, 1).createTextFinder(id)
    .matchEntireCell(true).matchCase(true).findAll();
  if (!hits.length) return null;
  const start = hits[0].getRow();
  if (hits.length > Math.ceil(Math.ceil(BACKUP_MAX / 3) * 4 / BACKUP_BLOCK) ||
      hits.some((cell, i) => cell.getRow() !== start + i)) {
    throw new Error('Archive chunks are not contiguous');
  }
  const rows = sheet.getRange(start, 1, hits.length, BACKUP_HEADER.length).getValues();
  const capturedAt = rows[0][4];
  if (typeof capturedAt !== 'number' || !Number.isSafeInteger(capturedAt) || capturedAt < 0) {
    throw new Error('Invalid archive timestamp');
  }
  const chunks = rows.map(([key, index, total, payload, when, source], n) => {
    if (key !== id || index !== n || total !== rows.length || when !== capturedAt ||
        source !== 'synthetic' || typeof payload !== 'string' || !payload.startsWith(BACKUP_PREFIX) ||
        payload.length > BACKUP_PREFIX.length + BACKUP_BLOCK ||
        (n < rows.length - 1 && payload.length !== BACKUP_PREFIX.length + BACKUP_BLOCK)) {
      throw new Error('Invalid archive chunk');
    }
    return payload.slice(BACKUP_PREFIX.length);
  });
  const archive = chunks.join('');
  const checked = readOpaqueArchive_(archive);
  if (checked.id !== id) throw new Error('Archive digest mismatch');
  return { archive, summary: { ...checked, capturedAt, parts: rows.length, source: 'synthetic' } };
}

function saveSyntheticBackup(base64, expectedId) {
  checkArchiveId_(expectedId);
  const checked = readOpaqueArchive_(base64);
  if (checked.id !== expectedId) throw new Error('Archive digest mismatch');
  return backupLock_(sheet => writeArchive_(sheet, base64, checked), true);
}

function writeArchive_(sheet, base64, checked) {
    const existing = storedArchive_(sheet, checked.id);
    if (existing) return existing.summary;
    const parts = Math.ceil(base64.length / BACKUP_BLOCK);
    const capturedAt = Date.now();
    const rows = Array.from({ length: parts }, (_, i) => [
      checked.id, i, parts,
      BACKUP_PREFIX + base64.slice(i * BACKUP_BLOCK, (i + 1) * BACKUP_BLOCK), capturedAt, 'synthetic',
    ]);
    const start = sheet.getLastRow() + 1;
    const extra = start + rows.length - 1 - sheet.getMaxRows();
    if (extra > 0) sheet.insertRowsAfter(sheet.getMaxRows(), extra);
    sheet.getRange(start, 1, rows.length, BACKUP_HEADER.length).setValues(rows);
    return { ...checked, capturedAt, parts, source: 'synthetic' };
}

function previewSyntheticBackup(id) {
  return backupLock_(sheet => storedArchive_(sheet, id)?.summary ?? null);
}

function exportSyntheticBackup(id) {
  return backupLock_(sheet => storedArchive_(sheet, id)?.archive ?? null);
}

const V156_QUEUE = ['archive', 'encryptedBase64', 'status', 'attempts', 'updatedAt', 'note'];
const V156_RESTORE = ['archive', 'bytes', 'parts', 'storedAt', 'digest', 'encryptedBase64'];
const V156_CELL_LIMIT = 44000;
const V156_KEEP = 3;
const V156_RETENTION_DAYS = 30;

function v156AssertOperator_() {
  const operator = V156_OPERATOR_EMAIL.trim().toLowerCase();
  const effective = Session.getEffectiveUser().getEmail().trim().toLowerCase();
  if (!operator || !effective || effective !== operator) throw new Error('Operator tidak diizinkan');
}

function v156Spreadsheet_() {
  v156AssertOperator_();
  if (!/^[a-zA-Z0-9_-]{12,}$/.test(V156_SHEET_ID)) throw new Error('Isi ID spreadsheet V156');
  return SpreadsheetApp.openById(V156_SHEET_ID);
}

function v156Table_(name, columns) {
  const book = v156Spreadsheet_();
  let sheet = book.getSheetByName(name);
  if (!sheet) sheet = book.insertSheet(name);
  const head = sheet.getRange(1, 1, 1, columns.length);
  if (!sheet.getLastRow()) head.setValues([columns]);
  if (head.getValues()[0].some((label, i) => label !== columns[i])) throw new Error('Header tabel tidak sesuai');
  return sheet;
}

function v156Setup() {
  return backupLock_(() => {
    v156Table_('V156 Queue', V156_QUEUE);
    v156Table_('V156 Restore', V156_RESTORE);
    return { status: 'READY', retentionDays: V156_RETENTION_DAYS, keepNewest: V156_KEEP };
  }, true);
}

function v156TestKoneksi() {
  const book = v156Spreadsheet_();
  const status = { status: 'OK', spreadsheet: book.getName(), syntheticOnly: true };
  console.log(JSON.stringify(status));
  return status;
}

function v156BackupHourly() {
  const summary = backupLock_(archive => {
    const queue = v156Table_('V156 Queue', V156_QUEUE);
    const size = Math.min(queue.getLastRow() - 1, 250);
    const rows = size > 0 ? queue.getRange(2, 1, size, 6).getValues() : [];
    const result = { saved: 0, failed: 0, pruned: 0 };
    for (let i = 0; i < rows.length && result.saved + result.failed < 3; i++) {
      const [id, cell, status, attempts] = rows[i];
      if (status !== 'READY') continue;
      const count = Number.isSafeInteger(attempts) && attempts >= 0 && attempts < 3 ? attempts : 0;
      try {
        checkArchiveId_(id);
        if (typeof cell !== 'string' || cell.length > V156_CELL_LIMIT) throw new Error('Ukuran antrian');
        const checked = readOpaqueArchive_(cell);
        if (checked.id !== id) throw new Error('Digest tidak cocok');
        writeArchive_(archive, cell, checked);
        queue.getRange(i + 2, 2, 1, 5).setValues([['', 'DONE', count + 1, Date.now(), 'Tersimpan']]);
        result.saved++;
      } catch {
        queue.getRange(i + 2, 3, 1, 4).setValues([[
          count >= 2 ? 'CHECK' : 'READY', count + 1, Date.now(), 'Periksa arsip atau jalankan ulang',
        ]]);
        result.failed++;
      }
    }
    if (V156_AUTO_RETENTION) result.pruned = v156Prune_(archive, Date.now(), true).length;
    return result;
  }, true);
  console.log(JSON.stringify(summary));
  return summary;
}

// This ciphertext contains a repository test fixture with zero player accounts.
// The fixture key is not installed or used by Apps Script.
const V156_PROVISION_FIXTURE = 'WE1TQjE1NgoAAACReyJmb3JtYXQiOjEsInNvdXJjZSI6InN5bnRoZXRpYyIsImNyZWF0ZWRBdCI6MTc5NzU5NDA2MzQ1OSwic2l6ZSI6NzYsInNoYTI1NiI6ImYzYTMyZDQ4ODExMmFlOTMxNjMwYzVlZDg5MzM3YzE0MTM3OTgzNGYxZTM2NDUxMzE1ODRlYTA2ODE2ZDYwZjgifTxpSDoz7dDbP+WwX2kU2xILKA505xOI8WKCKoHDPEm+mpePZ4QMR3euB+ajWHvneKvDT4EuMIOnH0dO/JGML6OXiDMnjAM3rKxSu9tJRlkHOq4uCuHd/TXzKuC3ZzH4waOKJIm4pn9L';

function v156ProvisionSynthetic() {
  v156TestKoneksi();
  if (v156Spreadsheet_().getName() !== 'XMS Bingo V156 Database') throw new Error('Spreadsheet tidak sesuai');
  if (V156_AUTO_RETENTION) throw new Error('Matikan penghapusan otomatis sebelum pengujian');
  v156Setup();
  const checked = readOpaqueArchive_(V156_PROVISION_FIXTURE);
  const first = saveSyntheticBackup(V156_PROVISION_FIXTURE, checked.id);
  const second = saveSyntheticBackup(V156_PROVISION_FIXTURE, checked.id);
  const preview = previewSyntheticBackup(checked.id);
  if (!preview || first.capturedAt !== second.capturedAt ||
      exportSyntheticBackup(checked.id) !== V156_PROVISION_FIXTURE) {
    throw new Error('Backup, deduplikasi atau pratinjau restore gagal');
  }
  const retention = v156PreviewRetention();
  if (retention.automatic) throw new Error('Penghapusan otomatis tidak boleh aktif');
  // Only reached after checks run in this Google project. This test does not
  // overwrite a pending restore request or consume queued work.
  const trigger = v156InstallHourly();
  const result = { status: 'PASS', syntheticArchive: checked.id, code: 'V156',
    trigger: trigger.status, retentionDryRun: true };
  console.log(JSON.stringify(result));
  return result;
}

function v156InstallHourly() {
  v156Setup();
  return backupLock_(() => {
    const found = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'v156BackupHourly');
    if (found.length > 1) throw new Error('Hapus pemicu duplikat lewat panel Pemicu');
    if (!found.length) ScriptApp.newTrigger('v156BackupHourly').timeBased().everyHours(1).create();
    const result = { status: found.length ? 'EXISTS' : 'INSTALLED', hours: 1 };
    console.log(JSON.stringify(result));
    return result;
  });
}

function v156RemoveHourly() {
  return backupLock_(() => {
    const found = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'v156BackupHourly');
    found.forEach(trigger => ScriptApp.deleteTrigger(trigger));
    return { removed: found.length };
  });
}

function v156SmartRestore() {
  return backupLock_(archive => {
    const restore = v156Table_('V156 Restore', V156_RESTORE);
    const row = restore.getRange(2, 1, 1, 6);
    const id = row.getValues()[0][0];
    // Clear the previous export even if the new request fails verification.
    row.setValues([[id, '', '', '', '', '']]);
    const found = storedArchive_(archive, id);
    if (!found) throw new Error('Arsip tidak ditemukan');
    const { size, parts, capturedAt } = found.summary;
    row.setValues([[id, size, parts, capturedAt, 'SHA-256 cocok',
      found.archive.length <= V156_CELL_LIMIT ? found.archive : 'Gunakan exportSyntheticBackup(id) dari skrip privat',
    ]]);
    const result = { ...found.summary, status: 'PREVIEW_ONLY' };
    console.log(JSON.stringify(result));
    return result;
  });
}

function v156Prune_(sheet, now, remove) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
  const starts = rows.flatMap(([id, part, parts], index) =>
    part === 0 ? [{ id, row: index + 2, parts }] : []);
  const timeAt = start => sheet.getRange(start.row, 5).getValue();
  // capture order is append-only. Sorting or editing the archive is unsupported.
  if (starts.length <= V156_KEEP) return [];
  const protectedRows = starts.slice(-V156_KEEP);
  for (const latest of protectedRows) {
    if (storedArchive_(sheet, latest.id)?.summary.parts !== latest.parts) throw new Error('Arsip terbaru belum valid');
  }
  const cutoff = now - V156_RETENTION_DAYS * 86400000;
  const candidate = starts.slice(0, -V156_KEEP).find(item => Number.isSafeInteger(timeAt(item)) && timeAt(item) < cutoff);
  if (!candidate) return [];
  const found = storedArchive_(sheet, candidate.id);
  if (!found || found.summary.parts !== candidate.parts) throw new Error('Arsip retensi tidak valid');
  if (remove) sheet.deleteRows(candidate.row, candidate.parts);
  return [candidate.id];
}

function v156PreviewRetention() {
  return backupLock_(archive => {
    const result = { eligible: v156Prune_(archive, Date.now(), false), automatic: V156_AUTO_RETENTION };
    console.log(JSON.stringify(result));
    return result;
  });
}
