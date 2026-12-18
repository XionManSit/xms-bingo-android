// Bound Apps Script module. Call from an authorized operator script, not a web app.
// No Firebase credentials, decryption keys, spreadsheet IDs or account data.
const BACKUP_SHEET = 'V156 Encrypted Backups';
const BACKUP_HEADER = ['archive', 'part', 'parts', 'payload', 'capturedAt', 'source'];
const BACKUP_PREFIX = 'b64:';
const BACKUP_BLOCK = 32000;
const BACKUP_MAX = 8 * 1024 * 1024;

function backupSheet_(create) {
  const spreadsheet = SpreadsheetApp.getActive();
  if (!spreadsheet) throw new Error('A bound spreadsheet is required');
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
  const lock = LockService.getDocumentLock();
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
  return backupLock_(sheet => {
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
  }, true);
}

function previewSyntheticBackup(id) {
  return backupLock_(sheet => storedArchive_(sheet, id)?.summary ?? null);
}

function exportSyntheticBackup(id) {
  return backupLock_(sheet => storedArchive_(sheet, id)?.archive ?? null);
}
