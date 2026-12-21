'use strict';

// Security tests for the real M01-A profile domain. Dummy data only, no I/O.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { profile, sources, records } = require('../../local-prep/fixtures.cjs');
const {
  ProfileError,
  ALLOWED_PATCH_FIELDS,
  ADMIN_REAUTH_MAX_AGE_SECONDS,
  createBlockIndex,
  createProfileDomain,
  planUidMapping,
  quarantineUidConflicts,
} = require('./profile-domain.cjs');

const now = 1000;
const profileRow = { ...profile, version: 7 };
const noBlocks = createBlockIndex([]);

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

function makeDomain({ currentTime = now, verify, auditHook, staffAccessPolicy, clock } = {}) {
  return createProfileDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: clock || (() => currentTime),
    sessionVerifier: verify || (input => {
      if (!input || input.signatureValid !== true) throw new Error('bad signature');
      return { ...input };
    }),
    auditHook,
    staffAccessPolicy,
  });
}

function throwsCode(fn, code) {
  assert.throws(fn, error => error instanceof ProfileError && error.code === code);
}

test('M01A public DTO uses allowlist and visibility without sensitive field escape', () => {
  const domain = makeDomain();
  const viewer = claim('qa_uid_b');
  const dto = domain.getPublicProfile(viewer, profileRow, { blockIndex: noBlocks });
  assert.deepEqual(dto, {
    publicId: 'qa_public_a',
    username: 'ContohA',
    avatar: 'qa_avatar',
    frame: 'qa_frame',
    title: 'QA',
    level: 4,
    rank: 3,
    stats: { wins: 2 },
  });
  const serialized = JSON.stringify(dto);
  for (const marker of ['qa_uid_a', 'profile@example.invalid', 'qa_device', 'qa_login', 'qa_tx', 'balance']) {
    assert.ok(!serialized.includes(marker), `DTO leaked ${marker}`);
  }
  dto.stats.wins = 999;
  assert.equal(profileRow.stats.wins, 2);

  const hidden = { ...profileRow, visibility: { rank: false, stats: false, records: true } };
  assert.deepEqual(domain.getPublicProfile(viewer, hidden, { blockIndex: noBlocks }), {
    publicId: 'qa_public_a',
    username: 'ContohA',
    avatar: 'qa_avatar',
    frame: 'qa_frame',
    title: 'QA',
    level: 4,
    records: { bestScore: 8 },
  });
});

test('M01A public DTO rejects malformed scalar, nested and visibility shapes fail-closed', () => {
  const domain = makeDomain();
  const viewer = claim('qa_uid_b');
  for (const key of ['firebaseUid', 'publicId', 'username', 'avatar', 'frame', 'title', 'level', 'rank']) {
    for (const bad of [null, [], {}, { email: 'qa_secret' }, true, undefined, Infinity, -1, 1.5]) {
      throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, [key]: bad }, { blockIndex: noBlocks }), 'MALFORMED_PROFILE');
    }
  }
  for (const level of [0, 101, '4']) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, level }, { blockIndex: noBlocks }), 'MALFORMED_PROFILE');
  }
  for (const visibility of [null, [], {}, 'true', true, { rank: true, stats: true },
    { rank: 1, stats: true, records: false }, { rank: true, stats: true, records: false, extra: true }]) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, visibility }, { blockIndex: noBlocks }), 'MALFORMED_PROFILE');
  }
  for (const stats of [null, [], {}, '2', { wins: '2' }, { wins: { deviceId: 'qa_secret' } }, { wins: -1 }]) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, stats }, { blockIndex: noBlocks }), 'MALFORMED_PROFILE');
  }
  const visible = { ...profileRow, visibility: { rank: true, stats: true, records: true } };
  for (const badRecords of [null, [], {}, '8', { bestScore: { token: 'qa_secret' } }, { bestScore: 1.5 }]) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...visible, records: badRecords }, { blockIndex: noBlocks }), 'MALFORMED_PROFILE');
  }
  assert.deepEqual(domain.getPublicProfile(viewer, visible, { blockIndex: noBlocks }).records, { bestScore: 8 });
});

