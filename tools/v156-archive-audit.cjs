'use strict';

const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { auditArchive } = require('../functions/backup-audit156');
const { entryDigest } = require('../functions/slots');
const { sealSnapshot, openSnapshot } = require('./v156/backup-envelope.cjs');

const digest = value => createHash('sha256').update(value).digest('hex');
const uid = 'qaPlayer';
const operator = 'qaOwner';
const id = digest('grant');
const entry = {
  uid, id, actor: operator, kind: 'grant', status: 'confirmed', from: operator, to: uid,
  seq: 1, before: 0, after: 50, amount: 50, delta: 50, spin: null,
};
const resultId = digest('match');
const participants = [{ uid, outcome: 'win' }];
const awards = [{ uid, delta: 80, outcome: 'win' }];
const experienceEntry = {
  ...awards[0], resultId, game: 'catur', before: 0, after: 80, seq: 1,
};
const archive = {
  schema: 1,
  scope: [uid],
  coins155: [{
    uid, entries: [entry],
    requests: { [id]: { uid, actor: operator, fingerprint: digest(JSON.stringify(['grant', uid, 50, null])),
      digest: entryDigest(entry) } },
    wallet: { seq: 1, balance: 50, distributed: 50, returned: 0, free: {}, lastByGame: {} },
  }],
  experience156: {
    wallets: [{ uid, units: 80, seq: 1, entries: [experienceEntry] }],
    receipts: [{ id: resultId, entries: [experienceEntry],
      fingerprint: digest(JSON.stringify([1, 'catur', 'ai', 'easy', awards])) }],
    results: [{ id: resultId, result: { schema: 1, game: 'catur', mode: 'ai', difficulty: 'easy', participants } }],
  },
};
const key = randomBytes(32);
const cipher = sealSnapshot(Buffer.from(JSON.stringify(archive)), key, { source: 'synthetic', createdAt: Date.now() });
const decoded = JSON.parse(openSnapshot(cipher, key, 'synthetic').bytes);
assert.deepEqual(auditArchive(decoded), {
  accounts: 1, coinWallets: 1, coinEntries: 1, experience: { wallets: 1, receipts: 1, entries: 1 },
});
for (const change of [
  a => a.scope.push(uid),
  a => { a.scope[0] = 'qaDifferent'; },
  a => { a.experience156.results.push({ id: digest('pending'), result: { participants: [{ uid: 'qaOther' }] } }); },
  a => a.coins155.push(a.coins155[0]),
  a => { a.coins155[0].requests[id].uid = 'qaOther'; },
  a => { a.coins155[0].wallet.balance++; },
  a => { a.experience156.wallets[0].units++; },
]) {
  const mutated = structuredClone(archive);
  change(mutated);
  assert.throws(() => auditArchive(mutated), /integrity/i);
}
console.log('PASS encrypted archive scope, legacy coin replay and V156 EXP reconciliation; 7 inconsistent archives denied');
