'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { profile, sources, records } = require('./fixtures.cjs');

// Model kontrak sintetis. Seluruh state ada di memori proses uji.
const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value);
const units = value => Number.isSafeInteger(value) && value >= 0;
const object = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

function viewProfile(actor, row, mode) {
  if (!actor?.active || !identifier(actor.uid)) throw Error('session required');
  if (mode === 'private') {
    if (actor.uid !== row.firebaseUid) throw Error('owner only');
    return { email: row.email, balance: row.balance };
  }
  if (mode !== 'public' || actor.blocked) throw Error('profile unavailable');
  const { publicId, username, avatar, frame, title, level, visibility } = row;
  const dto = { publicId, username, avatar, frame, title, level };
  if (visibility.rank) dto.rank = row.rank;
  if (visibility.stats) dto.stats = { wins: row.stats.wins };
  if (visibility.records) dto.records = { bestScore: row.records.bestScore };
  return dto;
}

function validateProfilePatch(patch) {
  if (!object(patch) || Object.keys(patch).length === 0) throw Error('invalid patch');
  for (const [field, value] of Object.entries(patch)) {
    if (!['username', 'avatar'].includes(field) || !identifier(value)) throw Error('invalid patch');
  }
}

function importRows(mappings, incoming, existing = new Map()) {
  const uids = new Map();
  for (const { sourceId, uid } of mappings) {
    if (!identifier(sourceId) || !identifier(uid) || uids.has(sourceId)) throw Error('ambiguous UID mapping');
    uids.set(sourceId, uid);
  }
  const planned = new Map(existing);
  const seen = new Set();
  let added = 0;
  for (const row of incoming) {
    const { sourceId, recordId, uid, coins, reserved, exp, points } = row;
    if (!identifier(recordId) || !identifier(uid) || uids.get(sourceId) !== uid ||
        ![coins, reserved, exp, points].every(units)) throw Error('invalid migration row');
    const key = sourceId + '/' + recordId;
    if (seen.has(key)) throw Error('duplicate source record');
    seen.add(key);
    const normalized = { uid, coins, reserved, exp, points };
    if (planned.has(key)) {
      if (JSON.stringify(planned.get(key)) !== JSON.stringify(normalized)) throw Error('conflicting replay');
      continue;
    }
    planned.set(key, normalized);
    added++;
  }
  return { planned, added };
}

function totals(rows) {
  const result = new Map();
  for (const { uid, coins, reserved, exp, points } of rows.values()) {
    const sum = result.get(uid) || [0n, 0n, 0n, 0n];
    result.set(uid, sum);
    [coins, reserved, exp, points].forEach((amount, i) => { sum[i] += BigInt(amount); });
  }
  return Object.fromEntries([...result].map(([uid, counts]) => [uid, counts.map(String)]));
}

const player = { uid: 'qa_uid_b', active: true };
const owner = { uid: 'qa_uid_a', active: true };

test('public DTO uses a nested allowlist and does not disclose private fields', () => {
  assert.deepEqual(viewProfile(player, profile, 'public'), {
    publicId: 'qa_public_a', username: 'ContohA', avatar: 'qa_avatar', frame: 'qa_frame',
    title: 'QA', level: 4, rank: 3, stats: { wins: 2 },
  });
});

test('public DTO applies visibility per section', () => {
  const row = { ...profile, visibility: { rank: false, stats: false, records: true } };
  assert.deepEqual(viewProfile(player, row, 'public'), {
    publicId: 'qa_public_a', username: 'ContohA', avatar: 'qa_avatar', frame: 'qa_frame',
    title: 'QA', level: 4, records: { bestScore: 8 },
  });
});

test('private access requires owner and active session, public access honors block', () => {
  assert.deepEqual(viewProfile(owner, profile, 'private'), { email: profile.email, balance: 23 });
  assert.throws(() => viewProfile({ ...player, role: 'qa_staff' }, profile, 'private'), /owner only/);
  assert.throws(() => viewProfile({ ...owner, active: false }, profile, 'private'), /session required/);
  assert.throws(() => viewProfile(null, profile, 'public'), /session required/);
  assert.throws(() => viewProfile({ ...player, blocked: true }, profile, 'public'), /profile unavailable/);
});

test('profile patch rejects privileged fields and invalid input shapes', () => {
  assert.doesNotThrow(() => validateProfilePatch({ username: 'ContohBaru' }));
  for (const patch of [null, [], {}, 'Contoh', { avatar: { src: 'qa_avatar' } }, { username: '' },
    ...['uid', 'firebaseUid', 'role', 'balance', 'exp', 'email', 'deviceId', 'lastLogin', 'transactions']
      .map(field => ({ username: 'ContohBaru', [field]: 'qa_value' }))]) {
    assert.throws(() => validateProfilePatch(patch), /invalid patch/);
  }
});

test('migration preserves UID, record count and separate quantities; replay adds zero rows', () => {
  const first = importRows(sources, records);
  assert.equal(first.added, 3);
  const expected = { qa_uid_a: ['23', '3', '170', '10'], qa_uid_b: ['4', '2', '75', '8'] };
  assert.deepEqual(totals(first.planned), expected);
  const replay = importRows(sources, [...records].reverse(), first.planned);
  assert.equal(replay.added, 0);
  assert.equal(replay.planned.size, 3);
  assert.deepEqual(totals(replay.planned), expected);
});

test('migration rejects duplicate, orphan, mismapped UID and unsafe quantities', () => {
  for (const row of [{ ...records[0], uid: 'qa_uid_b' }, { ...records[0], sourceId: 'qa_unknown' },
    { ...records[0], coins: -1 }, { ...records[0], reserved: 1.5 },
    { ...records[0], exp: Number.MAX_SAFE_INTEGER + 1 }]) {
    assert.throws(() => importRows(sources, [row]), /invalid migration row/);
  }
  assert.throws(() => importRows(sources, [records[0], records[0]]), /duplicate source record/);
  assert.throws(() => importRows([...sources, { ...sources[0], uid: 'qa_uid_b' }], records), /ambiguous UID/);
});

test('a conflicting replay leaves previous state untouched, including after a valid row in the batch', () => {
  const prior = importRows(sources, records).planned;
  const snapshot = structuredClone(prior);
  assert.throws(() => importRows(sources, [
    { ...records[0], recordId: 'new_record' },
    { ...records[0], coins: records[0].coins + 1 },
  ], prior), /conflicting replay/);
  assert.deepEqual(prior, snapshot);
});