test('M01A session claim interface fails closed on missing verifier, bad claim and wrong boundary', () => {
  const noVerifier = createProfileDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: () => now,
  });
  throwsCode(() => noVerifier.getPublicProfile(claim('qa_uid_b'), profileRow), 'SESSION_UNAVAILABLE');

  const domain = makeDomain();
  throwsCode(() => domain.getPublicProfile({ ...claim('qa_uid_b'), signatureValid: false }, profileRow), 'INVALID_SESSION');
  for (const [key, value] of [
    ['uid', ''], ['project', 'other'], ['issuer', 'other'], ['audience', 'other'],
    ['expires', now], ['expires', '1100'], ['expiresAt', now + 1, 'conflict'], ['authTime', now + 1],
    ['active', false], ['disabled', true], ['revoked', true], ['revoked', undefined], ['disabled', undefined],
    ['role', 'superuser'], ['scope', { admin: true }],
  ]) {
    const input = { ...claim('qa_uid_b'), [key]: value };
    if (key === 'expiresAt') input.expiresAt = now + 200;
    throwsCode(() => domain.getPublicProfile(input, profileRow), 'INVALID_SESSION');
  }
  assert.equal(domain.getPublicProfile(claim('qa_uid_b'), profileRow, { blockIndex: noBlocks }).publicId, profile.publicId);
  assert.deepEqual(domain.verifySession(claim('qa_uid_b', 'moderator', { scope: 'profile-review' })), {
    uid: 'qa_uid_b',
    role: 'moderator',
    scope: 'profile-review',
    authTime: 800,
    expiresAt: 1100,
  });
  assert.equal(ADMIN_REAUTH_MAX_AGE_SECONDS, 300);
});

test('M01A admin reauth accepts 300 seconds and denies 301 despite refreshed expiry', () => {
  const domain = makeDomain();
  const admin = claim('qa_admin', 'admin', { authTime: now - 300 });
  assert.equal(domain.requireFreshAdmin(admin).role, 'admin');
  throwsCode(() => domain.requireFreshAdmin({ ...claim('qa_admin', 'admin'), authTime: now - 301, expires: now + 9999 }),
    'REAUTH_REQUIRED');
  throwsCode(() => domain.requireFreshAdmin({ ...claim('qa_admin', 'admin'), authTime: now - 1, role: 'moderator' }),
    'REAUTH_REQUIRED');
  throwsCode(() => domain.requireFreshAdmin({ ...claim('qa_admin', 'admin'), revoked: true }), 'INVALID_SESSION');
});

test('M01A private DTO requires owner active session and denies admin or staff by default', () => {
  const domain = makeDomain();
  const owner = claim('qa_uid_a');
  const result = domain.getPrivateProfile(owner, profileRow);
  assert.deepEqual(result, { email: profile.email, balance: 23 });
  result.balance = 999;
  assert.equal(profileRow.balance, 23);

  for (const actor of [
    claim('qa_uid_b'),
    claim('qa_admin', 'admin'),
    claim('qa_moderator', 'moderator'),
    claim('qa_staff', 'moderator', { scope: 'profile-review' }),
  ]) {
    throwsCode(() => domain.getPrivateProfile(actor, profileRow, { purpose: 'qa_case' }), 'FORBIDDEN');
  }
  throwsCode(() => domain.getPrivateProfile({ ...owner, active: false }, profileRow), 'INVALID_SESSION');
});

test('M01A staff review requires explicit narrow policy and audit hook before any data', () => {
  const audit = [];
  const policy = ({ actor, purpose }) => (
    actor.role === 'moderator' && actor.scope === 'profile-review' && purpose === 'qa_case' ? ['username'] : null
  );
  const domain = makeDomain({ staffAccessPolicy: policy, auditHook: event => { audit.push(event); return true; } });
  const staff = claim('qa_staff', 'moderator', { scope: 'profile-review' });

  assert.deepEqual(domain.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), { username: profile.username });
  assert.deepEqual(audit, [{
    actorUid: 'qa_staff',
    targetPublicId: 'qa_public_a',
    purpose: 'qa_case',
    action: 'private-profile-review',
    fields: ['username'],
  }]);
  const serialized = JSON.stringify(audit);
  for (const marker of [profile.email, 'qa_device', 'qa_login', 'qa_tx', 'balance']) {
    assert.ok(!serialized.includes(marker), `audit leaked ${marker}`);
  }

  throwsCode(() => domain.getPrivateProfile(staff, profileRow, { purpose: 'wrong' }), 'FORBIDDEN');
  assert.equal(audit.length, 1);

  const widePolicy = makeDomain({ staffAccessPolicy: () => ['email'], auditHook: () => true });
  throwsCode(() => widePolicy.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), 'FORBIDDEN');

  const noAudit = makeDomain({ staffAccessPolicy: policy });
  throwsCode(() => noAudit.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), 'AUDIT_UNAVAILABLE');

  const brokenAudit = makeDomain({
    staffAccessPolicy: policy,
    auditHook: () => { throw new Error('audit offline'); },
  });
  throwsCode(() => brokenAudit.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), 'AUDIT_FAILED');
});

