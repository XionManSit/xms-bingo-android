'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createSecurityDomain } = require('./security-domain.cjs');
const { createBlockIndex, createProfileDomain } = require('../profile/profile-domain.cjs');
const { createLedgerDomain, createLedgerState, createWallet } = require('../ledger/ledger-domain.cjs');

const now = 1000;
const boundary = { expectedProject: 'demo', expectedIssuer: 'issuer', expectedAudience: 'demo' };
const roles = new Map([
  ['primary', 'admin-primary'], ['legacy', 'admin'], ['mod', 'moderator'], ['player', 'player'], ['other', 'player'],
]);
const balances = { maxCoins: 100, maxExp: 100 };

function session(uid, extra = {}) {
  return {
    uid, project: 'demo', issuer: 'issuer', audience: 'demo', signatureValid: true,
    active: true, revoked: false, disabled: false, expiresAt: 1200, authTime: now - 300,
    ...extra,
  };
}

function options(overrides = {}) {
  return {
    ...boundary,
    clock: () => now,
    verifySessionProof: proof => proof,
    readRoleAssignment: uid => ({ uid, project: 'demo', role: roles.get(uid) }),
    readRecipientSession: uid => session(uid),
    verifyGlobalRtpVersion: version => version === 'global-v1',
    auditHook: () => true,
    ...overrides,
  };
}

function ledger(overrides) {
  return createSecurityDomain(options(overrides)).createLedger(balances);
}

function state() {
  return createLedgerState([...roles.keys()].map(uid => ({
    ...createWallet(uid), coins: uid === 'player' ? 20 : 0,
  })));
}

const grant = { idempotencyKey: 'keySecret', version: 0, amount: 7, category: 'categorySecret' };
const exp = { ...grant, resultId: 'resultSecret' };
const refund = { ...grant, adminVersion: 0 };
const row = {
  firebaseUid: 'player', publicId: 'profile', username: 'name', avatar: 'avatar', frame: 'frame',
  title: 'title', level: 1, version: 0, visibility: { rank: false, stats: false, records: false },
  rank: 25, stats: { wins: 10 }, records: { bestScore: 30 },
  email: 'owner@example.invalid', balance: 20, deviceId: 'deviceSecret', lastLogin: 'loginSecret',
};
const noBlocks = { blockIndex: createBlockIndex([]) };
const patch = { version: 0, changes: { username: 'renamed' } };

function rejects(operation, code) {
  assert.throws(operation, { code });
}

test('M11-A permits each scoped economic operation for an explicitly mapped primary admin', () => {
  const domain = ledger();
  const primary = session('primary', { role: 'admin' });
  assert.equal(domain.grantCoins(primary, state(), 'player', grant).receipt.balanceAfter, 27);
  assert.equal(domain.adminSelfGrant(primary, state(), grant).receipt.balanceAfter, 7);
  assert.equal(domain.awardExp(primary, state(), 'player', exp).receipt.balanceAfter, 7);
  assert.equal(domain.returnCoins(session('player'), state(), 'primary', refund).receipt.adminBalanceAfter, 7);
});

test('M11-A legacy admin, moderator, players and unknown roles cannot claim primary admin rights', () => {
  const domain = ledger();
  const initial = state();
  for (const uid of ['legacy', 'mod', 'player', 'missing']) {
    const fake = session(uid, { role: 'admin-primary', scope: 'admin-primary' });
    const code = uid === 'missing' ? 'INVALID_SESSION' : 'FORBIDDEN';
    rejects(() => domain.grantCoins(fake, initial, 'other', grant), code);
    rejects(() => domain.adminSelfGrant(fake, initial, grant), code);
    rejects(() => domain.awardExp(fake, initial, 'other', exp), code);
  }
  for (const uid of ['legacy', 'mod', 'other']) {
    rejects(() => domain.returnCoins(session('player'), initial, uid, refund), 'FORBIDDEN');
  }
  for (const uid of ['legacy', 'mod']) {
    rejects(() => domain.returnCoins(session(uid), initial, 'primary', refund), 'FORBIDDEN');
  }
  assert.equal(initial.ledger.length, 0);
});

