'use strict';

const { types: { isPromise, isProxy } } = require('node:util');
const { createBlockIndex, ProfileError } = require('../profile/profile-domain.cjs');
const { createSecurityDomain } = require('../security/security-domain.cjs');

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const PROOF = /^[A-Za-z0-9._~-]{1,4096}$/;
const PUBLIC_PATH = /^\/v1\/profiles\/([A-Za-z0-9_-]{1,64})$/;
const ROLES = new Set(['player', 'moderator', 'admin', 'admin-primary']);
const HEADERS = Object.freeze({ 'Cache-Control': 'no-store' });
const PORTS = [
  'isAvailable', 'clock', 'verifySessionProof', 'readRoleAssignment',
  'readProfileByUid', 'readProfileByPublicId', 'readBlocksFor', 'auditHook',
];

class GatewayError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function plain(value) {
  if (!value || typeof value !== 'object' || isProxy(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function record(value, keys, exact = false) {
  if (!plain(value) || 'then' in value) return null;
  if (exact && Reflect.ownKeys(value).length !== keys.length) return null;
  const copy = {};
  for (const key of keys) {
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (exact && !property) return null;
    if (property && !Object.hasOwn(property, 'value')) return null;
    copy[key] = property?.value;
  }
  return copy;
}

function identifier(value) {
  return typeof value === 'string' && ID.test(value);
}

function response(status, key, value) {
  return Object.freeze({ status, headers: HEADERS, body: Object.freeze({ [key]: value }) });
}

function failure(status, code) {
  return response(status, 'code', code);
}

function classify(error) {
  if (error instanceof GatewayError) {
    if (error.code === 'PROFILE_UNAVAILABLE') return failure(404, error.code);
    return failure(503, error.code);
  }
  if (error instanceof ProfileError) {
    if (error.code === 'INVALID_SESSION') return failure(401, 'INVALID_SESSION');
    if (error.code === 'FORBIDDEN') return failure(403, 'FORBIDDEN');
    if (error.code === 'PROFILE_UNAVAILABLE') return failure(404, 'PROFILE_UNAVAILABLE');
  }
  return failure(503, 'GATEWAY_UNAVAILABLE');
}

function readProfileSnapshot(value, mode) {
  const keys = mode === 'private' ? ['firebaseUid', 'email', 'balance'] :
    ['firebaseUid', 'publicId', 'username', 'avatar', 'frame', 'title', 'level', 'visibility', 'rank', 'stats', 'records'];
  const row = record(value, keys);
  if (!row || !identifier(row.firebaseUid)) throw new GatewayError('GATEWAY_UNAVAILABLE');
  if (mode === 'public') {
    row.visibility = record(row.visibility, ['rank', 'stats', 'records'], true);
    if (!row.visibility) throw new GatewayError('GATEWAY_UNAVAILABLE');
    if (row.visibility.stats === true) row.stats = record(row.stats, ['wins']);
    if (row.visibility.records === true) row.records = record(row.records, ['bestScore']);
  }
  return row;
}

function readBlockIndex(value, left, right) {
  if (isProxy(value) || !Array.isArray(value) || value.length > 4096) {
    throw new GatewayError('GATEWAY_UNAVAILABLE');
  }
  const relations = [];
  for (let i = 0; i < value.length; i += 1) {
    const property = Object.getOwnPropertyDescriptor(value, i);
    const edge = property && Object.hasOwn(property, 'value') &&
      record(property.value, ['blockerUid', 'blockedUid'], true);
    if (!edge || !identifier(edge.blockerUid) || !identifier(edge.blockedUid) ||
        !((edge.blockerUid === left && edge.blockedUid === right) ||
          (edge.blockerUid === right && edge.blockedUid === left))) {
      throw new GatewayError('GATEWAY_UNAVAILABLE');
    }
    relations.push(edge);
  }
  return createBlockIndex(relations);
}

function createGateway({ expectedProject, expectedIssuer, expectedAudience, ports } = {}) {
  const configured = record(ports, PORTS);
  const complete = configured && PORTS.every(name => typeof configured[name] === 'function');

  function handle(request) {
    const input = record(request, ['method', 'path', 'proof'], true);
    if (!input || typeof input.method !== 'string' || typeof input.path !== 'string' ||
        input.method.length > 8 || input.path.length > 96) return failure(400, 'INVALID_REQUEST');
    const isSelf = input.path === '/v1/me';
    const match = PUBLIC_PATH.exec(input.path);
    if (input.method !== 'GET' || (!isSelf && !match)) return failure(403, 'FORBIDDEN');
    if (typeof input.proof !== 'string' || !PROOF.test(input.proof)) return failure(401, 'INVALID_SESSION');
    if (!complete) return failure(503, 'GATEWAY_UNAVAILABLE');

    // A fresh health/identity/directory decision is required for each request.
    // Keep failure state local to this call because M01/M11 mask port errors.
    let portFailure;
    function call(name, args, code = 'GATEWAY_UNAVAILABLE') {
      try {
        const result = Reflect.apply(configured[name], undefined, args);
        if (isPromise(result)) {
          Promise.prototype.then.call(result, undefined, () => {});
          throw new GatewayError(code);
        }
        return result;
      } catch {
        portFailure = code;
        throw new GatewayError(code);
      }
    }

    function requireAvailable() {
      if (call('isAvailable', []) !== true) throw new GatewayError('GATEWAY_UNAVAILABLE');
    }

    try {
      requireAvailable();
      const security = createSecurityDomain({
        expectedProject, expectedIssuer, expectedAudience,
        clock: () => call('clock', []),
        verifySessionProof: (proof, context) => call('verifySessionProof', [proof, context]),
        readRoleAssignment(uid, context) {
          const current = record(call('readRoleAssignment', [uid, context]), ['uid', 'project', 'role']);
          if (current?.uid !== uid || current.project !== expectedProject || !ROLES.has(current.role)) {
            portFailure = 'GATEWAY_UNAVAILABLE';
            throw new GatewayError(portFailure);
          }
          return current;
        },
        auditHook: event => call('auditHook', [event], 'AUDIT_FAILED'),
      });
      const mode = isSelf ? 'private' : 'public';
      let audit;
      const dto = security.createProfiles().readGatewayProfile(input.proof, mode, actor => {
        const key = isSelf ? actor.uid : match[1];
        const row = call(isSelf ? 'readProfileByUid' : 'readProfileByPublicId', [key]);
        if (row === null) throw new GatewayError('PROFILE_UNAVAILABLE');
        const snapshot = readProfileSnapshot(row, mode);
        if ((isSelf ? snapshot.firebaseUid : snapshot.publicId) !== key) {
          throw new GatewayError('GATEWAY_UNAVAILABLE');
        }
        const context = isSelf ? undefined : {
          blockIndex: readBlockIndex(call('readBlocksFor', [actor.uid, snapshot.firebaseUid]), actor.uid, snapshot.firebaseUid),
        };
        audit = Object.freeze({
          action: isSelf ? 'profile-private-read' : 'profile-public-read',
          actorUid: actor.uid,
          ...(isSelf ? {} : { targetPublicId: key }),
        });
        return { row: snapshot, context };
      });
      requireAvailable();
      if (call('auditHook', [audit], 'AUDIT_FAILED') !== true) throw new GatewayError('AUDIT_FAILED');
      return response(200, 'data', dto);
    } catch (error) {
      return portFailure ? failure(503, portFailure) : classify(error);
    }
  }

  return Object.freeze({ handle });
}

module.exports = { createGateway };
