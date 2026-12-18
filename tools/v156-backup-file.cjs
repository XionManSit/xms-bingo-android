'use strict';

const fs = require('node:fs');
const { sealSnapshot, openSnapshot } = require('./v156/backup-envelope.cjs');
const magic = Buffer.from('XMSB156\n');
const limit = 50 * 1024 * 1024;
const source = 'synthetic';

function readBounded(path, max) {
  const fd = fs.openSync(path, 'r');
  try {
    const { size } = fs.fstatSync(fd);
    if (size <= 0 || size > max) throw new Error('Unexpected file size');
    const data = Buffer.alloc(size);
    let read = 0;
    while (read < size) {
      const n = fs.readSync(fd, data, read, size - read, read);
      if (!n) throw new Error('Truncated file');
      read += n;
    }
    if (fs.fstatSync(fd).size !== size) throw new Error('Input size changed');
    return data;
  } finally {
    fs.closeSync(fd);
  }
}

function encode({ header, bytes, iv, tag }) {
  const metadata = Buffer.from(JSON.stringify(header));
  const size = Buffer.alloc(4);
  size.writeUInt32BE(metadata.length);
  return Buffer.concat([magic, size, metadata, iv, tag, bytes]);
}

function decode(data) {
  if (data.length < 41 || !data.subarray(0, magic.length).equals(magic)) {
    throw new Error('Invalid archive format');
  }
  const size = data.readUInt32BE(magic.length);
  const start = magic.length + 4;
  const end = start + size;
  if (!size || size > 512 || data.length <= end + 28) throw new Error('Invalid header size');
  return {
    header: JSON.parse(data.subarray(start, end).toString('utf8')),
    iv: data.subarray(end, end + 12),
    tag: data.subarray(end + 12, end + 28),
    bytes: data.subarray(end + 28),
  };
}

function run(command, keyPath, input, output) {
  const key = readBounded(keyPath, 32);
  try {
    if (command === 'seal' && output) {
      const raw = readBounded(input, limit);
      const archive = sealSnapshot(raw, key, { source, createdAt: Date.now() });
      fs.writeFileSync(output, encode(archive), { flag: 'wx', mode: 0o600 });
      return { size: raw.length, sha256: archive.header.sha256 };
    }
    const audited = command === 'preview-archive' || command === 'restore-archive';
    const preview = command === 'preview' || command === 'preview-archive';
    const restore = command === 'restore' || command === 'restore-archive';
    if ((preview && !output) || (restore && output)) {
      const data = readBounded(input, limit + 552);
      const snapshot = openSnapshot(decode(data), key, source);
      const audit = audited ? require('../functions/backup-audit156').auditArchive(JSON.parse(snapshot.bytes)) : null;
      if (restore) {
        fs.writeFileSync(output, snapshot.bytes, { flag: 'wx', mode: 0o600 });
      }
      return audited ? { ...snapshot.header, audit } : snapshot.header;
    }
    throw new Error('Use seal, preview, restore, preview-archive or restore-archive on synthetic files');
  } finally {
    key.fill(0);
  }
}

module.exports = { run };
if (require.main === module) {
  try {
    console.log(JSON.stringify(run(...process.argv.slice(2))));
  } catch {
    console.error('Backup operation failed. Check the command, archive, key and destination.');
    process.exitCode = 1;
  }
}
