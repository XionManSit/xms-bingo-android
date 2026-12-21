'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createGateway } = require('./gateway-domain.cjs');
const { createSyntheticPorts } = require('./synthetic-adapter.cjs');

const now = 1000;
const boundary = { expectedProject: 'demo', expectedIssuer: 'demo-issuer', expectedAudience: 'demo' };
const self = { method: 'GET', path: '/v1/me', proof: 'demo-player' };
const publicRequest = { ...self, path: '/v1/profiles/demo-profile' };
const row = {
  firebaseUid: 'demo-player', publicId: 'demo-profile', username: 'example', avatar: 'avatar',
  frame: 'frame', title: 'title', level: 2, visibility: { rank: false, stats: true, records: false },
  rank: 99, stats: { wins: 3, email: 'hidden@example.invalid' }, records: { bestScore: 11 },
  balance: 20, email: 'demo@example.invalid', deviceId: 'demo-device', token: 'demo-placeholder',
};

function session(uid = 'demo-player', overrides = {}) {
  return {
    uid, project: 'demo', issuer: 'demo-issuer', audience: 'demo', signatureValid: true,
    active: true, revoked: false, disabled: false, expiresAt: now + 100, authTime: now - 10, ...overrides,
  };
}

function fixture({ blocks = [], profiles = [row], auditHook, ...overrides } = {}) {
  const audit = [];
  const synthetic = createSyntheticPorts({
    now, blocks, profiles,
    sessions: [
      ['demo-player', session()], ['demo-other', session('demo-other')],
      ['demo-admin', session('demo-admin', { role: 'admin-primary' })],
      ['demo-mod', session('demo-mod')],
    ],
    roles: [
      ['demo-player', { uid: 'demo-player', project: 'demo', role: 'player' }],
      ['demo-other', { uid: 'demo-other', project: 'demo', role: 'player' }],
      ['demo-admin', { uid: 'demo-admin', project: 'demo', role: 'admin' }],
      ['demo-mod', { uid: 'demo-mod', project: 'demo', role: 'moderator' }],
    ],
    auditHook: auditHook ?? (event => { audit.push(event); return true; }),
  });
  return { gateway: createGateway({ ...boundary, ports: { ...synthetic, ...overrides } }), audit };
}

function denies(response, status, code) {
  assert.deepEqual(response, { status, headers: { 'Cache-Control': 'no-store' }, body: { code } });
}

test('M07-A private read derives owner from the verified session and returns only the private DTO', () => {
  const { gateway, audit } = fixture();
  assert.deepEqual(gateway.handle(self), {
    status: 200, headers: { 'Cache-Control': 'no-store' }, body: { data: { email: row.email, balance: 20 } },
  });
  denies(gateway.handle({ ...self, proof: 'demo-other' }), 404, 'PROFILE_UNAVAILABLE');
  assert.deepEqual(audit, [{ action: 'profile-private-read', actorUid: 'demo-player' }]);
  assert.ok(Object.isFrozen(audit[0]));
});

test('M07-A public staff read applies the public allowlist and privacy including nested fields', () => {
  const { gateway, audit } = fixture();
  for (const proof of ['demo-admin', 'demo-mod', 'demo-other']) {
    const actual = gateway.handle({ ...publicRequest, proof });
    assert.equal(actual.status, 200);
    assert.deepEqual(actual.body.data, {
      publicId: 'demo-profile', username: 'example', avatar: 'avatar',
      frame: 'frame', title: 'title', level: 2, stats: { wins: 3 },
    });
  }
  assert.deepEqual(audit[0], {
    action: 'profile-public-read', actorUid: 'demo-admin', targetPublicId: 'demo-profile',
  });
});

test('M07-A blocks public lookup in either direction without revealing target existence', () => {
  for (const [blockerUid, blockedUid] of [
    ['demo-player', 'demo-admin'], ['demo-admin', 'demo-player'],
  ]) {
    const { gateway, audit } = fixture({ blocks: [{ blockerUid, blockedUid }] });
    const blocked = gateway.handle({ ...publicRequest, proof: 'demo-admin' });
    denies(blocked, 404, 'PROFILE_UNAVAILABLE');
    assert.deepEqual(blocked, gateway.handle({ ...publicRequest, proof: 'demo-admin', path: '/v1/profiles/missing' }));
    assert.deepEqual(audit, []);
  }
});

test('M07-A private staff access is rejected before profile storage is read', () => {
  let reads = 0;
  const { gateway } = fixture({ readProfileByUid: () => { reads += 1; return row; } });
  for (const proof of ['demo-admin', 'demo-mod']) denies(gateway.handle({ ...self, proof }), 403, 'FORBIDDEN');
  assert.equal(reads, 0);
});

test('M07-A rejects additional fields, accessors, proxies, and unsupported routes before using ports', () => {
  let touched = false;
  const { gateway } = fixture({ isAvailable: () => { touched = true; return true; } });
  const getter = Object.defineProperty({ ...self }, 'path', { get() { touched = true; } });
  const proxy = new Proxy(self, { ownKeys() { touched = true; return []; } });
  for (const request of [null, [], { ...self, role: 'admin-primary' }, { ...self, uid: 'demo-other' }, getter, proxy]) {
    denies(gateway.handle(request), 400, 'INVALID_REQUEST');
  }
  for (const request of [
    { ...self, method: 'PATCH' }, { ...self, method: 'POST', path: '/v1/grants' },
    { ...self, path: '/v1/wallet' }, { ...self, path: '/v1/profiles/demo-profile?include=private' },
    { ...self, path: '/v1/profiles/%64emo-profile' }, { ...self, path: '/v1/me/' },
  ]) denies(gateway.handle(request), 403, 'FORBIDDEN');
  for (const proof of [{ uid: 'demo-player', signatureValid: true }, 'a'.repeat(4097), 'bad proof']) {
    denies(gateway.handle({ ...self, proof }), 401, 'INVALID_SESSION');
  }
  assert.equal(touched, false);
});