test('M11-A raw M05-A entry points deny absent operation policy and reject the legacy admin role', () => {
  const rawOptions = {
    ...boundary, clock: () => now, sessionVerifier: proof => proof, config: balances,
    adminAuthorizer: () => true, auditHook: () => true,
  };
  const noPolicy = createLedgerDomain(rawOptions);
  const permissivePolicy = createLedgerDomain({ ...rawOptions, operationAuthorizer: () => true });
  rejects(() => noPolicy.grantCoins(session('primary', { role: 'admin-primary' }), state(), 'other', grant), 'FORBIDDEN');
  rejects(() => noPolicy.returnCoins(session('player', { role: 'player' }), state(), 'primary', refund), 'FORBIDDEN');
  const legacy = session('legacy', { role: 'admin' });
  rejects(() => permissivePolicy.grantCoins(legacy, state(), 'other', grant), 'FORBIDDEN');
  rejects(() => permissivePolicy.adminSelfGrant(legacy, state(), grant), 'FORBIDDEN');
  rejects(() => permissivePolicy.awardExp(legacy, state(), 'other', exp), 'FORBIDDEN');
});

test('M11-A checks mapped account/project and rejects invalid, forged, async or accessor-bearing assignments', () => {
  for (const readRoleAssignment of [
    () => ({ uid: 'other', project: 'demo', role: 'admin-primary' }),
    () => ({ uid: 'legacy', project: 'other', role: 'admin-primary' }),
    () => 'admin-primary',
    () => null,
    () => Promise.reject(new Error('directory unavailable')),
    () => ({ uid: 'legacy', project: 'demo', get role() { assert.fail('role getter called'); } }),
    () => new Proxy({}, { getOwnPropertyDescriptor() { assert.fail('proxy trap called'); } }),
  ]) {
    rejects(() => ledger({ readRoleAssignment }).grantCoins(session('legacy'), state(), 'other', grant),
      'INVALID_SESSION');
  }
});

test('M11-A validates session proof and timing before checking roles', () => {
  const profiles = createSecurityDomain(options({
    readRoleAssignment: () => assert.fail('invalid proof reached directory'),
  })).createProfiles();
  let inspected = false;
  const accessor = Object.defineProperty(session('player'), 'uid', { get() { inspected = true; } });
  const thenable = { get then() { inspected = true; } };
  for (const claim of [
    null, [], Promise.resolve(session('player')), thenable,
    session('player', { signatureValid: 1 }), session('player', { issuer: 'other' }),
    session('player', { project: 'other' }), session('player', { audience: 'other' }),
    session('player', { revoked: true }), session('player', { disabled: true }),
    session('player', { active: false }), session('player', { expiresAt: now }),
    session('player', { expires: 1300 }), session('player', { authTime: now + 1 }),
    accessor,
  ]) {
    rejects(() => profiles.getPrivateProfile(claim, row), 'INVALID_SESSION');
  }
  assert.equal(inspected, false);
});

test('M11-A staff public lookup and search honor privacy and blocks in both directions', () => {
  const profiles = createSecurityDomain(options()).createProfiles();
  for (const uid of ['primary', 'legacy', 'mod']) {
    const actor = session(uid);
    const dto = profiles.getPublicProfile(actor, row, noBlocks);
    assert.deepEqual(Object.keys(dto), ['publicId', 'username', 'avatar', 'frame', 'title', 'level']);
    for (const relation of [{ blockerUid: uid, blockedUid: 'player' }, { blockerUid: 'player', blockedUid: uid }]) {
      const context = { blockIndex: createBlockIndex([relation]) };
      rejects(() => profiles.getPublicProfile(actor, row, context), 'PROFILE_UNAVAILABLE');
      assert.deepEqual(profiles.listPublicProfiles(actor, [row], context), []);
    }
    rejects(() => profiles.getPublicProfile(actor, row), 'MALFORMED_BLOCKS');
  }
});