test('M01A block relationship is enforced both directions for lookup and search', () => {
  const domain = makeDomain();
  const viewer = claim('qa_uid_b');
  for (const relation of [
    { blockerUid: 'qa_uid_a', blockedUid: 'qa_uid_b' },
    { blockerUid: 'qa_uid_b', blockedUid: 'qa_uid_a' },
  ]) {
    const blockIndex = createBlockIndex([relation]);
    throwsCode(() => domain.getPublicProfile(viewer, profileRow, { blockIndex }), 'PROFILE_UNAVAILABLE');
    assert.deepEqual(domain.listPublicProfiles(viewer, [profileRow], { blockIndex }), []);
  }
  assert.equal(domain.listPublicProfiles(viewer, [profileRow], { blockIndex: noBlocks }).length, 1);
  assert.throws(() => createBlockIndex([{ blockerUid: 'qa_uid_a', blockedUid: 'qa_uid_a' }]), /malformed block/);
  throwsCode(() => domain.getPublicProfile(viewer, profileRow, { blockIndex: {} }), 'MALFORMED_BLOCKS');
});

test('M01A PATCH validates owner, exact shape, version and protected-field allowlist', () => {
  const domain = makeDomain();
  const owner = claim('qa_uid_a');
  const viewer = claim('qa_uid_b');
  const prior = structuredClone(profileRow);
  const before = structuredClone(prior);

  const next = domain.applyProfilePatch(owner, prior, { version: 7, changes: { username: 'qa_next' } });
  assert.equal(next.version, 8);
  assert.equal(next.username, 'qa_next');
  assert.deepEqual(prior, before);
  assert.deepEqual(ALLOWED_PATCH_FIELDS, ['username', 'avatar', 'frame', 'title', 'visibility']);

  throwsCode(() => domain.applyProfilePatch(owner, next, { version: 7, changes: { avatar: 'qa_late' } }),
    'VERSION_CONFLICT');
  throwsCode(() => domain.applyProfilePatch(viewer, prior, { version: 7, changes: { username: 'qa_wrong' } }),
    'FORBIDDEN');

  const protectedFields = [
    ['role', 'admin'], ['balance', 999], ['exp', 999], ['level', 100], ['rank', 1],
    ['uid', 'qa_uid_x'], ['firebaseUid', 'qa_uid_x'], ['publicId', 'qa_x'],
    ['email', 'x@example.invalid'], ['deviceId', 'qa_x'], ['lastLogin', 'qa_x'],
    ['transactions', []], ['stats', { wins: 999 }], ['records', { bestScore: 999 }],
    ['version', 99], ['nickname', 'qa_x'],
  ];
  for (const [field, value] of protectedFields) {
    throwsCode(() => domain.applyProfilePatch(owner, prior, { version: 7, changes: { [field]: value } }),
      'INVALID_PATCH');
  }
  const polluted = JSON.parse('{"version":7,"changes":{"__proto__":{"role":"admin"}}}');
  const invalidPatches = [
    null, [], {}, { version: 7 }, { changes: { username: 'qa_next' } },
    { version: '7', changes: { username: 'qa_next' } },
    { version: 7, changes: { username: 'qa_next' }, extra: true },
    { version: 7, changes: null }, { version: 7, changes: [] }, { version: 7, changes: {} },
    { version: 7, changes: { username: '' } }, { version: 7, changes: { avatar: { src: 'qa_avatar' } } },
    polluted,
  ];
  for (const input of invalidPatches) {
    throwsCode(() => domain.applyProfilePatch(owner, prior, input), 'INVALID_PATCH');
  }
  assert.deepEqual(prior, before);
});

