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

// Internal Admin SDK function. The supplied ID selects an immutable result
// created by a verifier. No caller can post an outcome through this module.
async function settleExperience(db, resultId) {
  assertInvariant(typeof resultId === 'string' && /^[a-f0-9]{64}$/.test(resultId), 'invalid result ID');
  const source = db.collection('officialResults156').doc(resultId);
  const receipt = db.collection('experienceReceipts156').doc(resultId);
  return db.runTransaction(async tx => {
    const snapshot = await tx.get(source);
    assertInvariant(snapshot.exists, 'missing official result');
    const result = snapshot.data();
    const awards = awardsFor(result);
    const fingerprint = createHash('sha256').update(JSON.stringify([
      result.schema, result.game, result.mode, result.difficulty ?? null, awards,
    ])).digest('hex');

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
  });
}

module.exports = { settleExperience };
