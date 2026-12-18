'use strict';

const { createCipheriv, createDecipheriv, createHash, randomBytes } = require('node:crypto');
const ALGORITHM = 'aes-256-gcm';
const CONTEXT = 'xms-bingo-v156-backup-v1';
const MAX_BYTES = 50 * 1024 * 1024;

function checkKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error('Expected a 32-byte backup key');
  }
}

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function sealSnapshot(bytes, key, { source, createdAt }) {
  checkKey(key);
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > MAX_BYTES ||
      !['synthetic', 'authorized-export'].includes(source) ||
      !Number.isSafeInteger(createdAt) || createdAt < 0) {
    throw new Error('Invalid backup input');
  }
  const header = { format: 1, source, createdAt, size: bytes.length, sha256: digest(bytes) };
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(CONTEXT + '\n' + JSON.stringify(header)));
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return { header, bytes: encrypted, iv, tag: cipher.getAuthTag() };
}

function openSnapshot(envelope, key, allowedSource) {
  checkKey(key);
  const { header, bytes, iv, tag } = envelope;
  if (!['synthetic', 'authorized-export'].includes(allowedSource) ||
      header?.format !== 1 || header.source !== allowedSource ||
      !Number.isSafeInteger(header.createdAt) || header.createdAt < 0 ||
      !Buffer.isBuffer(bytes) || !bytes.length || bytes.length > MAX_BYTES || bytes.length !== header.size ||
      typeof header.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(header.sha256) ||
      !Buffer.isBuffer(iv) || iv.length !== 12 || !Buffer.isBuffer(tag) || tag.length !== 16) {
    throw new Error('Invalid backup envelope');
  }
  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: 16 });
  decipher.setAAD(Buffer.from(CONTEXT + '\n' + JSON.stringify(header)));
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(bytes), decipher.final()]);
  if (digest(plaintext) !== header.sha256) throw new Error('Backup digest mismatch');
  return { bytes: plaintext, header: { ...header } };
}

module.exports = { sealSnapshot, openSnapshot };
