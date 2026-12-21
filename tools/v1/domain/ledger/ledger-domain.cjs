'use strict';

// M05-A pure ledger/coin/EXP domain. No I/O, network, storage or runtime wiring.
// Limits are never defaulted: maxCoins/maxExp and a trusted clock must be explicit.

const IDENTIFIER = /^[A-Za-z0-9_-]{1,64}$/;
const ROLES = Object.freeze(['player', 'admin']);
const ROLE_SET = new Set(ROLES);
const FIREBASE_ISSUER_PREFIX = 'https://securetoken.google.com/';
const ADMIN_REAUTH_MAX_AGE_SECONDS = 300;
const UNITS = Object.freeze(['coin', 'exp']);

class LedgerError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'LedgerError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new LedgerError(code, message);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function isIdentifier(value) {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

function isSafeInteger(value) {
  return Number.isSafeInteger(value);
}

function isPositiveAmount(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function own(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isBoundaryValue(value) {
  if (isIdentifier(value)) return true;
  if (typeof value !== 'string' || !value.startsWith(FIREBASE_ISSUER_PREFIX)) return false;
  return isIdentifier(value.slice(FIREBASE_ISSUER_PREFIX.length));
}

function exactKeys(object, keys) {
  if (!isPlainObject(object)) return false;
  const actual = Object.keys(object);
  return actual.length === keys.length && keys.every(key => own(object, key)) &&
    actual.every(key => keys.includes(key));
}

function validateConfig(config) {
  if (!isPlainObject(config)) fail('INVALID_CONFIG', 'ledger config required');
  if (!isPositiveAmount(config.maxCoins) || !isPositiveAmount(config.maxExp)) {
    fail('INVALID_CONFIG', 'explicit maxCoins and maxExp are required');
  }
  return Object.freeze({ maxCoins: config.maxCoins, maxExp: config.maxExp });
}

function createWallet(uid) {
  if (!isIdentifier(uid)) fail('INVALID_ACCOUNT', 'invalid account uid');
  return Object.freeze({
    uid,
    coins: 0,
    exp: 0,
    version: 0,
    reserved: 0,
  });
}

function validateWallet(wallet) {
  if (!isPlainObject(wallet) || !isIdentifier(wallet.uid) ||
      !isNonNegativeInteger(wallet.coins) || !isNonNegativeInteger(wallet.exp) ||
      !isNonNegativeInteger(wallet.version)) {
    fail('MALFORMED_WALLET', 'malformed wallet');
  }
  if (wallet.reserved !== undefined && !isNonNegativeInteger(wallet.reserved)) {
    fail('MALFORMED_WALLET', 'malformed reserved balance');
  }
  return wallet;
}

function cloneWallet(wallet) {
  return { uid: wallet.uid, coins: wallet.coins, exp: wallet.exp, version: wallet.version, reserved: wallet.reserved ?? 0 };
}

function cloneState(state) {
  const wallets = new Map();
  for (const [uid, wallet] of state.wallets) wallets.set(uid, cloneWallet(wallet));
  return {
    wallets,
    ledger: state.ledger.map(entry => ({ ...entry })),
    operations: new Map([...state.operations].map(([k, v]) => [k, {
      fingerprint: v.fingerprint,
      receipt: { ...v.receipt },
    }])),
    expResults: new Set(state.expResults),
  };
}

function createLedgerState(wallets = []) {
  if (!Array.isArray(wallets)) fail('MALFORMED_STATE', 'wallets must be an array');
  const map = new Map();
  for (const input of wallets) {
    const wallet = validateWallet(input);
    if (map.has(wallet.uid)) fail('DUPLICATE_ACCOUNT', 'duplicate account');
    map.set(wallet.uid, cloneWallet(wallet));
  }
  return {
    wallets: map,
    ledger: [],
    operations: new Map(),
    expResults: new Set(),
  };
}

function requireState(state) {
  if (!isPlainObject(state) || !(state.wallets instanceof Map) || !Array.isArray(state.ledger) ||
      !(state.operations instanceof Map) || !(state.expResults instanceof Set)) {
    fail('MALFORMED_STATE', 'malformed ledger state');
  }
  for (const [uid, wallet] of state.wallets) {
    if (uid !== wallet.uid) fail('MALFORMED_WALLET', 'wallet key mismatch');
    validateWallet(wallet);
  }
  const seenSeq = new Set();
  for (const entry of state.ledger) {
    if (!isPlainObject(entry) || !isNonNegativeInteger(entry.seq) || seenSeq.has(entry.seq) ||
        !isIdentifier(entry.accountUid) || !UNITS.includes(entry.unit) ||
        !isSafeInteger(entry.delta) || entry.delta === 0 || !isNonNegativeInteger(entry.balanceAfter) ||
        !isNonNegativeInteger(entry.version) || !isNonNegativeInteger(entry.timestamp) ||
        !isIdentifier(entry.category)) {
      fail('MALFORMED_LEDGER', 'malformed ledger entry');
    }
    seenSeq.add(entry.seq);
  }
  return state;
}

function fingerprint(parts) {
  return JSON.stringify(parts);
}

function validateSessionClaim(actor) {
  if (!isPlainObject(actor) || !isIdentifier(actor.uid) || !ROLE_SET.has(actor.role) ||
      !isNonNegativeInteger(actor.authTime)) {
    fail('INVALID_SESSION', 'session invalid');
  }
  return actor;
}

function createLedgerDomain(options = {}) {
  if (!isPlainObject(options)) fail('INVALID_OPTIONS', 'invalid ledger options');
  const {
    expectedProject,
    expectedIssuer,
    expectedAudience,
    sessionVerifier,
    auditHook,
    clock,
    config,
  } = options;

  if (!isIdentifier(expectedProject) || !isBoundaryValue(expectedIssuer) || !isBoundaryValue(expectedAudience)) {
    fail('INVALID_OPTIONS', 'expected session boundary is required');
  }
  if (sessionVerifier !== undefined && typeof sessionVerifier !== 'function') {
    fail('INVALID_OPTIONS', 'session verifier must be a function');
  }
  if (typeof auditHook !== 'function') fail('INVALID_OPTIONS', 'audit hook is required');
  if (typeof clock !== 'function') fail('INVALID_OPTIONS', 'trusted clock is required');
  const limits = validateConfig(config);

  function readNow() {
    let value;
    try {
      value = clock();
    } catch {
      fail('SESSION_UNAVAILABLE', 'clock unavailable');
    }
    if (!isNonNegativeInteger(value)) fail('SESSION_UNAVAILABLE', 'clock invalid');
    return value;
  }

  function runSynchronousAudit(event) {
    let result;
    try {
      result = auditHook(Object.freeze(event));
      if (result !== null && (typeof result === 'object' || typeof result === 'function')) {
        if (typeof result.then === 'function') fail('AUDIT_FAILED', 'audit hook must be synchronous');
      }
    } catch (error) {
      if (error instanceof LedgerError) throw error;
      fail('AUDIT_FAILED', 'audit hook failed');
    }
    if (result !== true) fail('AUDIT_FAILED', 'audit hook must confirm success');
    return true;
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
      if (error instanceof LedgerError) throw error;
      fail('INVALID_SESSION', 'session invalid');
    }
    if (!isPlainObject(verified) ||
        verified.project !== expectedProject || verified.issuer !== expectedIssuer ||
        verified.audience !== expectedAudience ||
        verified.active !== true || verified.revoked !== false || verified.disabled !== false ||
        verified.signatureValid === false) {
      fail('INVALID_SESSION', 'session invalid');
    }
    const expires = verified.expiresAt !== undefined ? verified.expiresAt : verified.expires;
    if (!isNonNegativeInteger(expires) || expires <= now) fail('INVALID_SESSION', 'session expired');
    if (verified.expiresAt !== undefined && verified.expires !== undefined && verified.expiresAt !== verified.expires) {
      fail('INVALID_SESSION', 'session invalid');
    }
    const actor = validateSessionClaim(verified);
    if (actor.authTime > now) fail('INVALID_SESSION', 'session invalid');
    return { actor, now };
  }

  function requireAdmin(claim) {
    const { actor, now } = verifySession(claim);
    if (actor.role !== 'admin') fail('FORBIDDEN', 'admin required');
    if (now - actor.authTime > ADMIN_REAUTH_MAX_AGE_SECONDS) fail('REAUTH_REQUIRED', 'admin/reauth required');
    return { actor, now };
  }

  function walletFor(state, uid) {
    if (!isIdentifier(uid)) fail('INVALID_ACCOUNT', 'invalid account uid');
    const wallet = state.wallets.get(uid);
    if (!wallet) fail('ACCOUNT_NOT_FOUND', 'account not found');
    return wallet;
  }

  function addChecked(current, delta, max, label) {
    if (!Number.isSafeInteger(delta)) fail('INVALID_AMOUNT', 'invalid amount');
    const next = current + delta;
    if (!Number.isSafeInteger(next)) fail('OVERFLOW', label + ' overflow');
    if (next < 0) fail('INSUFFICIENT_BALANCE', label + ' would be negative');
    if (next > max) fail('BALANCE_LIMIT', label + ' exceeds configured limit');
    return next;
  }

  function nextVersion(version) {
    if (version >= Number.MAX_SAFE_INTEGER) fail('VERSION_EXHAUSTED', 'version exhausted');
    return version + 1;
  }

  function checkIdempotency(state, actorUid, action, input, fp) {
    const operationKey = actorUid + '/' + action + '/' + input.idempotencyKey;
    const existing = state.operations.get(operationKey);
    if (existing) {
      if (existing.fingerprint !== fp) fail('IDEMPOTENCY_CONFLICT', 'idempotency key reused with different payload');
      return { operationKey, replay: existing.receipt };
    }
    return { operationKey, replay: null };
  }

  function commit(state, next, operationKey, fp, receipt, auditEvent) {
    next.operations.set(operationKey, { fingerprint: fp, receipt });
    runSynchronousAudit(auditEvent);
    return { state: next, receipt: { ...receipt } };
  }

  function runGrant(claim, state, targetUid, input, selfGrant) {
    const { actor, now } = requireAdmin(claim);
    requireState(state);
    if (!isIdentifier(targetUid)) fail('INVALID_ACCOUNT', 'invalid target uid');
    if (!exactKeys(input, ['idempotencyKey', 'version', 'amount', 'category']) ||
        !isIdentifier(input.idempotencyKey) || !isNonNegativeInteger(input.version) ||
        !isPositiveAmount(input.amount) || !isIdentifier(input.category)) {
      fail('INVALID_INPUT', 'invalid grant input');
    }
    if (selfGrant && actor.uid !== targetUid) fail('INVALID_INPUT', 'self grant target mismatch');
    if (!selfGrant && actor.uid === targetUid) fail('FORBIDDEN', 'self grant requires adminSelfGrant');
    const action = selfGrant ? 'admin-self-grant' : 'coin-grant';
    const fp = fingerprint([action, actor.uid, targetUid, input.version, input.amount, input.category]);
    const op = checkIdempotency(state, actor.uid, action, input, fp);
    if (op.replay) return { state, receipt: { ...op.replay } };
    const wallet = walletFor(state, targetUid);
    if (input.version !== wallet.version) fail('VERSION_CONFLICT', 'version conflict');
    const nextCoins = addChecked(wallet.coins, input.amount, limits.maxCoins, 'coin balance');
    const nextWallet = { ...cloneWallet(wallet), coins: nextCoins, version: nextVersion(wallet.version) };
    const next = cloneState(state);
    next.wallets.set(targetUid, nextWallet);
    const entry = {
      seq: next.ledger.length + 1,
      accountUid: targetUid,
      unit: 'coin',
      delta: input.amount,
      balanceAfter: nextCoins,
      version: nextWallet.version,
      timestamp: now,
      category: input.category,
      operationKey: op.operationKey,
    };
    next.ledger.push(Object.freeze(entry));
    const receipt = Object.freeze({
      operationKey: op.operationKey,
      action,
      uid: targetUid,
      unit: 'coin',
      amount: input.amount,
      balanceAfter: nextCoins,
      version: nextWallet.version,
      timestamp: now,
    });
    return commit(state, next, op.operationKey, fp, receipt, {
      actorUid: actor.uid,
      action,
      targetUid,
      unit: 'coin',
      amount: input.amount,
      category: input.category,
      balanceAfter: nextCoins,
      versionFrom: wallet.version,
      versionTo: nextWallet.version,
      idempotencyKey: input.idempotencyKey,
    });
  }

  function grantCoins(claim, state, targetUid, input) {
    return runGrant(claim, state, targetUid, input, false);
  }

  function adminSelfGrant(claim, state, input) {
    const actor = requireAdmin(claim).actor;
    return runGrant(claim, state, actor.uid, input, true);
  }

  function returnCoins(claim, state, adminUid, input) {
    const { actor, now } = verifySession(claim);
    requireState(state);
    if (!isIdentifier(adminUid) || adminUid === actor.uid) fail('INVALID_INPUT', 'invalid admin target');
    if (!exactKeys(input, ['idempotencyKey', 'version', 'adminVersion', 'amount', 'category']) ||
        !isIdentifier(input.idempotencyKey) || !isNonNegativeInteger(input.version) ||
        !isNonNegativeInteger(input.adminVersion) || !isPositiveAmount(input.amount) ||
        !isIdentifier(input.category)) {
      fail('INVALID_INPUT', 'invalid return input');
    }
    const action = 'coin-return';
    const fp = fingerprint([action, actor.uid, adminUid, input.version, input.adminVersion, input.amount, input.category]);
    const op = checkIdempotency(state, actor.uid, action, input, fp);
    if (op.replay) return { state, receipt: { ...op.replay } };
    const player = walletFor(state, actor.uid);
    const admin = walletFor(state, adminUid);
    if (input.version !== player.version || input.adminVersion !== admin.version) {
      fail('VERSION_CONFLICT', 'version conflict');
    }
    if (input.amount > player.coins) fail('INSUFFICIENT_BALANCE', 'insufficient coin balance');
    const playerCoins = addChecked(player.coins, -input.amount, limits.maxCoins, 'coin balance');
    const adminCoins = addChecked(admin.coins, input.amount, limits.maxCoins, 'admin coin balance');
    const nextPlayer = { ...cloneWallet(player), coins: playerCoins, version: nextVersion(player.version) };
    const nextAdmin = { ...cloneWallet(admin), coins: adminCoins, version: nextVersion(admin.version) };
    const next = cloneState(state);
    next.wallets.set(actor.uid, nextPlayer);
    next.wallets.set(adminUid, nextAdmin);
    const playerEntry = {
      seq: next.ledger.length + 1,
      accountUid: actor.uid,
      unit: 'coin',
      delta: -input.amount,
      balanceAfter: playerCoins,
      version: nextPlayer.version,
      timestamp: now,
      category: input.category,
      operationKey: op.operationKey,
    };
    const adminEntry = {
      ...playerEntry,
      seq: next.ledger.length + 2,
      accountUid: adminUid,
      delta: input.amount,
      balanceAfter: adminCoins,
      version: nextAdmin.version,
    };
    next.ledger.push(Object.freeze(playerEntry), Object.freeze(adminEntry));
    const receipt = Object.freeze({
      operationKey: op.operationKey,
      action,
      uid: actor.uid,
      adminUid,
      unit: 'coin',
      amount: input.amount,
      balanceAfter: playerCoins,
      adminBalanceAfter: adminCoins,
      playerVersion: nextPlayer.version,
      adminVersion: nextAdmin.version,
      timestamp: now,
    });
    return commit(state, next, op.operationKey, fp, receipt, {
      actorUid: actor.uid,
      action,
      targetUid: adminUid,
      unit: 'coin',
      amount: input.amount,
      category: input.category,
      balanceAfter: playerCoins,
      adminBalanceAfter: adminCoins,
      versionFrom: player.version,
      versionTo: nextPlayer.version,
      adminVersionFrom: admin.version,
      adminVersionTo: nextAdmin.version,
      idempotencyKey: input.idempotencyKey,
    });
  }

  function awardExp(claim, state, targetUid, input) {
    const { actor, now } = requireAdmin(claim);
    requireState(state);
    if (!isIdentifier(targetUid)) fail('INVALID_ACCOUNT', 'invalid target uid');
    if (!exactKeys(input, ['idempotencyKey', 'version', 'amount', 'resultId', 'category']) ||
        !isIdentifier(input.idempotencyKey) || !isNonNegativeInteger(input.version) ||
        !isPositiveAmount(input.amount) || !isIdentifier(input.resultId) ||
        !isIdentifier(input.category)) {
      fail('INVALID_INPUT', 'invalid exp input');
    }
    const action = 'exp-award';
    const fp = fingerprint([action, actor.uid, targetUid, input.version, input.amount, input.resultId, input.category]);
    const op = checkIdempotency(state, actor.uid, action, input, fp);
    if (op.replay) return { state, receipt: { ...op.replay } };
    const resultKey = targetUid + '/' + input.resultId;
    if (state.expResults.has(resultKey)) fail('DUPLICATE_RESULT', 'exp result already recorded');
    const wallet = walletFor(state, targetUid);
    if (input.version !== wallet.version) fail('VERSION_CONFLICT', 'version conflict');
    const nextExp = addChecked(wallet.exp, input.amount, limits.maxExp, 'exp balance');
    const nextWallet = { ...cloneWallet(wallet), exp: nextExp, version: nextVersion(wallet.version) };
    const next = cloneState(state);
    next.wallets.set(targetUid, nextWallet);
    next.expResults.add(resultKey);
    const entry = {
      seq: next.ledger.length + 1,
      accountUid: targetUid,
      unit: 'exp',
      delta: input.amount,
      balanceAfter: nextExp,
      version: nextWallet.version,
      timestamp: now,
      category: input.category,
      operationKey: op.operationKey,
    };
    next.ledger.push(Object.freeze(entry));
    const receipt = Object.freeze({
      operationKey: op.operationKey,
      action,
      uid: targetUid,
      unit: 'exp',
      amount: input.amount,
      balanceAfter: nextExp,
      version: nextWallet.version,
      resultId: input.resultId,
      timestamp: now,
    });
    return commit(state, next, op.operationKey, fp, receipt, {
      actorUid: actor.uid,
      action,
      targetUid,
      unit: 'exp',
      amount: input.amount,
      category: input.category,
      resultId: input.resultId,
      balanceAfter: nextExp,
      versionFrom: wallet.version,
      versionTo: nextWallet.version,
      idempotencyKey: input.idempotencyKey,
    });
  }

  return Object.freeze({
    limits,
    grantCoins,
    adminSelfGrant,
    returnCoins,
    awardExp,
  });
}

module.exports = {
  LedgerError,
  ADMIN_REAUTH_MAX_AGE_SECONDS,
  UNITS,
  createWallet,
  createLedgerState,
  createLedgerDomain,
};
