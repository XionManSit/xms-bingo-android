'use strict';

const { createHash } = require('node:crypto');
const { verifySession } = require('./session156');

function requireValid(value, message) {
  if (!value) throw new Error(message);
}

function controlRef(db, target) {
  return target === null
    ? db.collection('coinControls156').doc('global')
    : db.collection('coinRestrictions156').doc(target);
}

async function assertCoinWritable(tx, db, participants) {
  const targets = [null, ...new Set(participants)];
  const records = await tx.getAll(...targets.map(target => controlRef(db, target)));
  for (const record of records) {
    if (record.exists) {
      requireValid(record.get('locked') === false && Number.isSafeInteger(record.get('revision')) &&
        record.get('revision') > 0, 'coin operations restricted');
    }
  }
}

async function updateCoinRestriction(services, token, command, now = Date.now()) {
  const { uid: actor } = await verifySession(services, token, 'admin', now);
  const { db } = services;
  const { requestId, target, locked, expectedRevision } = command;
  requireValid(typeof requestId === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId) &&
    (target === null || (typeof target === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(target) && !/^__.*__$/.test(target))) &&
    target !== actor && typeof locked === 'boolean' && Number.isSafeInteger(expectedRevision) &&
    expectedRevision >= 0 && expectedRevision < Number.MAX_SAFE_INTEGER, 'invalid restriction');
  if (target !== null) {
    const recipient = await services.auth.getUser(target);
    requireValid(recipient?.uid === target, 'unknown account');
  }

  const id = createHash('sha256').update(JSON.stringify([actor, requestId])).digest('hex');
  const audit = db.collection('coinRestrictionAudit156').doc(id);
  const state = controlRef(db, target);
  return db.runTransaction(async tx => {
    const existing = await tx.get(audit);
    if (existing.exists) {
      const prior = existing.data();
      requireValid(prior.actor === actor && prior.target === target && prior.locked === locked &&
        prior.revision - 1 === expectedRevision, 'restriction request conflict');
      return prior;
    }
    const previous = await tx.get(state);
    const revision = previous.exists ? previous.get('revision') : 0;
    requireValid(revision === expectedRevision, 'restriction revision changed');
    const result = { actor, target, locked, revision: revision + 1, time: now };
    tx.set(state, { locked, revision: result.revision });
    tx.create(audit, result);
    return result;
  });
}

module.exports = { assertCoinWritable, updateCoinRestriction };