test('M11-A only permits valid player owners to read private fields and patch their own profile', () => {
  const security = createSecurityDomain(options());
  const profiles = security.createProfiles({ staffAccessPolicy: () => ['username'] });
  for (const uid of ['legacy', 'mod', 'primary']) {
    rejects(() => profiles.getPrivateProfile(session(uid), row), 'FORBIDDEN');
    rejects(() => profiles.getPrivateProfile(session(uid), { ...row, firebaseUid: uid }), 'FORBIDDEN');
    rejects(() => profiles.applyProfilePatch(session(uid), { ...row, firebaseUid: uid }, patch), 'FORBIDDEN');
  }
  rejects(() => profiles.getPrivateProfile(session('other'), row), 'FORBIDDEN');
  assert.deepEqual(profiles.getPrivateProfile(session('player'), row), { email: row.email, balance: 20 });
  assert.deepEqual(profiles.applyProfilePatch(session('player'), row, patch), { version: 1 });
  assert.equal(row.username, 'name');
});

test('M11-A freshness applies before idempotent replay and cannot be reset by expiry extension', () => {
  let role = 'admin-primary';
  const domain = ledger({ readRoleAssignment: uid => ({ uid, project: 'demo', role }) });
  const fresh = session('primary');
  const result = domain.grantCoins(fresh, state(), 'other', grant);
  assert.deepEqual(domain.grantCoins(fresh, result.state, 'other', grant).receipt, result.receipt);
  const stale = session('primary', { authTime: now - 301, expiresAt: now + 3600 });
  rejects(() => domain.grantCoins(stale, result.state, 'other', grant), 'REAUTH_REQUIRED');
  rejects(() => domain.adminSelfGrant(stale, state(), grant), 'REAUTH_REQUIRED');
  rejects(() => domain.awardExp(stale, state(), 'other', exp), 'REAUTH_REQUIRED');
  role = 'admin';
  rejects(() => domain.grantCoins(fresh, result.state, 'other', grant), 'FORBIDDEN');
});

test('M11-A return requires a fresh, active recipient session bound to the intended primary admin', () => {
  const initial = state();
  const send = domain => domain.returnCoins(session('player'), initial, 'primary', refund);
  rejects(() => send(ledger({ readRecipientSession: undefined })), 'FORBIDDEN');
  rejects(() => send(ledger({ readRecipientSession: () => session('primary', { authTime: now - 301 }) })), 'FORBIDDEN');
  rejects(() => send(ledger({
    readRecipientSession: () => session('legacy'),
    readRoleAssignment: uid => ({ uid, project: 'demo', role: uid === 'legacy' ? 'admin-primary' : roles.get(uid) }),
  })), 'FORBIDDEN');
  rejects(() => send(ledger({ readRecipientSession: () => session('primary', { revoked: true }) })), 'ADMIN_AUTH_FAILED');
  rejects(() => send(ledger({ readRecipientSession: async () => session('primary') })), 'ADMIN_AUTH_FAILED');
  assert.equal(initial.wallets.get('player').coins, 20);
});

