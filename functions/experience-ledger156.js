'use strict';

const { createHash } = require('node:crypto');
const { awardUnits } = require('./experience156');

function assertInvariant(valid, detail) {
  if (!valid) throw new Error('EXP integrity: ' + detail);
}

function awardsFor(result) {
  const { game, mode, difficulty, participants, schema } = result;
  assertInvariant(schema === 1 && Array.isArray(participants), 'invalid result schema');
  assertInvariant(mode === 'ai' ? participants.length === 1 :
    participants.length >= 2 && participants.length <= 32, 'invalid participant count');

  const identifiers = new Set();
  let wins = 0;
  let draws = 0;
  const awards = participants.map(({ uid, outcome }) => {
    assertInvariant(typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid) &&
      !identifiers.has(uid), 'invalid or duplicate UID');
    identifiers.add(uid);
    assertInvariant(outcome !== 'quit', 'abandoned matches are ineligible');
    if (outcome === 'win') wins++;
    if (outcome === 'draw') draws++;
    return { uid, delta: awardUnits({ game, mode, difficulty, outcome }), outcome };
  }).sort((a, b) => (a.uid < b.uid ? -1 : Number(a.uid > b.uid)));

  if (mode === 'multi') {
    assertInvariant((wins === 1 && draws === 0) || draws === awards.length, 'inconsistent outcomes');
  }
  return awards;
}

function fingerprintFor(result, awards) {
  return createHash('sha256').update(JSON.stringify([
    result.schema, result.game, result.mode, result.difficulty ?? null, awards,
  ])).digest('hex');
}

function officialResultRef(db, resultId) {
  assertInvariant(typeof resultId === 'string' && /^[a-f0-9]{64}$/.test(resultId), 'invalid result ID');
  return db.collection('officialResults156').doc(resultId);
}

async function recordExperience(tx, db, resultId, result) {
  officialResultRef(db, resultId);
  const receipt = db.collection('experienceReceipts156').doc(resultId);
  const awards = awardsFor(result);
  const fingerprint = fingerprintFor(result, awards);

  const recorded = await tx.get(receipt);
  if (recorded.exists) {
    const existing = recorded.data();
    assertInvariant(existing.fingerprint === fingerprint, 'immutable result changed');
    return existing.entries;
  }

  const accounts = db.collection('experience156');
  const refs = awards.map(({ uid }) => accounts.doc(uid));
  const wallets = await tx.getAll(...refs);
  const entries = awards.map(({ uid, delta, outcome }, i) => {
    const wallet = wallets[i].exists ? wallets[i].data() : { units: 0, seq: 0 };
    const { units: before, seq: previousSeq } = wallet;
    const after = before + delta;
    const seq = previousSeq + 1;
    assertInvariant([before, previousSeq, after, seq].every(Number.isSafeInteger) &&
      before >= 0 && previousSeq >= 0 && after >= before, 'invalid balance or sequence');
    return { uid, outcome, delta, before, after, seq, resultId, game: result.game };
  });

  entries.forEach((entry, i) => {
    tx.set(refs[i], { units: entry.after, seq: entry.seq }, { merge: true });
    tx.create(refs[i].collection('entries').doc(resultId), entry);
  });
  tx.create(receipt, { fingerprint, entries });
  return entries;
}

// The caller can only request settlement of a server-owned result ID.
async function settleExperience(db, resultId) {
  const source = officialResultRef(db, resultId);
  return db.runTransaction(async tx => {
    const snapshot = await tx.get(source);
    assertInvariant(snapshot.exists, 'missing official result');
    return recordExperience(tx, db, resultId, snapshot.data());
  });
}

// Validate a consistent offline snapshot before importing it anywhere.
function auditSnapshot({ wallets, receipts, results }) {
  assertInvariant(Array.isArray(wallets) && Array.isArray(receipts) && Array.isArray(results), 'invalid snapshot');
  const sources = new Map(results.map(record => [record.id, record.result]));
  assertInvariant(sources.size === results.length, 'duplicate official result');
  const receiptIds = new Set();
  const expected = new Map();

  for (const receipt of receipts) {
    const { id, fingerprint, entries } = receipt;
    assertInvariant(typeof id === 'string' && /^[a-f0-9]{64}$/.test(id) &&
      !receiptIds.has(id) && sources.has(id), 'duplicate or missing receipt source');
    receiptIds.add(id);
    const result = sources.get(id);
    const awards = awardsFor(result);
    assertInvariant(fingerprintFor(result, awards) === fingerprint &&
      Array.isArray(entries) && entries.length === awards.length, 'invalid receipt');
    awards.forEach(({ uid, delta, outcome }, i) => {
      const entry = entries[i];
      assertInvariant(entry.uid === uid && entry.delta === delta && entry.outcome === outcome &&
        entry.resultId === id && entry.game === result.game, 'receipt award mismatch');
      if (!expected.has(uid)) expected.set(uid, []);
      expected.get(uid).push(entry);
    });
  }

  const seen = new Set();
  let entryCount = 0;
  for (const wallet of wallets) {
    const { uid, seq, units, entries } = wallet;
    assertInvariant(typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid) &&
      !seen.has(uid) && Array.isArray(entries), 'invalid wallet or duplicate account');
    seen.add(uid);
    const required = (expected.get(uid) || []).sort((a, b) => a.seq - b.seq);
    assertInvariant(required.length === entries.length && seq === entries.length, 'wallet entry count');
    let balance = 0;
    entries.forEach((entry, i) => {
      const mirror = required[i];
      const keys = ['uid', 'resultId', 'game', 'outcome', 'delta', 'seq', 'before', 'after'];
      assertInvariant(keys.every(key => entry[key] === mirror[key]), 'ledger and receipt differ');
      assertInvariant(entry.seq === i + 1 && entry.before === balance &&
        entry.after === balance + entry.delta && Number.isSafeInteger(entry.after), 'ledger continuity');
      balance = entry.after;
      entryCount++;
    });
    assertInvariant(units === balance, 'wallet balance mismatch');
  }
  assertInvariant([...expected.keys()].every(uid => seen.has(uid)), 'missing participant wallet');
  return { wallets: wallets.length, receipts: receipts.length, entries: entryCount };
}

module.exports = { settleExperience, auditSnapshot, recordExperience };
