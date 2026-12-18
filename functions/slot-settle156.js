'use strict';

const { createHash } = require('node:crypto');
const { verifySession } = require('./session156');
const { assertCoinWritable } = require('./coin-restrictions156');
const { readWallet, MAX_BALANCE } = require('./coin-wallet156');
const { candidateRound156, COST, MAX_PRIZE, SCALE, VERSION } = require('./slot-model156');

function spinId(uid, requestId) {
  if (/^__.*__$/.test(uid) || typeof requestId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId)) {
    throw new Error('Invalid slot request');
  }
  return createHash('sha256').update(JSON.stringify(['slot156', uid, requestId])).digest('hex');
}

// Candidate service. No route exports these methods and the app cannot invoke them.
async function settleSlot156(services, token, command, now = Date.now()) {
  const { uid } = await verifySession(services, token, 'player', now);
  if (!command || Object.keys(command).length !== 3 || typeof command.game !== 'string' ||
      !Object.hasOwn(SCALE, command.game) ||
      command.version !== VERSION || !Number.isSafeInteger(now) || now < 0) {
    throw new Error('Invalid slot command');
  }
  const { game, version, requestId } = command;
  const { db } = services;
  const id = spinId(uid, requestId);
  const receipt = db.collection('slotReceipts156').doc(id);
  const walletRef = db.collection('coins156').doc(uid);
  const stateRef = walletRef.collection('slotState').doc(game);

  return db.runTransaction(async tx => {
    const committed = (await tx.get(receipt)).data();
    if (committed) {
      if (committed.entry.uid !== uid || committed.entry.game !== game || committed.version !== version) {
        throw new Error('Slot request conflict');
      }
      return committed;
    }
    await assertCoinWritable(tx, db, [uid]);
    const [before, state] = await tx.getAll(walletRef, stateRef);
    const { units, seq } = readWallet(before);
    const { carry, freeRemaining } = state.exists ? state.data() : { carry: null, freeRemaining: 0 };
    const cost = freeRemaining > 0 ? 0 : COST;
    if (units < cost) throw new Error('Unavailable slot balance');
    if (units - cost > MAX_BALANCE - MAX_PRIZE) throw new Error('Slot wallet limit');
    const { grid, ...round } = candidateRound156(game, { carry, freeRemaining });
    const after = units - round.cost + round.payout;
    if (!Number.isSafeInteger(after) || after < 0 || after > MAX_BALANCE) throw new Error('Slot wallet limit');
    const entry = { id, kind: 'spin', uid, game, time: now, seq: seq + 1,
      before: units, after, cost: round.cost, payout: round.payout };
    const result = { entry, version, round: { ...round, symbols: grid.flat() },
      beforeFree: freeRemaining, beforeCarry: carry };
    tx.set(walletRef, { units: after, seq: entry.seq }, { merge: true });
    tx.set(stateRef, { freeRemaining: round.free.remaining, carry: round.carry });
    tx.create(walletRef.collection('entries').doc(id), entry);
    tx.create(receipt, result);
    return result;
  });
}

async function findSlot156(services, token, requestId) {
  const { uid } = await verifySession(services, token, 'player');
  const id = spinId(uid, requestId);
  const receipt = (await services.db.collection('slotReceipts156').doc(id).get()).data();
  return receipt?.entry.uid === uid ? receipt : null;
}

module.exports = { settleSlot156, findSlot156 };
