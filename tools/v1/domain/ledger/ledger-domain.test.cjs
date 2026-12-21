'use strict';

// Security tests for M05-A pure ledger/coin/EXP domain. Dummy data only, no I/O.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  LedgerError,
  UNITS,
  ADMIN_REAUTH_MAX_AGE_SECONDS,
  createWallet,
  createLedgerState,
  createLedgerDomain,
} = require('./ledger-domain.cjs');

const now = 1000;
const auditLog = [];

function claim(uid, role = 'player', extra = {}) {
  return {
    uid,
    project: 'qa_project',
    issuer: 'qa_issuer',
    audience: 'qa_project',
    signatureValid: true,
    expires: 1100,
    authTime: 800,
    active: true,
    revoked: false,
    disabled: false,
    role,
    ...extra,
  };
}

function makeDomain({ currentTime = now, verify, auditHook, config = { maxCoins: 1000, maxExp: 500 } } = {}) {
  return createLedgerDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: () => currentTime,
    sessionVerifier: verify || (input => {
      if (!input || input.signatureValid !== true) throw new Error('bad signature');
      return { ...input };
    }),
    auditHook: auditHook || (event => { auditLog.push(event); return true; }),
    config,
  });
}

function throwsCode(fn, code) {
  assert.throws(fn, error => error instanceof LedgerError && error.code === code);
}

function makeState() {
  return createLedgerState([
    createWallet('qa_player'),
    createWallet('qa_player2'),
    createWallet('qa_admin'),
    createWallet('qa_admin2'),
  ]);
}

const grantInput = (key, version, amount, category = 'qa_grant') =>
  ({ idempotencyKey: key, version, amount, category });

test('M05A new account starts at zero coins/exp and requires explicit config', () => {
  const wallet = createWallet('qa_player');
  assert.deepEqual(wallet, { uid: 'qa_player', coins: 0, exp: 0, version: 0, reserved: 0 });
  throwsCode(() => createWallet(''), 'INVALID_ACCOUNT');
  throwsCode(() => createWallet('bad uid'), 'INVALID_ACCOUNT');
  const state = makeState();
  assert.equal(state.wallets.get('qa_player').coins, 0);
  assert.equal(state.wallets.get('qa_player').exp, 0);
  assert.deepEqual(state.ledger, []);
  assert.equal(state.operations.size, 0);
  throwsCode(() => createLedgerState([createWallet('qa_player'), createWallet('qa_player')]), 'DUPLICATE_ACCOUNT');
  throwsCode(() => createLedgerState('bad'), 'MALFORMED_STATE');
});

test('M05A explicit limits, clock, audit hook and session boundary are mandatory', () => {
  const base = {
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: () => now,
    auditHook: () => true,
    config: { maxCoins: 1000, maxExp: 500 },
  };
  for (const config of [undefined, null, {}, { maxCoins: 1000 }, { maxExp: 500 },
    { maxCoins: 0, maxExp: 500 }, { maxCoins: 1000, maxExp: -1 },
    { maxCoins: 1.5, maxExp: 500 }, { maxCoins: '1000', maxExp: 500 },
    { maxCoins: Number.MAX_SAFE_INTEGER + 1, maxExp: 500 }]) {
    throwsCode(() => createLedgerDomain({ ...base, config }), 'INVALID_CONFIG');
  }
  for (const clock of [undefined, null, 0, 'clock', {}]) {
    throwsCode(() => createLedgerDomain({ ...base, clock }), 'INVALID_OPTIONS');
  }
  for (const auditHook of [undefined, null, true, {}]) {
    throwsCode(() => createLedgerDomain({ ...base, auditHook }), 'INVALID_OPTIONS');
  }
  for (const bad of [
    { expectedIssuer: 'http://securetoken.google.com/qa_project' },
    { expectedIssuer: 'https://securetoken.google.com/' },
    { expectedAudience: 'https://securetoken.google.com/a/b' },
    { expectedProject: 'bad project' },
  ]) {
    throwsCode(() => createLedgerDomain({ ...base, ...bad }), 'INVALID_OPTIONS');
  }
  const firebaseIssuer = 'https://securetoken.google.com/qa_project';
  const provider = createLedgerDomain({ ...base, expectedIssuer: firebaseIssuer });
  assert.equal(provider.limits.maxCoins, 1000);
  assert.equal(ADMIN_REAUTH_MAX_AGE_SECONDS, 300);
});