test('M01A PATCH supports privacy visibility updates and audits without values', () => {
  const audit = [];
  const domain = makeDomain({ auditHook: event => { audit.push(event); return true; } });
  const owner = claim('qa_uid_a');
  const viewer = claim('qa_uid_b');
  const first = domain.applyProfilePatch(owner, profileRow, {
    version: 7,
    changes: { visibility: { stats: false } },
  });
  assert.deepEqual(first.visibility, { rank: true, stats: false, records: false });
  assert.equal(first.version, 8);
  assert.ok(!('stats' in domain.getPublicProfile(viewer, first, { blockIndex: noBlocks })));
  assert.deepEqual(audit, [{
    actorUid: 'qa_uid_a',
    targetPublicId: 'qa_public_a',
    action: 'profile-patch',
    fields: ['visibility'],
    versionFrom: 7,
    versionTo: 8,
  }]);

  const second = domain.applyProfilePatch(owner, first, {
    version: 8,
    changes: { username: 'qa_private_visibility', visibility: { records: true } },
  });
  assert.equal(second.visibility.records, true);
  assert.equal(second.version, 9);
  assert.deepEqual(domain.getPublicProfile(viewer, second, { blockIndex: noBlocks }).records, { bestScore: 8 });
  assert.ok(!JSON.stringify(audit).includes('qa_private_visibility'));

  for (const visibility of [null, [], {}, 'true', { rank: 1 }, { rank: false, stats: 'no' },
    { rank: false, stats: false, records: false, extra: true }, { email: false }]) {
    throwsCode(() => domain.applyProfilePatch(owner, profileRow, {
      version: 7,
      changes: { visibility },
    }), 'INVALID_PATCH');
  }

  const brokenAudit = makeDomain({ auditHook: () => { throw new Error('audit offline'); } });
  throwsCode(() => brokenAudit.applyProfilePatch(owner, profileRow, {
    version: 7,
    changes: { username: 'qa_next' },
  }), 'AUDIT_FAILED');
});

test('M01A UID collision quarantine holds entire batch regardless of mapping order', () => {
  const committed = new Map([['existing', { uid: 'qa_uid_a', coins: 1 }]]);
  const before = structuredClone(committed);
  const collisionMappings = [...sources, { sourceId: 'qa_legacy_c', uid: 'qa_uid_a' }];
  const collisionRecords = [...records, { ...records[0], sourceId: 'qa_legacy_c' }];
  for (const mappings of [collisionMappings, [...collisionMappings].reverse()]) {
    const out = planUidMapping(mappings, collisionRecords, committed);
    assert.equal(out.status, 'quarantine');
    assert.ok(out.refs.includes('qa_uid_a'));
    assert.deepEqual(out.committed, before);
    assert.deepEqual(committed, before);
  }
  assert.equal(quarantineUidConflicts, planUidMapping);
  assert.equal(planUidMapping(sources, records, new Map()).status, 'ready-for-reconciliation');
  assert.equal(planUidMapping(sources, records, committed).status, 'quarantine');
  assert.deepEqual(committed, before);
});

test('M01A ambiguous source, orphan, missing UID and malformed mapping quarantine without mutation', () => {
  const cases = [
    [[...sources, { ...sources[0], uid: 'qa_uid_b' }], records],
    [sources, [{ ...records[0], sourceId: 'qa_missing' }]],
    [sources, [{ ...records[0], uid: undefined }]],
    [sources, [{ ...records[0], sourceId: undefined }]],
    [[{ sourceId: 'qa_legacy_a', uid: '' }], records],
    [null, records],
    [sources, null],
  ];
  for (const [mappings, incoming] of cases) {
    const committed = new Map([['existing', { uid: 'qa_uid_a', coins: 1 }]]);
    const before = structuredClone(committed);
    const out = planUidMapping(mappings, incoming, committed);
    assert.equal(out.status, 'quarantine');
    assert.deepEqual(out.committed, before);
    assert.deepEqual(committed, before);
  }
  throwsCode(() => planUidMapping(sources, records, {}), 'INVALID_MAPPING');
});


// --- M01-A-HOTFIX-01 regressions ---