test('M11-A auditing is fail-closed for ledger, profile and RTP without changing inputs', () => {
  const initial = state();
  const before = structuredClone(initial);
  for (const auditHook of [
    () => false, () => undefined, () => 'true', () => Promise.resolve(true),
    () => Promise.reject(new Error('audit unavailable')), () => ({ then() { assert.fail('then invoked'); } }),
    () => ({ get then() { assert.fail('then getter accessed'); } }), () => { throw new Error('secret'); },
  ]) {
    const security = createSecurityDomain(options({ auditHook }));
    const domain = security.createLedger(balances);
    const primary = session('primary');
    rejects(() => domain.grantCoins(primary, initial, 'other', grant), 'AUDIT_FAILED');
    rejects(() => domain.adminSelfGrant(primary, initial, grant), 'AUDIT_FAILED');
    rejects(() => domain.awardExp(primary, initial, 'other', exp), 'AUDIT_FAILED');
    rejects(() => domain.returnCoins(session('player'), initial, 'primary', refund), 'AUDIT_FAILED');
    rejects(() => security.createProfiles().applyProfilePatch(session('player'), row, patch), 'AUDIT_FAILED');
    rejects(() => security.authorizeGlobalRtpChange(primary, 'global-v1'), 'AUDIT_FAILED');
    assert.deepEqual(initial, before);
    assert.equal(row.username, 'name');
  }
});

test('M11-A audit records contain only fixed action and correlation fields', () => {
  const log = [];
  const security = createSecurityDomain(options({ auditHook: event => { log.push(event); return true; } }));
  security.createLedger(balances).awardExp(session('primary'), state(), 'player', exp);
  security.createProfiles().applyProfilePatch(session('player'), row, patch);
  security.authorizeGlobalRtpChange(session('primary'), 'global-v1');
  assert.deepEqual(log, [
    { action: 'exp-award', actorUid: 'primary', targetUid: 'player' },
    { action: 'profile-patch', actorUid: 'player', targetPublicId: 'profile' },
    { action: 'rtp-global-config', actorUid: 'primary', version: 'global-v1' },
  ]);
  assert.ok(log.every(Object.isFrozen));
});

test('M11-A RTP authority is limited to a verified global version with fresh reauth', () => {
  const security = createSecurityDomain(options());
  assert.deepEqual(security.authorizeGlobalRtpChange(session('primary'), 'global-v1'),
    { action: 'rtp-global-config', version: 'global-v1' });
  for (const uid of ['legacy', 'mod', 'player']) {
    rejects(() => security.authorizeGlobalRtpChange(session(uid), 'global-v1'), 'FORBIDDEN');
  }
  rejects(() => security.authorizeGlobalRtpChange(session('primary', { authTime: now - 301 }), 'global-v1'),
    'REAUTH_REQUIRED');
  for (const version of ['unknown', { version: 'global-v1', playerUid: 'player', outcome: 'win' }]) {
    rejects(() => security.authorizeGlobalRtpChange(session('primary'), version), 'INVALID_RTP_VERSION');
  }
  for (const verifyGlobalRtpVersion of [undefined, () => 1, async () => true]) {
    const unverified = createSecurityDomain(options({ verifyGlobalRtpVersion }));
    rejects(() => unverified.authorizeGlobalRtpChange(session('primary'), 'global-v1'), 'INVALID_RTP_VERSION');
  }
  assert.deepEqual(Object.keys(security).sort(), ['authorizeGlobalRtpChange', 'createLedger', 'createProfiles']);
});


test('M11-A legacy M01-A review can only select audited public fields after block checks and reauth', () => {
  const profiles = createProfileDomain({
    ...boundary, clock: () => now, sessionVerifier: proof => proof,
    staffAccessPolicy: () => ['username'], auditHook: () => true,
  });
  const moderator = session('mod', { role: 'moderator' });
  const context = { ...noBlocks, purpose: 'review' };
  const publicOnlyRow = { ...row, email: undefined, balance: undefined };
  assert.deepEqual(profiles.getPrivateProfile(moderator, publicOnlyRow, context), { username: 'name' });
  rejects(() => profiles.getPrivateProfile(moderator, row, {
    ...context, blockIndex: createBlockIndex([{ blockerUid: 'player', blockedUid: 'mod' }]),
  }), 'PROFILE_UNAVAILABLE');
  rejects(() => profiles.getPrivateProfile({ ...moderator, authTime: now - 301 }, row, context), 'REAUTH_REQUIRED');
});