test('M05A coin grant requires authorized fresh admin and passes fail-closed audit', () => {
  const domain = makeDomain();
  const state = makeState();
  const player = claim('qa_player');
  const admin = claim('qa_admin', 'admin');
  throwsCode(() => domain.grantCoins(player, state, 'qa_player', grantInput('k1', 0, 10)), 'FORBIDDEN');
  throwsCode(() => domain.grantCoins({ ...admin, authTime: now - 301 }, state, 'qa_player',
    grantInput('k1', 0, 10)), 'REAUTH_REQUIRED');
  throwsCode(() => domain.grantCoins({ ...admin, role: 'player' }, state, 'qa_player',
    grantInput('k1', 0, 10)), 'FORBIDDEN');
  assert.equal(state.wallets.get('qa_player').coins, 0);
  assert.equal(state.ledger.length, 0);
  assert.equal(state.operations.size, 0);

  const before = structuredClone(state);
  const out = domain.grantCoins(admin, state, 'qa_player', grantInput('k1', 0, 25));
  assert.equal(out.receipt.balanceAfter, 25);
  assert.equal(out.receipt.action, 'coin-grant');
  assert.equal(out.receipt.unit, 'coin');
  assert.equal(out.state.wallets.get('qa_player').coins, 25);
  assert.equal(out.state.wallets.get('qa_player').version, 1);
  assert.equal(out.state.ledger.length, 1);
  assert.deepEqual(out.state.ledger[0], {
    seq: 1,
    accountUid: 'qa_player',
    unit: 'coin',
    delta: 25,
    balanceAfter: 25,
    version: 1,
    timestamp: now,
    category: 'qa_grant',
    operationKey: 'qa_admin/coin-grant/k1',
  });
  assert.equal(auditLog.length, 1);
  assert.equal(auditLog[0].action, 'coin-grant');
  assert.equal(auditLog[0].actorUid, 'qa_admin');
  assert.deepEqual(state, before);
  assert.equal(Object.isFrozen(out.state.ledger[0]), true);
});

test('M05A admin self coin grant requires authorization and distinct audit', () => {
  const domain = makeDomain();
  const state = makeState();
  const admin = claim('qa_admin', 'admin');
  throwsCode(() => domain.adminSelfGrant(claim('qa_player'), state,
    grantInput('self1', 0, 5)), 'FORBIDDEN');
  throwsCode(() => domain.adminSelfGrant({ ...admin, authTime: now - 301 }, state,
    grantInput('self1', 0, 5)), 'REAUTH_REQUIRED');
  const out = domain.adminSelfGrant(admin, state, grantInput('self1', 0, 5));
  assert.equal(out.receipt.action, 'admin-self-grant');
  assert.equal(out.state.wallets.get('qa_admin').coins, 5);
  assert.equal(out.state.ledger[0].accountUid, 'qa_admin');
  assert.equal(auditLog.at(-1).action, 'admin-self-grant');
  assert.equal(auditLog.at(-1).actorUid, 'qa_admin');
  throwsCode(() => domain.grantCoins(admin, out.state, 'qa_admin', grantInput('self2', 1, 1)),
    'FORBIDDEN');
});

test('M05A player coin return to admin is owner-only, atomic and audited', () => {
  const domain = makeDomain();
  const admin = claim('qa_admin', 'admin');
  const player = claim('qa_player');
  const granted = domain.grantCoins(admin, makeState(), 'qa_player', grantInput('g1', 0, 40));
  const state = granted.state;
  const before = structuredClone(state);
  const input = {
    idempotencyKey: 'r1', version: 1, adminVersion: 0, amount: 15, category: 'qa_return',
  };
  throwsCode(() => domain.returnCoins(claim('qa_player2'), state, 'qa_admin',
    { ...input, version: 0 }), 'INSUFFICIENT_BALANCE');
  throwsCode(() => domain.returnCoins(player, state, 'qa_admin',
    { ...input, playerUid: 'qa_player2' }), 'INVALID_INPUT');
  throwsCode(() => domain.returnCoins(player, state, 'qa_player', input), 'INVALID_INPUT');
  throwsCode(() => domain.returnCoins(player, state, 'qa_missing', input), 'ACCOUNT_NOT_FOUND');
  throwsCode(() => domain.returnCoins(player, state, 'qa_admin',
    { ...input, amount: 41 }), 'INSUFFICIENT_BALANCE');
  throwsCode(() => domain.returnCoins(player, state, 'qa_admin',
    { ...input, version: 0 }), 'VERSION_CONFLICT');
  assert.deepEqual(state, before);

  const out = domain.returnCoins(player, state, 'qa_admin', input);
  assert.equal(out.state.wallets.get('qa_player').coins, 25);
  assert.equal(out.state.wallets.get('qa_player').version, 2);
  assert.equal(out.state.wallets.get('qa_admin').coins, 15);
  assert.equal(out.state.wallets.get('qa_admin').version, 1);
  assert.equal(out.state.ledger.length, 3);
  assert.equal(out.state.ledger[1].delta, -15);
  assert.equal(out.state.ledger[2].delta, 15);
  assert.equal(out.state.ledger[2].accountUid, 'qa_admin');
  assert.equal(out.receipt.action, 'coin-return');
  assert.equal(auditLog.at(-1).action, 'coin-return');
  assert.deepEqual(state, before);
});