test('M07-A rejects expired, revoked, disabled or mismatched proof before directory and storage', () => {
  let reads = 0;
  for (const extra of [
    { expiresAt: now }, { revoked: true }, { disabled: true }, { active: false },
    { signatureValid: 'true' }, { project: 'other' }, { audience: 'other' }, { issuer: 'other' },
    { authTime: now + 1 },
  ]) {
    const { gateway } = fixture({
      verifySessionProof: () => session('demo-player', extra),
      readRoleAssignment: () => { reads += 1; return null; },
      readProfileByUid: () => { reads += 1; return row; },
    });
    denies(gateway.handle(self), 401, 'INVALID_SESSION');
  }
  denies(fixture().gateway.handle({ ...self, proof: 'unknown-proof' }), 401, 'INVALID_SESSION');
  assert.equal(reads, 0);
});

test('M07-A checks directory binding and re-authorizes after a role change without caching', () => {
  let assignment = { uid: 'demo-player', project: 'demo', role: 'player' };
  let calls = 0;
  const { gateway, audit } = fixture({ readRoleAssignment: () => { calls += 1; return assignment; } });
  assert.equal(gateway.handle(self).status, 200);
  assignment = { ...assignment, role: 'admin' };
  denies(gateway.handle(self), 403, 'FORBIDDEN');
  assignment = { ...assignment, uid: 'unrelated' };
  denies(gateway.handle(self), 503, 'GATEWAY_UNAVAILABLE');
  assignment = null;
  denies(gateway.handle(self), 503, 'GATEWAY_UNAVAILABLE');
  assert.equal(calls, 4);
  assert.equal(audit.length, 1);
});

test('M07-A fails closed on missing ports, throws, malformed clock or asynchronous auth', () => {
  for (const overrides of [
    { verifySessionProof: undefined }, { isAvailable: () => 1 }, { clock: () => -1 },
    { verifySessionProof: () => { throw new Error('internal-auth-detail'); } },
    { verifySessionProof: () => Promise.reject(new Error('internal-auth-detail')) },
    { readRoleAssignment: async () => ({}) },
    { readProfileByUid: () => { throw new Error('internal-storage-detail'); } },
  ]) {
    const { gateway, audit } = fixture(overrides);
    denies(gateway.handle(self), 503, 'GATEWAY_UNAVAILABLE');
    assert.deepEqual(audit, []);
  }
});

test('M07-A rejects incomplete or malformed data, mismatched storage bindings and bad block feeds', () => {
  for (const [request, overrides] of [
    [self, { readProfileByUid: () => ({ ...row, firebaseUid: 'other' }) }],
    [self, { readProfileByUid: () => ({ ...row, email: undefined }) }],
    [self, { readProfileByUid: () => ({ ...row, balance: -1 }) }],
    [publicRequest, { readProfileByPublicId: () => ({ ...row, publicId: 'other' }) }],
    [publicRequest, { readProfileByPublicId: () => ({ ...row, stats: { wins: -1 } }) }],
    [publicRequest, { readBlocksFor: () => null }],
    [publicRequest, { readBlocksFor: () => Array(4097) }],
    [publicRequest, { readBlocksFor: () => [{ blockerUid: 'other', blockedUid: 'demo-player' }] }],
  ]) {
    const { gateway, audit } = fixture(overrides);
    denies(gateway.handle(request), 503, 'GATEWAY_UNAVAILABLE');
    assert.deepEqual(audit, []);
  }
});

test('M07-A rejects data getters and block proxies without executing them', () => {
  let invoked = false;
  const getter = Object.defineProperty({ ...row }, 'email', { get() { invoked = true; } });
  const proxy = new Proxy([], { get() { invoked = true; return []; } });
  denies(fixture({ readProfileByUid: () => getter }).gateway.handle(self), 503, 'GATEWAY_UNAVAILABLE');
  denies(fixture({ readBlocksFor: () => proxy }).gateway.handle(publicRequest), 503, 'GATEWAY_UNAVAILABLE');
  assert.equal(invoked, false);
});

test('M07-A audit denies valid reads without leaking internal details or partial data', () => {
  for (const auditHook of [
    () => false, () => 'true', () => null, () => Promise.resolve(true),
    () => Promise.reject(new Error('internal-audit-detail')),
    () => ({ get then() { assert.fail('audit then getter called'); } }),
    () => { throw new Error('internal-audit-detail'); },
  ]) {
    const { gateway } = fixture({ auditHook });
    denies(gateway.handle(self), 503, 'AUDIT_FAILED');
    denies(gateway.handle(publicRequest), 503, 'AUDIT_FAILED');
  }
});

test('M07-A outage blocks access even after lookup, and recovery requires a fresh audited request', () => {
  let available = false;
  let verifies = 0;
  let failDuringRead = true;
  const { gateway, audit } = fixture({
    isAvailable: () => available,
    verifySessionProof: () => { verifies += 1; return session(); },
    readProfileByUid: () => {
      if (failDuringRead) available = false;
      return row;
    },
  });
  denies(gateway.handle(self), 503, 'GATEWAY_UNAVAILABLE');
  assert.equal(verifies, 0);
  available = true;
  denies(gateway.handle(self), 503, 'GATEWAY_UNAVAILABLE');
  assert.equal(audit.length, 0);
  failDuringRead = false;
  available = true;
  assert.equal(gateway.handle(self).status, 200);
  assert.equal(verifies, 2);
  assert.equal(audit.length, 1);
});
