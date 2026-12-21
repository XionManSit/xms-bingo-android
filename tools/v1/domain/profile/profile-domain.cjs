'use strict';

// M01-A pure profile domain. No I/O, no network, no runtime wiring.
// Session verification is an injected interface; this module only enforces
// the normalized claim contract and profile domain rules.

const IDENTIFIER = /^[A-Za-z0-9_-]{1,64}$/;
const ROLES = Object.freeze(['player', 'moderator', 'admin']);
const ROLE_SET = new Set(ROLES);
const VISIBILITY_KEYS = Object.freeze(['rank', 'stats', 'records']);
const ALLOWED_PATCH_FIELDS = Object.freeze(['username', 'avatar', 'frame', 'title', 'visibility']);
const STRING_PATCH_FIELDS = new Set(['username', 'avatar', 'frame', 'title']);
const STAFF_SAFE_FIELDS = new Set(['publicId', 'username', 'avatar', 'frame', 'title']);
const ADMIN_REAUTH_MAX_AGE_SECONDS = 300;

class ProfileError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ProfileError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new ProfileError(code, message);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function isIdentifier(value) {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function isLevel(value) {
  return Number.isSafeInteger(value) && value >= 1 && value <= 100;
}

function isEmail(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 254;
}

function own(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function validateVisibility(value, requireAll) {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value);
  if (keys.length === 0) return false;
  if (keys.some(key => !VISIBILITY_KEYS.includes(key))) return false;
  if (keys.some(key => typeof value[key] !== 'boolean')) return false;
  if (requireAll && VISIBILITY_KEYS.some(key => !own(value, key))) return false;
  return true;
}

function createBlockIndex(relations) {
  if (!Array.isArray(relations)) fail('MALFORMED_BLOCKS', 'malformed block relations');
  const pairs = new Set();
  for (const relation of relations) {
    if (!isPlainObject(relation) || !isIdentifier(relation.blockerUid) ||
        !isIdentifier(relation.blockedUid) || relation.blockerUid === relation.blockedUid) {
      fail('MALFORMED_BLOCKS', 'malformed block relations');
    }
    pairs.add(relation.blockerUid + '/' + relation.blockedUid);
  }
  return Object.freeze({
    has(left, right) {
      if (!isIdentifier(left) || !isIdentifier(right)) fail('MALFORMED_BLOCKS', 'malformed block relation lookup');
      return pairs.has(left + '/' + right) || pairs.has(right + '/' + left);
    },
  });
}

function checkBlocked(blockIndex, actorUid, targetUid) {
  if (blockIndex === undefined || blockIndex === null) return false;
  if (typeof blockIndex.has !== 'function') fail('MALFORMED_BLOCKS', 'malformed block index');
  return blockIndex.has(actorUid, targetUid) === true;
}

function cloneCommitted(committed) {
  if (!(committed instanceof Map)) fail('INVALID_MAPPING', 'committed store must be a Map');
  try {
    return structuredClone(committed);
  } catch {
    fail('INVALID_MAPPING', 'committed store is not cloneable');
  }
}

function planUidMapping(mappings, incoming, committed = new Map()) {
  if (!(committed instanceof Map)) fail('INVALID_MAPPING', 'committed store must be a Map');
  const quarantine = new Set();
  const bySource = new Map();
  const byUid = new Map();

  if (!Array.isArray(mappings)) {
    quarantine.add('invalid-mapping');
  } else {
    for (const mapping of mappings) {
      if (!isPlainObject(mapping) || !isIdentifier(mapping.uid) || !isIdentifier(mapping.sourceId)) {
        quarantine.add('invalid-mapping');
        continue;
      }
      if (bySource.has(mapping.sourceId)) {
        quarantine.add(mapping.sourceId);
        quarantine.add(bySource.get(mapping.sourceId));
        quarantine.add(mapping.uid);
      } else {
        bySource.set(mapping.sourceId, mapping.uid);
      }
      if (byUid.has(mapping.uid) && byUid.get(mapping.uid) !== mapping.sourceId) {
        quarantine.add(mapping.uid);
        quarantine.add(mapping.sourceId);
        quarantine.add(byUid.get(mapping.uid));
      } else if (!byUid.has(mapping.uid)) {
        byUid.set(mapping.uid, mapping.sourceId);
      }
    }
  }

  if (!Array.isArray(incoming)) {
    quarantine.add('unmapped-record');
  } else {
    for (const row of incoming) {
      if (!isPlainObject(row) || !isIdentifier(row.uid) || !isIdentifier(row.sourceId) ||
          !bySource.has(row.sourceId) || bySource.get(row.sourceId) !== row.uid) {
        quarantine.add('unmapped-record');
      }
    }
  }

  if (quarantine.size > 0) {
    return {
      status: 'quarantine',
      refs: [...quarantine].sort(),
      committed: cloneCommitted(committed),
    };
  }
  return {
    status: 'ready-for-reconciliation',
    refs: [],
    committed: cloneCommitted(committed),
  };
}

function createProfileDomain(options = {}) {
  if (!isPlainObject(options)) fail('INVALID_OPTIONS', 'invalid domain options');
  const {
    expectedProject,
    expectedIssuer,
    expectedAudience,
    sessionVerifier,
    auditHook,
    staffAccessPolicy,
    clock = () => 0,
  } = options;

  if (!isIdentifier(expectedProject) || !isIdentifier(expectedIssuer) || !isIdentifier(expectedAudience)) {
    fail('INVALID_OPTIONS', 'expected session boundary is required');
  }
  if (sessionVerifier !== undefined && typeof sessionVerifier !== 'function') {
    fail('INVALID_OPTIONS', 'session verifier must be a function');
  }
  if (auditHook !== undefined && typeof auditHook !== 'function') {
    fail('INVALID_OPTIONS', 'audit hook must be a function');
  }
  if (staffAccessPolicy !== undefined && typeof staffAccessPolicy !== 'function') {
    fail('INVALID_OPTIONS', 'staff policy must be a function');
  }
  if (typeof clock !== 'function') fail('INVALID_OPTIONS', 'clock must be a function');

  function readNow() {
    let value;
    try {
      value = clock();
    } catch {
      fail('SESSION_UNAVAILABLE', 'clock unavailable');
    }
    if (!Number.isSafeInteger(value) || value < 0) fail('SESSION_UNAVAILABLE', 'clock invalid');
    return value;
  }

  function normalizeActor(raw, now) {
    if (!isPlainObject(raw) || !isIdentifier(raw.uid)) fail('INVALID_SESSION', 'session invalid');
    if (raw.project !== expectedProject || raw.issuer !== expectedIssuer || raw.audience !== expectedAudience) {
      fail('INVALID_SESSION', 'session invalid');
    }
    if (raw.active !== true || raw.revoked !== false || raw.disabled !== false) {
      fail('INVALID_SESSION', 'session invalid');
    }
    if (!ROLE_SET.has(raw.role)) fail('INVALID_SESSION', 'session invalid');
    const expires = raw.expiresAt !== undefined ? raw.expiresAt : raw.expires;
    if (raw.expiresAt !== undefined && raw.expires !== undefined && raw.expiresAt !== raw.expires) {
      fail('INVALID_SESSION', 'session invalid');
    }
    if (!isNonNegativeInteger(expires) || expires <= now) fail('INVALID_SESSION', 'session invalid');
    if (!isNonNegativeInteger(raw.authTime) || raw.authTime > now) fail('INVALID_SESSION', 'session invalid');
    if (raw.scope !== undefined && !isIdentifier(raw.scope)) fail('INVALID_SESSION', 'session invalid');
    return Object.freeze({
      uid: raw.uid,
      role: raw.role,
      scope: raw.scope === undefined ? null : raw.scope,
      authTime: raw.authTime,
      expiresAt: expires,
    });
  }

  function verifySession(claim) {
    if (typeof sessionVerifier !== 'function') fail('SESSION_UNAVAILABLE', 'session verifier unavailable');
    const now = readNow();
    let verified;
    try {
      verified = sessionVerifier(claim, Object.freeze({
        expectedProject,
        expectedIssuer,
        expectedAudience,
        now,
      }));
    } catch (error) {
      if (error instanceof ProfileError) throw error;
      fail('INVALID_SESSION', 'session invalid');
    }
    const actor = normalizeActor(verified, now);
    return { actor, now };
  }

  function publicForActor(actor, row, context = {}) {
    if (!isPlainObject(row) || !isIdentifier(row.firebaseUid)) fail('MALFORMED_PROFILE', 'malformed profile');
    if (checkBlocked(context.blockIndex, actor.uid, row.firebaseUid)) {
      fail('PROFILE_UNAVAILABLE', 'profile unavailable');
    }
    for (const key of ['publicId', 'username', 'avatar', 'frame', 'title']) {
      if (!isIdentifier(row[key])) fail('MALFORMED_PROFILE', 'malformed profile');
    }
    if (!isLevel(row.level)) fail('MALFORMED_PROFILE', 'malformed profile');
    if (!validateVisibility(row.visibility, true)) fail('MALFORMED_PROFILE', 'malformed profile');

    const dto = {
      publicId: row.publicId,
      username: row.username,
      avatar: row.avatar,
      frame: row.frame,
      title: row.title,
      level: row.level,
    };
    if (row.visibility.rank) {
      if (!isNonNegativeInteger(row.rank)) fail('MALFORMED_PROFILE', 'malformed profile');
      dto.rank = row.rank;
    }
    if (row.visibility.stats) {
      if (!isPlainObject(row.stats) || !isNonNegativeInteger(row.stats.wins)) {
        fail('MALFORMED_PROFILE', 'malformed profile');
      }
      dto.stats = { wins: row.stats.wins };
    }
    if (row.visibility.records) {
      if (!isPlainObject(row.records) || !isNonNegativeInteger(row.records.bestScore)) {
        fail('MALFORMED_PROFILE', 'malformed profile');
      }
      dto.records = { bestScore: row.records.bestScore };
    }
    return dto;
  }

  function getPublicProfile(claim, row, context = {}) {
    const { actor } = verifySession(claim);
    return publicForActor(actor, row, context);
  }

  function listPublicProfiles(claim, rows, context = {}) {
    const { actor } = verifySession(claim);
    if (!Array.isArray(rows)) fail('MALFORMED_PROFILE', 'malformed profile list');
    const visible = [];
    for (const row of rows) {
      try {
        visible.push(publicForActor(actor, row, context));
      } catch (error) {
        if (error instanceof ProfileError && error.code === 'PROFILE_UNAVAILABLE') continue;
        throw error;
      }
    }
    return visible;
  }

  function privateForActor(actor, row, context, now) {
    if (!isPlainObject(row) || !isIdentifier(row.firebaseUid) || !isEmail(row.email) ||
        !isNonNegativeInteger(row.balance)) {
      fail('MALFORMED_PROFILE', 'malformed profile');
    }
    if (actor.uid === row.firebaseUid) return { email: row.email, balance: row.balance };

    // Staff access is denied by default. A narrow policy must be injected
    // explicitly and cannot return private fields; every approved read is audited.
    if (typeof staffAccessPolicy !== 'function') fail('FORBIDDEN', 'private profile forbidden');
    if (actor.role !== 'moderator' && actor.role !== 'admin') fail('FORBIDDEN', 'private profile forbidden');
    const purpose = context && context.purpose;
    if (!isIdentifier(purpose)) fail('FORBIDDEN', 'private profile forbidden');
    if (!isIdentifier(row.publicId)) fail('MALFORMED_PROFILE', 'malformed profile');

    let fields;
    try {
      fields = staffAccessPolicy(Object.freeze({
        actor,
        targetUid: row.firebaseUid,
        targetPublicId: row.publicId,
        purpose,
        now,
      }));
    } catch {
      fail('FORBIDDEN', 'private profile forbidden');
    }
    if (!Array.isArray(fields) || fields.length === 0 ||
        fields.some(field => typeof field !== 'string' || !STAFF_SAFE_FIELDS.has(field)) ||
        new Set(fields).size !== fields.length) {
      fail('FORBIDDEN', 'private profile forbidden');
    }
    const safeFields = [...fields].sort();
    if (typeof auditHook !== 'function') fail('AUDIT_UNAVAILABLE', 'audit hook required');
    try {
      auditHook(Object.freeze({
        actorUid: actor.uid,
        targetPublicId: row.publicId,
        purpose,
        action: 'private-profile-review',
        fields: Object.freeze(safeFields),
      }));
    } catch {
      fail('AUDIT_FAILED', 'audit hook failed');
    }
    const dto = {};
    for (const field of safeFields) {
      if (!isIdentifier(row[field])) fail('MALFORMED_PROFILE', 'malformed profile');
      dto[field] = row[field];
    }
    return dto;
  }

  function getPrivateProfile(claim, row, context = {}) {
    const { actor, now } = verifySession(claim);
    return privateForActor(actor, row, context, now);
  }

  function patchForActor(actor, row, input, now) {
    if (!isPlainObject(row) || !isIdentifier(row.firebaseUid) || !isNonNegativeInteger(row.version)) {
      fail('MALFORMED_PROFILE', 'malformed profile');
    }
    if (actor.uid !== row.firebaseUid) fail('FORBIDDEN', 'profile owner required');
    if (!isPlainObject(input)) fail('INVALID_PATCH', 'invalid patch');
    const inputKeys = Object.keys(input);
    if (inputKeys.length !== 2 || !own(input, 'version') || !own(input, 'changes') ||
        !isNonNegativeInteger(input.version) || !isPlainObject(input.changes)) {
      fail('INVALID_PATCH', 'invalid patch');
    }
    if (input.version !== row.version) fail('VERSION_CONFLICT', 'version conflict');

    const entries = Object.entries(input.changes);
    if (entries.length === 0) fail('INVALID_PATCH', 'invalid patch');
    const validated = {};
    for (const [field, value] of entries) {
      if (!ALLOWED_PATCH_FIELDS.includes(field)) fail('INVALID_PATCH', 'invalid patch');
      if (field === 'visibility') {
        if (!validateVisibility(value, false)) fail('INVALID_PATCH', 'invalid patch');
        validated.visibility = value;
      } else if (STRING_PATCH_FIELDS.has(field)) {
        if (!isIdentifier(value)) fail('INVALID_PATCH', 'invalid patch');
        validated[field] = value;
      } else {
        fail('INVALID_PATCH', 'invalid patch');
      }
    }

    const next = structuredClone(row);
    for (const [field, value] of Object.entries(validated)) {
      if (field === 'visibility') {
        if (!validateVisibility(row.visibility, true)) fail('MALFORMED_PROFILE', 'malformed profile');
        next.visibility = { ...row.visibility, ...value };
        if (!validateVisibility(next.visibility, true)) fail('INVALID_PATCH', 'invalid patch');
      } else {
        next[field] = value;
      }
    }
    next.version = row.version + 1;

    if (typeof auditHook === 'function') {
      try {
        auditHook(Object.freeze({
          actorUid: actor.uid,
          targetPublicId: isIdentifier(row.publicId) ? row.publicId : null,
          action: 'profile-patch',
          fields: Object.freeze(Object.keys(validated).sort()),
          versionFrom: row.version,
          versionTo: next.version,
        }));
      } catch {
        fail('AUDIT_FAILED', 'audit hook failed');
      }
    }
    return next;
  }

  function applyProfilePatch(claim, row, input) {
    const { actor, now } = verifySession(claim);
    return patchForActor(actor, row, input, now);
  }

  function requireFreshAdmin(claim) {
    const { actor, now } = verifySession(claim);
    if (actor.role !== 'admin' || now - actor.authTime > ADMIN_REAUTH_MAX_AGE_SECONDS) {
      fail('REAUTH_REQUIRED', 'admin/reauth required');
    }
    return actor;
  }

  return Object.freeze({
    verifySession: claim => verifySession(claim).actor,
    requireFreshAdmin,
    getPublicProfile,
    listPublicProfiles,
    getPrivateProfile,
    applyProfilePatch,
  });
}

module.exports = {
  ProfileError,
  ALLOWED_PATCH_FIELDS,
  ADMIN_REAUTH_MAX_AGE_SECONDS,
  createBlockIndex,
  createProfileDomain,
  planUidMapping,
  quarantineUidConflicts: planUidMapping,
};