test('M05A ledger rejects negative balances, overflow and unsafe numbers without mutation', () => {
  const domain = makeDomain({ config: { maxCoins: 100, maxExp: 50 } });
  const admin = claim('qa_admin', 'admin');
  const state = makeState();
  for (const amount of [0, -1, 1.5, '10', Infinity, Number.MAX_SAFE_INTEGER, NaN, null]) {
    throwsCode(() => domain.grantCoins(admin, state, 'qa_player', grantInput('bad', 0, amount)),
      amount === Number.MAX_SAFE_INTEGER ? 'BALANCE_LIMIT' : 'INVALID_INPUT');
  }
  throwsCode(() => domain.grantCoins(admin, state, 'qa_player', grantInput('big', 0, 101)), 'BALANCE_LIMIT');
  const maxed = domain.grantCoins(admin, state, 'qa_player', grantInput('fill', 0, 100)).state;
  const before = structuredClone(maxed);
  throwsCode(() => domain.grantCoins(admin, maxed, 'qa_player', grantInput('over', 1, 1)), 'BALANCE_LIMIT');
  const bothFull = createLedgerState([
    { uid: 'qa_player', coins: 100, exp: 0, version: 1 },
    { uid: 'qa_admin', coins: 100, exp: 0, version: 0 },
  ]);
  throwsCode(() => domain.returnCoins(claim('qa_player'), bothFull, 'qa_admin',
    { idempotencyKey: 'rov', version: 1, adminVersion: 0, amount: 1, category: 'qa_return' }), 'BALANCE_LIMIT');
  assert.deepEqual(maxed, before);
  throwsCode(() => domain.grantCoins(admin, state, 'qa_player',
    { ...grantInput('extra', 0, 1), price: 1 }), 'INVALID_INPUT');
  const exhausted = createLedgerState([
    { uid: 'qa_player', coins: 1, exp: 0, version: Number.MAX_SAFE_INTEGER },
    createWallet('qa_admin'),
  ]);
  throwsCode(() => domain.grantCoins(admin, exhausted, 'qa_player',
    grantInput('vex', Number.MAX_SAFE_INTEGER, 1)), 'VERSION_EXHAUSTED');
  assert.equal(exhausted.wallets.get('qa_player').coins, 1);
});

test('M05A idempotency prevents duplicate transactions and rejects payload reuse', () => {
  const domain = makeDomain();
  const admin = claim('qa_admin', 'admin');
  const state = makeState();
  const first = domain.grantCoins(admin, state, 'qa_player', grantInput('same', 0, 10));
  assert.equal(first.state.ledger.length, 1);
  const audits = auditLog.length;
  const replay = domain.grantCoins(admin, first.state, 'qa_player', grantInput('same', 0, 10));
  assert.deepEqual(replay.receipt, first.receipt);
  assert.equal(replay.state.ledger.length, 1);
  assert.equal(replay.state.wallets.get('qa_player').coins, 10);
  assert.equal(auditLog.length, audits);
  throwsCode(() => domain.grantCoins(admin, first.state, 'qa_player', grantInput('same', 0, 11)),
    'IDEMPOTENCY_CONFLICT');
  throwsCode(() => domain.grantCoins(admin, first.state, 'qa_player', grantInput('same', 1, 10)),
    'IDEMPOTENCY_CONFLICT');
  throwsCode(() => domain.grantCoins(claim('qa_admin2', 'admin'), first.state, 'qa_player',
    grantInput('same', 0, 10)), 'VERSION_CONFLICT');
  assert.equal(first.state.wallets.get('qa_player').coins, 10);
  // Player return replay.
  const returned = domain.returnCoins(claim('qa_player'), first.state, 'qa_admin', {
    idempotencyKey: 'ret', version: 1, adminVersion: 0, amount: 4, category: 'qa_return',
  });
  const ledgerLen = returned.state.ledger.length;
  const replayReturn = domain.returnCoins(claim('qa_player'), returned.state, 'qa_admin', {
    idempotencyKey: 'ret', version: 1, adminVersion: 0, amount: 4, category: 'qa_return',
  });
  assert.deepEqual(replayReturn.receipt, returned.receipt);
  assert.equal(replayReturn.state.ledger.length, ledgerLen);
  assert.equal(replayReturn.state.wallets.get('qa_player').coins, 6);
});

