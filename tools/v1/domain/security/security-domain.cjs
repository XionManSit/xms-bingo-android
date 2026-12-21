'use strict';

const { types: { isPromise, isProxy } } = require('node:util');
const { createProfileDomain } = require('../profile/profile-domain.cjs');
const { createLedgerDomain } = require('../ledger/ledger-domain.cjs');

const IDENTIFIER = /^[A-Za-z0-9_-]{1,64}$/;
const ROLES = new Set(['player', 'moderator', 'admin', 'admin-primary']);
const SENSITIVE = new Set(['coin-grant', 'admin-self-grant', 'exp-award', 'coin-return-receive', 'rtp-global-config']);
const REAUTH_SECONDS = 300;

class SecurityError extends Error {
  constructor(code) {
    super(code);
    this.name = 'SecurityError';
    this.code = code;
  }
}

function deny(code) {
  throw new SecurityError(code);
}

function identifier(value) {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

function seconds(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function boundaryValue(value) {
  const prefix = 'https://securetoken.google.com/';
  return identifier(value) || (typeof value === 'string' && value.startsWith(prefix) &&
    identifier(value.slice(prefix.length)));
}

function synchronous(port, args, code) {
  try {
    const result = port(...args);
    if (isPromise(result)) {
      // A broken async port must fail now without leaving an unhandled rejection.
      Promise.prototype.then.call(result, undefined, () => {});
      deny(code);
    }
    return result;
  } catch {
    deny(code);
  }
}

// Read trusted snapshots without invoking property accessors or proxy traps.
function snapshot(raw, keys, code) {
  if (!raw || typeof raw !== 'object' || isProxy(raw) ||
      (Object.getPrototypeOf(raw) !== Object.prototype && Object.getPrototypeOf(raw) !== null) ||
      'then' in raw) deny(code);
  const result = Object.create(null);
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    if (field && !Object.hasOwn(field, 'value')) deny(code);
    result[key] = field?.value;
  }
  return result;
}

function createSessionAuthority({
  expectedProject, expectedIssuer, expectedAudience, clock, verifySessionProof, readRoleAssignment,
} = {}) {
  if (!identifier(expectedProject) || !boundaryValue(expectedIssuer) || !boundaryValue(expectedAudience) ||
      [clock, verifySessionProof, readRoleAssignment].some(port => typeof port !== 'function')) {
    deny('INVALID_OPTIONS');
  }
  const boundary = Object.freeze({ expectedProject, expectedIssuer, expectedAudience });

  function readClock() {
    const now = synchronous(clock, [], 'SESSION_UNAVAILABLE');
    if (!seconds(now)) deny('SESSION_UNAVAILABLE');
    return now;
  }

  function verifiedSession(raw, ctx) {
    const session = snapshot(raw, [
      'uid', 'project', 'issuer', 'audience', 'signatureValid', 'active', 'revoked', 'disabled',
      'expires', 'expiresAt', 'authTime', 'sessionId',
    ], 'INVALID_SESSION');
    const expiresAt = session.expiresAt === undefined ? session.expires : session.expiresAt;
    if (!identifier(session.uid) || session.project !== expectedProject || session.issuer !== expectedIssuer ||
        session.audience !== expectedAudience || session.signatureValid !== true ||
        session.active !== true || session.revoked !== false || session.disabled !== false ||
        !seconds(expiresAt) || expiresAt <= ctx.now ||
        (session.expires !== undefined && session.expires !== expiresAt) ||
        !seconds(session.authTime) || session.authTime > ctx.now ||
        (session.sessionId !== undefined && !identifier(session.sessionId))) deny('INVALID_SESSION');
    const role = snapshot(synchronous(readRoleAssignment, [session.uid, ctx], 'ROLE_UNAVAILABLE'),
      ['uid', 'project', 'role'], 'ROLE_UNAVAILABLE');
    if (role.uid !== session.uid || role.project !== expectedProject || !ROLES.has(role.role)) {
      deny('ROLE_UNAVAILABLE');
    }
    return Object.freeze({ ...session, expiresAt, role: role.role });
  }

  function sessionVerifier(proof, { now }) {
    if (!seconds(now)) deny('SESSION_UNAVAILABLE');
    const ctx = Object.freeze({ ...boundary, now });
    return verifiedSession(synchronous(verifySessionProof, [proof, ctx], 'INVALID_SESSION'), ctx);
  }

  return Object.freeze({
    boundary, readClock, verifiedSession, sessionVerifier,
    authenticate: proof => sessionVerifier(proof, { now: readClock() }),
  });
}

function createSecurityDomain({
  expectedProject, expectedIssuer, expectedAudience, clock, verifySessionProof,
  readRoleAssignment, readRecipientSession, verifyGlobalRtpVersion, auditHook,
} = {}) {
  if (typeof auditHook !== 'function' ||
      (readRecipientSession !== undefined && typeof readRecipientSession !== 'function') ||
      (verifyGlobalRtpVersion !== undefined && typeof verifyGlobalRtpVersion !== 'function')) {
    deny('INVALID_OPTIONS');
  }
  const { boundary, readClock, verifiedSession, sessionVerifier } = createSessionAuthority({
    expectedProject, expectedIssuer, expectedAudience, clock, verifySessionProof, readRoleAssignment,
  });

  function permits(actor, action, now) {
    if (action === 'coin-return') return actor.role === 'player';
    return SENSITIVE.has(action) && actor.role === 'admin-primary' &&
      now - actor.authTime <= REAUTH_SECONDS;
  }

  function acknowledge(event) {
    if (synchronous(auditHook, [Object.freeze(event)], 'AUDIT_FAILED') !== true) deny('AUDIT_FAILED');
    return true;
  }

  function adminAuthorizer(uid, { now }) {
    if (!readRecipientSession) return false;
    const ctx = Object.freeze({ ...boundary, now });
    const raw = synchronous(readRecipientSession, [uid, ctx], 'ADMIN_AUTH_FAILED');
    if (raw === null || raw === undefined) return false;
    const recipient = verifiedSession(raw, ctx);
    return recipient.uid === uid && permits(recipient, 'coin-return-receive', now);
  }

  function createLedger(config) {
    return createLedgerDomain({
      ...boundary,
      clock: readClock,
      sessionVerifier,
      adminAuthorizer,
      operationAuthorizer: (actor, { action, now }) => permits(actor, action, now),
      auditHook: ({ action, actorUid, targetUid }) => acknowledge({ action, actorUid, targetUid }),
      config,
    });
  }

  function createProfiles() {
    const profiles = createProfileDomain({
      ...boundary,
      clock: readClock,
      sessionVerifier(proof, ctx) {
        const session = sessionVerifier(proof, ctx);
        const role = session.role === 'admin-primary' ? 'admin' : session.role;
        return Object.freeze({ ...session, role });
      },
      auditHook: ({ action, actorUid, targetPublicId }) => acknowledge({ action, actorUid, targetPublicId }),
    });
    // The M01-A patch returns internal state. Export only a safe update receipt.
    return Object.freeze({
      getPublicProfile: profiles.getPublicProfile,
      listPublicProfiles: profiles.listPublicProfiles,
      getPrivateProfile: profiles.getPrivateProfile,
      readGatewayProfile: profiles.readGatewayProfile,
      applyProfilePatch(proof, row, input) {
        const updated = profiles.applyProfilePatch(proof, row, input);
        return Object.freeze({ version: updated.version });
      },
    });
  }

  function authorizeGlobalRtpChange(proof, version) {
    const now = readClock();
    const actor = sessionVerifier(proof, { now });
    const action = 'rtp-global-config';
    if (actor.role !== 'admin-primary') deny('FORBIDDEN');
    if (!permits(actor, action, now)) deny('REAUTH_REQUIRED');
    if (!identifier(version) || !verifyGlobalRtpVersion || synchronous(verifyGlobalRtpVersion,
      [version, Object.freeze({ ...boundary, now })], 'INVALID_RTP_VERSION') !== true) {
      deny('INVALID_RTP_VERSION');
    }
    acknowledge({ action, actorUid: actor.uid, version });
    return Object.freeze({ action, version });
  }

  return Object.freeze({ createLedger, createProfiles, authorizeGlobalRtpChange });
}

module.exports = { createSecurityDomain, createSessionAuthority, SecurityError };