test('M01A-HOTFIX block index is mandatory and fail-closed for public access', () => {
  const domain = makeDomain();
  const viewer = claim('qa_uid_b');
  for (const context of [undefined, null, {}, { blockIndex: null }, { blockIndex: {} },
    { blockIndex: { has: () => false } }, { blockIndex: { has: () => 'yes' } }]) {
    if (context === undefined) {
      throwsCode(() => domain.getPublicProfile(viewer, profileRow), 'MALFORMED_BLOCKS');
      throwsCode(() => domain.listPublicProfiles(viewer, [profileRow]), 'MALFORMED_BLOCKS');
    } else {
      throwsCode(() => domain.getPublicProfile(viewer, profileRow, context), 'MALFORMED_BLOCKS');
      throwsCode(() => domain.listPublicProfiles(viewer, [profileRow], context), 'MALFORMED_BLOCKS');
    }
  }
  assert.throws(() => createBlockIndex('bad'), /malformed block relations/);
  assert.deepEqual(domain.listPublicProfiles(viewer, [profileRow], { blockIndex: noBlocks }), [
    domain.getPublicProfile(viewer, profileRow, { blockIndex: noBlocks }),
  ]);
});

test('M01A-HOTFIX audit hook contract is synchronous and fails before returning data', async () => {
  const policy = ({ actor, purpose }) => (
    actor.role === 'moderator' && actor.scope === 'profile-review' && purpose === 'qa_case' ? ['username'] : null
  );
  const staff = claim('qa_staff', 'moderator', { scope: 'profile-review' });
  const asyncStaff = makeDomain({ staffAccessPolicy: policy, auditHook: async () => {} });
  throwsCode(() => asyncStaff.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), 'AUDIT_FAILED');
  const thenableStaff = makeDomain({
    staffAccessPolicy: policy,
    auditHook: () => ({ then() { throw new Error('must not run'); } }),
  });
  throwsCode(() => thenableStaff.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), 'AUDIT_FAILED');

  const owner = claim('qa_uid_a');
  const asyncPatch = makeDomain({ auditHook: async () => {} });
  const prior = structuredClone(profileRow);
  throwsCode(() => asyncPatch.applyProfilePatch(owner, prior, {
    version: 7,
    changes: { username: 'qa_async_audit' },
  }), 'AUDIT_FAILED');
  assert.deepEqual(prior, structuredClone(profileRow));

  const syncPatch = makeDomain({ auditHook: () => true });
  assert.equal(syncPatch.applyProfilePatch(owner, prior, {
    version: 7,
    changes: { username: 'qa_sync_audit' },
  }).username, 'qa_sync_audit');
});

test('M01A-HOTFIX trusted clock is required with no zero default', async () => {
  const readers = { active: false, revoked: false, disabled: false, role: 'player' };
  throwsCode(() => createProfileDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    sessionVerifier: input => ({ ...claim(input.uid, 'player', readers) }),
  }), 'INVALID_OPTIONS');
  for (const clock of [undefined, null, 0, {}, 'clock']) {
    throwsCode(() => createProfileDomain({
      expectedProject: 'qa_project',
      expectedIssuer: 'qa_issuer',
      expectedAudience: 'qa_project',
      clock,
      sessionVerifier: input => ({ ...claim(input.uid, 'player', readers) }),
    }), 'INVALID_OPTIONS');
  }
  const domain = createProfileDomain({
    expectedProject: 'qa_project',
    expectedIssuer: 'qa_issuer',
    expectedAudience: 'qa_project',
    clock: () => { throw new Error('clock down'); },
    sessionVerifier: input => ({ ...claim(input.uid) }),
  });
  throwsCode(() => domain.getPublicProfile(claim('qa_uid_b'), profileRow, { blockIndex: noBlocks }),
    'SESSION_UNAVAILABLE');
});