test('M05A EXP award is admin-verified, separate unit, unique result and limited', () => {
  const domain = makeDomain({ config: { maxCoins: 100, maxExp: 100 } });
  const admin = claim('qa_admin', 'admin');
  const state = makeState();
  const expInput = (key, version, amount, resultId) =>
    ({ idempotencyKey: key, version, amount, resultId, category: 'qa_match' });
  throwsCode(() => domain.awardExp(claim('qa_player'), state, 'qa_player',
    expInput('e1', 0, 10, 'res1')), 'FORBIDDEN');
  for (const amount of [0, -5, 1.5, '10', Number.MAX_SAFE_INTEGER]) {
    throwsCode(() => domain.awardExp(admin, state, 'qa_player', expInput('e1', 0, amount, 'res1')),
      amount === Number.MAX_SAFE_INTEGER ? 'BALANCE_LIMIT' : 'INVALID_INPUT');
  }
  const out = domain.awardExp(admin, state, 'qa_player', expInput('e1', 0, 20, 'res1'));
  assert.equal(out.state.wallets.get('qa_player').exp, 20);
  assert.equal(out.state.wallets.get('qa_player').coins, 0);
  assert.equal(out.state.ledger[0].unit, 'exp');
  assert.equal(out.state.ledger[0].balanceAfter, 20);
  assert.equal(out.receipt.action, 'exp-award');
  assert.equal(auditLog.at(-1).action, 'exp-award');
  // Same result cannot farm EXP with a new idempotency key.
  throwsCode(() => domain.awardExp(admin, out.state, 'qa_player', expInput('e2', 1, 5, 'res1')),
    'DUPLICATE_RESULT');
  // Exact replay returns original receipt; same key different payload conflicts.
  const replay = domain.awardExp(admin, out.state, 'qa_player', expInput('e1', 0, 20, 'res1'));
  assert.deepEqual(replay.receipt, out.receipt);
  throwsCode(() => domain.awardExp(admin, out.state, 'qa_player', expInput('e1', 0, 21, 'res1')),
    'IDEMPOTENCY_CONFLICT');
  throwsCode(() => domain.awardExp(admin, out.state, 'qa_player', expInput('e3', 1, 81, 'res2')),
    'BALANCE_LIMIT');
  throwsCode(() => domain.awardExp(admin, out.state, 'qa_player',
    { ...expInput('e4', 1, 1, 'res3'), coins: 100 }), 'INVALID_INPUT');
  assert.equal(out.state.wallets.get('qa_player').exp, 20);
  assert.deepEqual(UNITS, ['coin', 'exp']);
});

test('M05A audit fail-closed blocks grant, self-grant, return, EXP and preserves state', () => {
  const admin = claim('qa_admin', 'admin');
  const player = claim('qa_player');
  const baseState = makeState();
  const brokenThenable = {};
  Object.defineProperty(brokenThenable, 'then', { get() { throw new Error('broken then'); } });
  for (const value of [false, undefined, null, 0, '', Promise.resolve(), { then() {} }, brokenThenable]) {
    const domain = makeDomain({ auditHook: () => value });
    const state = createLedgerState([createWallet('qa_player'), createWallet('qa_admin')]);
    const before = structuredClone(state);
    throwsCode(() => domain.grantCoins(admin, state, 'qa_player', grantInput('a1', 0, 10)), 'AUDIT_FAILED');
    throwsCode(() => domain.adminSelfGrant(admin, state, grantInput('a2', 0, 10)), 'AUDIT_FAILED');
    assert.deepEqual(state, before);
    assert.equal(state.ledger.length, 0);
    assert.equal(state.operations.size, 0);
  }
  const throwing = makeDomain({ auditHook: () => { throw new Error('audit down'); } });
  const funded = makeDomain().grantCoins(admin, baseState, 'qa_player', grantInput('seed', 0, 50)).state;
  const beforeFunded = structuredClone(funded);
  throwsCode(() => throwing.grantCoins(admin, funded, 'qa_player', grantInput('a3', 1, 1)), 'AUDIT_FAILED');
  throwsCode(() => throwing.adminSelfGrant(admin, funded, grantInput('a4', 0, 1)), 'AUDIT_FAILED');
  throwsCode(() => throwing.returnCoins(player, funded, 'qa_admin', {
    idempotencyKey: 'a5', version: 1, adminVersion: 0, amount: 5, category: 'qa_return',
  }), 'AUDIT_FAILED');
  throwsCode(() => throwing.awardExp(admin, funded, 'qa_player', {
    idempotencyKey: 'a6', version: 1, amount: 5, resultId: 'res1', category: 'qa_match',
  }), 'AUDIT_FAILED');
  assert.deepEqual(funded, beforeFunded);
});

