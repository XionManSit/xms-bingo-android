'use strict';

const { isDeepStrictEqual } = require('node:util');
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

function auditCoins156({ wallets, grantBatches, grantAudit, returns, returnAudit }) {
  const expected = new Map();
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

  const seen = new Set();
  let ledgerEntries = 0;
  for (const { uid, units, seq, entries } of wallets) {
    check(isUid(uid) && !seen.has(uid) && Array.isArray(entries) && entries.length === seq, 'invalid wallet');
    seen.add(uid);
    let before = 0;
    entries.forEach(({ id, value }, i) => {
      const key = uid + '/' + id;
      check(expected.has(key) && isDeepStrictEqual(value, expected.get(key)), 'ledger entry mismatch');
      expected.delete(key);
      check(Number.isSafeInteger(value.amount) && value.amount > 0 && value.seq === i + 1 &&
        value.before === before, 'invalid amount or sequence');
      const after = before + (value.kind === 'grant' ? value.amount : -value.amount);
      check(after >= 0 && after <= 1_000_000_000 && value.after === after, 'invalid ledger balance');
      before = after;
      ledgerEntries++;
    });
    check(units === before, 'wallet total mismatch');
  }
  check(expected.size === 0, 'missing ledger entry');
  return { wallets: seen.size, ledgerEntries };
}

module.exports = { auditCoins156 };
