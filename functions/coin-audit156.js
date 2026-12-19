'use strict';

const { isDeepStrictEqual } = require('node:util');
const { COST, MAX_PRIZE, SCALE, VERSION, prize } = require('./slot-model156');
const { nextFreeSpin } = require('./slot-free156');
const isId = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const isUid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

function check(ok, reason) {
  if (!ok) throw new Error('Coin integrity: ' + reason);
}

function index(rows) {
  const map = new Map();
  for (const { id, value } of rows) {
    check(isId(id) && !map.has(id), 'invalid or duplicate reference');
    map.set(id, value);
  }
  return map;
}

function validTime(time) {
  return Number.isSafeInteger(time) && time >= 0;
}

function auditCoins156({ wallets, grantBatches, grantAudit, returns, returnAudit, slotReceipts = [] }) {
  const expected = new Map();
  const slotSpins = index(slotReceipts);
  function expect(uid, id, entry) {
    check(isUid(uid) && isId(id), 'invalid ledger path');
    const key = uid + '/' + id;
    check(!expected.has(key), 'duplicate ledger entry');
    expected.set(key, entry);
  }

  const grantRecords = index(grantAudit);
  const returnRecords = index(returnAudit);
  for (const [id, plan] of index(grantBatches)) {
    check(isUid(plan.actor) && Array.isArray(plan.rows) && plan.rows.length >= 1 && plan.rows.length <= 12, 'invalid batch');
    check(plan.state === 'confirmed' || plan.state === 'preview', 'invalid batch state');
    if (plan.state === 'preview') {
      check(!grantRecords.has(id), 'unconfirmed batch has audit entry');
      continue;
    }
    check(validTime(plan.confirmedAt) && plan.expiresAt > plan.confirmedAt, 'invalid confirmation time');
    check(isDeepStrictEqual(grantRecords.get(id), {
      actor: plan.actor, batch: id, time: plan.confirmedAt, count: plan.rows.length,
    }), 'grant audit mismatch');
    grantRecords.delete(id);
    for (const row of plan.rows) {
      check(row.uid !== plan.actor, 'operator grant to self');
      expect(row.uid, id, { ...row, actor: plan.actor, batch: id, kind: 'grant', time: plan.confirmedAt });
    }
  }
  for (const [id, receipt] of index(returns)) {
    check(receipt.id === id && receipt.kind === 'return' && receipt.actor === receipt.uid &&
      isUid(receipt.recipient) && receipt.recipient !== receipt.uid && validTime(receipt.time), 'invalid return receipt');
    check(isDeepStrictEqual(returnRecords.get(id), {
      actor: receipt.actor, recipient: receipt.recipient, entry: id, amount: receipt.amount, time: receipt.time,
    }), 'return audit mismatch');
    returnRecords.delete(id);
    expect(receipt.uid, id, receipt);
  }
  check(grantRecords.size === 0 && returnRecords.size === 0, 'orphan audit record');
  for (const [id, receipt] of slotSpins) {
    const { entry, round, version, beforeFree } = receipt;
    check(entry?.id === id && entry.kind === 'spin' && Object.hasOwn(SCALE, entry.game) &&
      validTime(entry.time) && round && version === VERSION && round.version === version, 'invalid slot receipt');
    check(Array.isArray(round.symbols) && round.symbols.length === 9, 'invalid slot symbols');
    const grid = [round.symbols.slice(0, 3), round.symbols.slice(3, 6), round.symbols.slice(6)];
    const free = nextFreeSpin(grid, beforeFree);
    const multiplier = round.multiplier;
    const raw = prize(grid[1]) * multiplier;
    check(isDeepStrictEqual(round.free, free) && entry.cost === (free.usesFreeSpin ? 0 : COST) &&
      [1, 2, 3, 5].includes(multiplier) && (entry.game === 'zeus' || multiplier === 1) &&
      round.raw === raw && entry.payout === Math.round(raw * SCALE[entry.game] / 1000) &&
      entry.payout >= 0 && entry.payout <= MAX_PRIZE && round.cost === entry.cost &&
      round.payout === entry.payout, 'slot receipt calculation mismatch');
    expect(entry.uid, id, entry);
  }

  const seen = new Set();
  let ledgerEntries = 0;
  for (const { uid, units, seq, entries, slotStates } of wallets) {
    check(isUid(uid) && !seen.has(uid) && Array.isArray(entries) && entries.length === seq, 'invalid wallet');
    seen.add(uid);
    let before = 0;
    const stateByGame = new Map();
    entries.forEach(({ id, value }, i) => {
      const key = uid + '/' + id;
      check(expected.has(key) && isDeepStrictEqual(value, expected.get(key)), 'ledger entry mismatch');
      expected.delete(key);
      check(value.seq === i + 1 && value.before === before, 'invalid sequence');
      let delta;
      if (value.kind === 'spin') {
        const spin = slotSpins.get(id);
        const prior = stateByGame.get(value.game) || { freeRemaining: 0, carry: null };
        check(before >= value.cost && spin.beforeFree === prior.freeRemaining &&
          isDeepStrictEqual(spin.beforeCarry, prior.carry), 'invalid spin balance or state sequence');
        stateByGame.set(value.game, { freeRemaining: spin.round.free.remaining, carry: spin.round.carry });
        delta = value.payout - value.cost;
      } else {
        check(Number.isSafeInteger(value.amount) && value.amount > 0, 'invalid amount');
        delta = value.kind === 'grant' ? value.amount : -value.amount;
      }
      const after = before + delta;
      check(after >= 0 && after <= 1_000_000_000 && value.after === after, 'invalid ledger balance');
      before = after;
      ledgerEntries++;
    });
    check(units === before, 'wallet total mismatch');
    // Older archives can reconstruct theme state from their audited receipts.
    // If an export includes saved slotState documents, verify them before reuse.
    if (slotStates !== undefined) {
      check(Array.isArray(slotStates) && slotStates.length === stateByGame.size, 'incomplete slot state');
      for (const { id, value } of slotStates) {
        check(stateByGame.has(id) && isDeepStrictEqual(value, stateByGame.get(id)), 'slot state mismatch');
        stateByGame.delete(id);
      }
    }
  }
  check(expected.size === 0, 'missing ledger entry');
  return { wallets: seen.size, ledgerEntries };
}

module.exports = { auditCoins156 };
