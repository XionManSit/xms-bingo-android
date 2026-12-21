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
  const dto = domain.getPublicProfile(viewer, profileRow);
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
  assert.deepEqual(domain.getPublicProfile(viewer, hidden), {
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
      throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, [key]: bad }), 'MALFORMED_PROFILE');
    }
  }
  for (const level of [0, 101, '4']) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, level }), 'MALFORMED_PROFILE');
  }
  for (const visibility of [null, [], {}, 'true', true, { rank: true, stats: true },
    { rank: 1, stats: true, records: false }, { rank: true, stats: true, records: false, extra: true }]) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, visibility }), 'MALFORMED_PROFILE');
  }
  for (const stats of [null, [], {}, '2', { wins: '2' }, { wins: { deviceId: 'qa_secret' } }, { wins: -1 }]) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...profileRow, stats }), 'MALFORMED_PROFILE');
  }
  const visible = { ...profileRow, visibility: { rank: true, stats: true, records: true } };
  for (const badRecords of [null, [], {}, '8', { bestScore: { token: 'qa_secret' } }, { bestScore: 1.5 }]) {
    throwsCode(() => domain.getPublicProfile(viewer, { ...visible, records: badRecords }), 'MALFORMED_PROFILE');
  }
  assert.deepEqual(domain.getPublicProfile(viewer, visible).records, { bestScore: 8 });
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
  assert.equal(domain.getPublicProfile(claim('qa_uid_b'), profileRow).publicId, profile.publicId);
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
  const domain = makeDomain({ staffAccessPolicy: policy, auditHook: event => audit.push(event) });
  const staff = claim('qa_staff', 'moderator', { scope: 'profile-review' });

  assert.deepEqual(domain.getPrivateProfile(staff, profileRow, { purpose: 'qa_case' }), { username: profile.username });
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

  const widePolicy = makeDomain({ staffAccessPolicy: () => ['email'], auditHook: () => {} });
  throwsCode(() => widePolicy.getPrivateProfile(staff, profileRow, { purpose: 'qa_case' }), 'FORBIDDEN');

  const noAudit = makeDomain({ staffAccessPolicy: policy });
  throwsCode(() => noAudit.getPrivateProfile(staff, profileRow, { purpose: 'qa_case' }), 'AUDIT_UNAVAILABLE');

  const brokenAudit = makeDomain({
    staffAccessPolicy: policy,
    auditHook: () => { throw new Error('audit offline'); },
  });
  throwsCode(() => brokenAudit.getPrivateProfile(staff, profileRow, { purpose: 'qa_case' }), 'AUDIT_FAILED');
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
  assert.equal(domain.listPublicProfiles(viewer, [profileRow]).length, 1);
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
  const domain = makeDomain({ auditHook: event => audit.push(event) });
  const owner = claim('qa_uid_a');
  const viewer = claim('qa_uid_b');
  const first = domain.applyProfilePatch(owner, profileRow, {
    version: 7,
    changes: { visibility: { stats: false } },
  });
  assert.deepEqual(first.visibility, { rank: true, stats: false, records: false });
  assert.equal(first.version, 8);
  assert.ok(!('stats' in domain.getPublicProfile(viewer, first)));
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
  assert.deepEqual(domain.getPublicProfile(viewer, second).records, { bestScore: 8 });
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
  assert.equal(planUidMapping(sources, records, committed).status, 'ready-for-reconciliation');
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