test('M01A-HOTFIX PATCH version overflow is rejected without mutation', () => {
  const owner = claim('qa_uid_a');
  const domain = makeDomain();
  const maxRow = { ...profileRow, version: Number.MAX_SAFE_INTEGER };
  const before = structuredClone(maxRow);
  throwsCode(() => domain.applyProfilePatch(owner, maxRow, {
    version: Number.MAX_SAFE_INTEGER,
    changes: { username: 'qa_overflow' },
  }), 'VERSION_EXHAUSTED');
  assert.deepEqual(maxRow, before);
  for (const badVersion of [Number.MAX_SAFE_INTEGER + 1, undefined, '9007199254740991', Infinity]) {
    throwsCode(() => domain.applyProfilePatch(owner, profileRow, {
      version: badVersion,
      changes: { username: 'qa_wrong_version' },
    }), 'INVALID_PATCH');
  }
  const lastSafe = { ...profileRow, version: Number.MAX_SAFE_INTEGER - 1 };
  const next = domain.applyProfilePatch(owner, lastSafe, {
    version: Number.MAX_SAFE_INTEGER - 1,
    changes: { username: 'qa_last_safe' },
  });
  assert.equal(next.version, Number.MAX_SAFE_INTEGER);
});

test('M01A-HOTFIX UID mapping rejects mapping/incoming conflicts and treats committed opaque', () => {
  // Mapping vs mapping: one source claiming two UIDs is quarantined regardless of order.
  const remap = [sources[0], { ...sources[0], uid: sources[1].uid }];
  for (const ordered of [remap, [...remap].reverse()]) {
    const out = planUidMapping(ordered, records, new Map());
    assert.equal(out.status, 'quarantine');
    assert.ok(out.refs.includes('qa_legacy_a'));
    assert.ok(out.refs.includes('qa_uid_a') || out.refs.includes('qa_uid_b'));
  }
  // Incoming vs mapping: record UID conflicts with its mapped source UID.
  const badIncoming = [{ ...records[0], uid: 'qa_uid_b' }];
  const inOut = planUidMapping(sources, badIncoming, new Map());
  assert.equal(inOut.status, 'quarantine');
  assert.ok(inOut.refs.includes('unmapped-record'));

  // Committed store structure is undefined by contract: never inspect/guess it.
  const committed = new Map([['legacy-source-key', { uid: 'qa_uid_a', coins: 1 }], ['opaque', null]]);
  const before = structuredClone(committed);
  const held = planUidMapping(sources, records, committed);
  assert.equal(held.status, 'quarantine');
  assert.ok(held.refs.includes('committed-unverified'));
  assert.deepEqual(held.committed, before);
  assert.notEqual(held.committed, committed);
  assert.deepEqual(committed, before);
  assert.equal(planUidMapping(sources, records, new Map()).status, 'ready-for-reconciliation');
  for (const invalid of [null, {}, [], new WeakMap(), new Map([['x', () => {}]])]) {
    throwsCode(() => planUidMapping(sources, records, invalid), 'INVALID_MAPPING');
  }
});

test('M01A-HOTFIX issuer and audience accept provider-compatible exact values', () => {
  const firebaseIssuer = 'https://securetoken.google.com/qa_project';
  const domain = createProfileDomain({
    expectedProject: 'qa_project',
    expectedIssuer: firebaseIssuer,
    expectedAudience: 'qa_project',
    clock: () => now,
    sessionVerifier: input => ({ ...input }),
  });
  const firebaseClaim = { ...claim('qa_uid_b'), issuer: firebaseIssuer };
  assert.equal(domain.getPublicProfile(firebaseClaim, profileRow, { blockIndex: noBlocks }).publicId,
    profile.publicId);
  for (const issuer of [
    'https://securetoken.google.com/other_project',
    'http://securetoken.google.com/qa_project',
    firebaseIssuer + '/',
    firebaseIssuer + '?x=1',
    'https://securetoken.google.com/qa_project ',
    'https://evil.example/qa_project',
    'qa_issuer',
  ]) {
    throwsCode(() => domain.getPublicProfile({ ...firebaseClaim, issuer }, profileRow, { blockIndex: noBlocks }),
      'INVALID_SESSION');
  }
  // Audience also exact-match; provider URL form supported when configured.
  const urlAudience = createProfileDomain({
    expectedProject: 'qa_project',
    expectedIssuer: firebaseIssuer,
    expectedAudience: 'https://securetoken.google.com/qa_project',
    clock: () => now,
    sessionVerifier: input => ({ ...input }),
  });
  assert.equal(urlAudience.getPublicProfile({
    ...firebaseClaim,
    audience: 'https://securetoken.google.com/qa_project',
  }, profileRow, { blockIndex: noBlocks }).publicId, profile.publicId);
  throwsCode(() => urlAudience.getPublicProfile({ ...firebaseClaim, audience: 'qa_project' }, profileRow,
    { blockIndex: noBlocks }), 'INVALID_SESSION');
  for (const badExpected of ['https://securetoken.google.com/', 'https://securetoken.google.com/a/b',
    'http://securetoken.google.com/qa_project', 'https://securetoken.google.com/qa_project/', ' ']) {
    throwsCode(() => createProfileDomain({
      expectedProject: 'qa_project',
      expectedIssuer: badExpected,
      expectedAudience: 'qa_project',
      clock: () => now,
    }), 'INVALID_OPTIONS');
  }
});