test('M05A session validation fails closed for missing verifier and invalid claims', () => {
  const noVerifier = createLedgerDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: () => now,
    auditHook: () => true,
    config: { maxCoins: 100, maxExp: 100 },
  });
  const admin = claim('qa_admin', 'admin');
  const state = makeState();
  throwsCode(() => noVerifier.grantCoins(admin, state, 'qa_player', grantInput('k', 0, 1)),
    'SESSION_UNAVAILABLE');
  const domain = makeDomain();
  for (const bad of [
    { ...admin, signatureValid: false },
    { ...admin, expires: now },
    { ...admin, expiresAt: now + 1, expires: now + 2 },
    { ...admin, revoked: true },
    { ...admin, disabled: true },
    { ...admin, active: false },
    { ...admin, project: 'other' },
    { ...admin, issuer: 'other' },
    { ...admin, audience: 'other' },
    { ...admin, role: 'superuser' },
    { ...admin, authTime: now + 1000 },
  ]) {
    throwsCode(() => domain.grantCoins(bad, state, 'qa_player', grantInput('k', 0, 1)),
      'INVALID_SESSION');
  }
  const clockDown = createLedgerDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: () => { throw new Error('down'); },
    auditHook: () => true,
    sessionVerifier: input => ({ ...input }),
    config: { maxCoins: 100, maxExp: 100 },
  });
  throwsCode(() => clockDown.grantCoins(admin, state, 'qa_player', grantInput('k', 0, 1)),
    'SESSION_UNAVAILABLE');
});

test('M05A virtual coin boundaries: no purchase/cashout/transfer APIs or value fields', () => {
  const domain = makeDomain();
  assert.deepEqual(Object.keys(domain).sort(), ['adminSelfGrant', 'awardExp', 'grantCoins', 'limits', 'returnCoins']);
  const state = makeState();
  const admin = claim('qa_admin', 'admin');
  for (const forbidden of ['purchaseCoins', 'buyCoins', 'cashout', 'withdraw', 'sellCoins', 'transferCoins']) {
    assert.equal(Object.hasOwn(domain, forbidden), false, forbidden);
  }
  for (const extra of [
    { price: 1000 }, { currency: 'IDR' }, { cashValue: 1 }, { payout: 1 },
    { redeemable: true }, { paymentId: 'qa_pay' },
  ]) {
    throwsCode(() => domain.grantCoins(admin, state, 'qa_player',
      { ...grantInput('no_money', 0, 1), ...extra }), 'INVALID_INPUT');
    throwsCode(() => domain.returnCoins(claim('qa_player'), state, 'qa_admin',
      { idempotencyKey: 'no_money', version: 0, adminVersion: 0, amount: 1, category: 'qa_return', ...extra }),
      'INVALID_INPUT');
  }
  assert.equal(state.wallets.get('qa_player').coins, 0);
});

test('M05A module stays pure: no require/I/O and atomic state model only', () => {
  const source = require('node:fs').readFileSync(require.resolve('./ledger-domain.cjs'), 'utf8');
  for (const forbidden of ['require(', 'fetch(', 'XMLHttpRequest', 'process.', 'node:http', 'node:net', 'node:fs']) {
    assert.equal(source.includes(forbidden), false, forbidden);
  }
  const domain = makeDomain();
  const state = makeState();
  const before = structuredClone(state);
  const out = domain.grantCoins(claim('qa_admin', 'admin'), state, 'qa_player', grantInput('atom', 0, 10));
  assert.notEqual(out.state, state);
  assert.notEqual(out.state.wallets, state.wallets);
  assert.notEqual(out.state.ledger, state.ledger);
  assert.deepEqual(out.state.ledger.slice(0, state.ledger.length), state.ledger);
  assert.deepEqual(state, before);
  throwsCode(() => createLedgerDomain({ config: { maxCoins: 100, maxExp: 100 } }), 'INVALID_OPTIONS');
  throwsCode(() => createLedgerDomain({
    expectedProject: 'qa_project', expectedIssuer: 'qa_issuer', expectedAudience: 'qa_project',
    clock: () => now, auditHook: () => true,
  }), 'INVALID_CONFIG');
});
