'use strict';

// Data buatan untuk P0. Tidak berasal dari ekspor akun atau saldo nyata.
const profile = {
  firebaseUid: 'qa_uid_a',
  publicId: 'qa_public_a',
  username: 'ContohA',
  avatar: 'qa_avatar',
  frame: 'qa_frame',
  title: 'QA',
  level: 4,
  rank: 3,
  stats: { wins: 2, email: 'nested@example.invalid' },
  records: { bestScore: 8, transaction: 'qa_nested_tx' },
  visibility: { rank: true, stats: true, records: false },
  role: 'qa_player',
  email: 'profile@example.invalid',
  balance: 23,
  deviceId: 'qa_device',
  lastLogin: 'qa_login',
  transactions: ['qa_tx'],
};

const sources = [
  { sourceId: 'qa_legacy_a', uid: 'qa_uid_a' },
  { sourceId: 'qa_legacy_b', uid: 'qa_uid_b' },
];

const records = [
  { sourceId: 'qa_legacy_a', recordId: 'record_1', uid: 'qa_uid_a', coins: 17, reserved: 3, exp: 150, points: 9 },
  { sourceId: 'qa_legacy_a', recordId: 'record_2', uid: 'qa_uid_a', coins: 6, reserved: 0, exp: 20, points: 1 },
  { sourceId: 'qa_legacy_b', recordId: 'record_1', uid: 'qa_uid_b', coins: 4, reserved: 2, exp: 75, points: 8 },
];

module.exports = { profile, sources, records };