// --- M01-A-HOTFIX-02 regressions ---

test('M01A-HOTFIX02 audit hook fails closed on false, broken thenable and failure', async () => {
  const owner = claim('qa_uid_a');
  const prior = structuredClone(profileRow);
  const policy = ({ actor, purpose }) => (
    actor.role === 'moderator' && actor.scope === 'profile-review' && purpose === 'qa_case' ? ['username'] : null
  );
  const staff = claim('qa_staff', 'moderator', { scope: 'profile-review' });

  const brokenThenable = {};
  Object.defineProperty(brokenThenable, 'then', {
    get() { throw new Error('broken then accessor'); },
  });
  const failingValues = [
    false, undefined, null, 0, '', 'ok', 1, {}, [],
    Promise.resolve(), { then() { throw new Error('then throws'); } },
    { then() {} }, brokenThenable,
  ];
  for (const value of failingValues) {
    const patchDomain = makeDomain({ auditHook: () => value });
    throwsCode(() => patchDomain.applyProfilePatch(owner, prior, {
      version: 7,
      changes: { username: 'qa_denied' },
    }), 'AUDIT_FAILED');
    assert.deepEqual(prior, structuredClone(profileRow));
    const staffDomain = makeDomain({ staffAccessPolicy: policy, auditHook: () => value });
    throwsCode(() => staffDomain.getPrivateProfile(staff, profileRow, { purpose: 'qa_case', blockIndex: noBlocks }), 'AUDIT_FAILED');
  }
  const throwingAudit = makeDomain({ auditHook: () => { throw new Error('audit down'); } });
  throwsCode(() => throwingAudit.applyProfilePatch(owner, prior, {
    version: 7,
    changes: { username: 'qa_denied' },
  }), 'AUDIT_FAILED');
  assert.deepEqual(prior, structuredClone(profileRow));

  const confirmed = makeDomain({ auditHook: () => true });
  assert.equal(confirmed.applyProfilePatch(owner, prior, {
    version: 7,
    changes: { username: 'qa_confirmed' },
  }).username, 'qa_confirmed');
});

test('M01A-HOTFIX02 non-empty committed store holds migration until verifiable', () => {
  const shapes = [
    new Map([['existing', { uid: 'qa_uid_a', coins: 1 }]]),
    new Map([['qa_legacy_a', 'qa_uid_a']]),
    new Map([['qa_uid_a', 'qa_legacy_a']]),
    new Map([['opaque', null]]),
  ];
  for (const committed of shapes) {
    const before = structuredClone(committed);
    for (const args of [
      [sources, records, committed],
      [[...sources].reverse(), [...records].reverse(), committed],
    ]) {
      const out = planUidMapping(...args);
      assert.equal(out.status, 'quarantine');
      assert.ok(out.refs.includes('committed-unverified'));
      assert.deepEqual(out.committed, before);
      assert.deepEqual(committed, before);
      assert.notEqual(out.committed, committed);
    }
  }
  // Empty committed store has no unverified state and no conflicts -> safe ready.
  const empty = new Map();
  const ready = planUidMapping(sources, records, empty);
  assert.equal(ready.status, 'ready-for-reconciliation');
  assert.deepEqual(ready.committed, empty);
  assert.notEqual(ready.committed, empty);
  // Even with an independently conflicting mapping, quarantine remains fail-closed.
  const conflicting = new Map([['existing', { uid: 'qa_uid_a', coins: 1 }]]);
  const both = planUidMapping(
    [...sources, { sourceId: 'qa_legacy_c', uid: 'qa_uid_a' }],
    records,
    conflicting,
  );
  assert.equal(both.status, 'quarantine');
  assert.ok(both.refs.includes('qa_uid_a'));
  assert.ok(both.refs.includes('committed-unverified'));
});
