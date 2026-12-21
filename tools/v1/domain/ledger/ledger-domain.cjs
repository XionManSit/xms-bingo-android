'use strict';

// M05-A pure ledger/coin/EXP domain. No I/O, network, storage or runtime wiring.
// Limits are never defaulted: maxCoins/maxExp, session verifier,
// operation and recipient authorizers and audit hook must be explicit.

const IDENTIFIER = /^[A-Za-z0-9_-]{1,64}$/;
const ROLES = Object.freeze(['player', 'moderator', 'admin', 'admin-primary']);
const ROLE_SET = new Set(ROLES);
const FIREBASE_ISSUER_PREFIX = 'https://securetoken.google.com/';
const ADMIN_REAUTH_MAX_AGE_SECONDS = 300;
const UNITS = Object.freeze(['coin', 'exp']);
const WALLET_KEYS = Object.freeze(['uid', 'coins', 'exp', 'version', 'reserved']);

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

function isOperationKey(value) {
  if (typeof value !== 'string') return false;
  const parts = value.split('/');
  return parts.length === 3 && parts.every(isIdentifier);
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
  if (!isPlainObject(config) || !own(config, 'maxCoins') || !own(config, 'maxExp')) {
    fail('INVALID_CONFIG', 'ledger config required');
  }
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
  if (!isPlainObject(wallet) || !Object.keys(wallet).every(key => WALLET_KEYS.includes(key)) ||
      !own(wallet, 'uid') || !own(wallet, 'coins') || !own(wallet, 'exp') || !own(wallet, 'version') ||
      !isIdentifier(wallet.uid) || !isNonNegativeInteger(wallet.coins) ||
      !isNonNegativeInteger(wallet.exp) || !isNonNegativeInteger(wallet.version)) {
    fail('MALFORMED_WALLET', 'malformed wallet');
  }
  if (own(wallet, 'reserved') && !isNonNegativeInteger(wallet.reserved)) {
    fail('MALFORMED_WALLET', 'malformed reserved balance');
  }
  const reserved = own(wallet, 'reserved') ? wallet.reserved : 0;
  if (reserved > wallet.coins) fail('MALFORMED_WALLET', 'reserved exceeds coin balance');
  return wallet;
}

function cloneWallet(wallet) {
  return {
    uid: wallet.uid,
    coins: wallet.coins,
    exp: wallet.exp,
    version: wallet.version,
    reserved: own(wallet, 'reserved') ? wallet.reserved : 0,
  };
}

function cloneState(state) {
  const wallets = new Map();
  for (const [uid, wallet] of state.wallets) wallets.set(uid, cloneWallet(wallet));
  const operations = new Map();
  for (const [key, op] of state.operations) {
    operations.set(key, { fingerprint: op.fingerprint, receipt: { ...op.receipt } });
  }
  return {
    wallets,
    ledger: state.ledger.map(entry => ({ ...entry })),
    operations,
    expResults: new Set(state.expResults),
  };
}

const STATE_SEALS = new WeakMap();

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value instanceof Map) {
    return [...value.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, val]) => [key, canonical(val)]);
  }
  if (value instanceof Set) return [...value].sort().map(canonical);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key]);
    return out;
  }
  return value;
}

function stateDigest(state) {
  return JSON.stringify(canonical({
    wallets: state.wallets,
    ledger: state.ledger,
    operations: state.operations,
    expResults: state.expResults,
  }));
}

function immutableMethods(target, names, label) {
  for (const name of names) {
    Object.defineProperty(target, name, {
      value() { fail('STATE_IMMUTABLE', label + ' is immutable'); },
      writable: false,
      enumerable: false,
      configurable: false,
    });
  }
  return Object.freeze(target);
}

function readonlyMap(entries, label) {
  const map = new Map(entries);
  immutableMethods(map, ['set', 'delete', 'clear'], label);
  return map;
}

function readonlySet(values, label) {
  const set = new Set(values);
  immutableMethods(set, ['add', 'delete', 'clear'], label);
  return set;
}

function sealState(state) {
  const wallets = new Map();
  for (const [uid, wallet] of state.wallets) {
    wallets.set(uid, Object.freeze(cloneWallet(wallet)));
  }
  const ledger = state.ledger.map(entry => Object.freeze({ ...entry }));
  const operations = new Map();
  for (const [key, op] of state.operations) {
    operations.set(key, Object.freeze({
      fingerprint: op.fingerprint,
      receipt: Object.freeze({ ...op.receipt }),
    }));
  }
  const sealed = Object.freeze({
    wallets: readonlyMap(wallets, 'wallet store'),
    ledger: Object.freeze(ledger),
    operations: readonlyMap(operations, 'operation store'),
    expResults: readonlySet(state.expResults, 'exp result store'),
  });
  STATE_SEALS.set(sealed, stateDigest(sealed));
  return sealed;
}

function createLedgerState(wallets = []) {
  if (!Array.isArray(wallets)) fail('MALFORMED_STATE', 'wallets must be an array');
  const map = new Map();
  for (const input of wallets) {
    const wallet = validateWallet(input);
    if (map.has(wallet.uid)) fail('DUPLICATE_ACCOUNT', 'duplicate account');
    map.set(wallet.uid, cloneWallet(wallet));
  }
  const sealed = sealState({
    wallets: map,
    ledger: [],
    operations: new Map(),
    expResults: new Set(),
  });
  return requireState(sealed, null);
}

function requireState(state, limits) {
  if (!isPlainObject(state) || !(state.wallets instanceof Map) || !Array.isArray(state.ledger) ||
      !(state.operations instanceof Map) || !(state.expResults instanceof Set)) {
    fail('MALFORMED_STATE', 'malformed ledger state');
  }
  const seal = STATE_SEALS.get(state);
  if (typeof seal !== 'string') fail('MALFORMED_STATE', 'unsealed ledger state');
  if (!Object.isFrozen(state) || !Object.isFrozen(state.ledger)) {
    fail('TAMPERED_STATE', 'state is not immutable');
  }
  if (seal !== stateDigest(state)) fail('TAMPERED_STATE', 'state was mutated externally');

  for (const [uid, wallet] of state.wallets) {
    if (!isPlainObject(wallet) || !Object.isFrozen(wallet)) fail('MALFORMED_WALLET', 'malformed wallet');
    validateWallet(wallet);
    if (uid !== wallet.uid) fail('MALFORMED_WALLET', 'wallet key mismatch');
    if (limits) {
      if (wallet.coins > limits.maxCoins || wallet.exp > limits.maxExp) {
        fail('BALANCE_LIMIT', 'wallet exceeds configured limit');
      }
    }
  }

  const balances = new Map();
  const versions = new Map();
  const ledgerOps = new Set();
  const opEntryCounts = new Map();
  const expectedExpResults = new Set();
  const expResultSeen = new Set();
  let priorTimestamp = -1;
  let lastOperationKey = null;

  for (let index = 0; index < state.ledger.length; index += 1) {
    const entry = state.ledger[index];
    if (!isPlainObject(entry) || !Object.isFrozen(entry) || entry.seq !== index + 1 ||
        !isIdentifier(entry.accountUid) || !UNITS.includes(entry.unit) ||
        !isSafeInteger(entry.delta) || entry.delta === 0 || !isNonNegativeInteger(entry.balanceAfter) ||
        !isNonNegativeInteger(entry.version) || entry.version < 1 ||
        !isNonNegativeInteger(entry.timestamp) || entry.timestamp < priorTimestamp ||
        !isIdentifier(entry.category) || !isOperationKey(entry.operationKey)) {
      fail('MALFORMED_LEDGER', 'malformed ledger entry or transaction order');
    }
    if (!state.wallets.has(entry.accountUid)) fail('MALFORMED_LEDGER', 'ledger account missing');
    const wallet = state.wallets.get(entry.accountUid);

    const balanceKey = entry.accountUid + '/' + entry.unit;
    const limit = limits ? (entry.unit === 'coin' ? limits.maxCoins : limits.maxExp) : null;
    let priorBalance;
    if (balances.has(balanceKey)) {
      priorBalance = balances.get(balanceKey);
    } else {
      priorBalance = entry.balanceAfter - entry.delta;
    }
    const nextBalance = priorBalance + entry.delta;
    if (!isNonNegativeInteger(priorBalance) || !Number.isSafeInteger(nextBalance) ||
        nextBalance < 0 || nextBalance !== entry.balanceAfter ||
        (limit !== null && (priorBalance > limit || nextBalance > limit))) {
      fail('MALFORMED_LEDGER', 'ledger balance mismatch');
    }
    balances.set(balanceKey, nextBalance);

    if (versions.has(entry.accountUid)) {
      if (entry.version !== versions.get(entry.accountUid) + 1) {
        fail('MALFORMED_LEDGER', 'ledger version order invalid');
      }
    } else if (entry.version < 1) {
      fail('MALFORMED_LEDGER', 'ledger version order invalid');
    }
    versions.set(entry.accountUid, entry.version);

    if (entry.unit === 'exp') {
      if (entry.delta <= 0 || !isIdentifier(entry.resultId)) {
        fail('MALFORMED_LEDGER', 'exp ledger entry invalid');
      }
      const resultKey = entry.accountUid + '/' + entry.resultId;
      if (expResultSeen.has(resultKey)) fail('MALFORMED_LEDGER', 'duplicate exp result');
      expResultSeen.add(resultKey);
      expectedExpResults.add(resultKey);
    } else if (own(entry, 'resultId')) {
      fail('MALFORMED_LEDGER', 'coin entry has exp result');
    }

    if (entry.operationKey !== lastOperationKey) {
      if (ledgerOps.has(entry.operationKey)) {
        fail('MALFORMED_LEDGER', 'operation entries are not contiguous');
      }
      lastOperationKey = entry.operationKey;
      ledgerOps.add(entry.operationKey);
    }
    const opCount = (opEntryCounts.get(entry.operationKey) ?? 0) + 1;
    if (opCount > 2) fail('MALFORMED_LEDGER', 'too many entries for one operation');
    opEntryCounts.set(entry.operationKey, opCount);
    priorTimestamp = entry.timestamp;
  }

  for (const [uid, wallet] of state.wallets) {
    if (balances.has(uid + '/coin') && balances.get(uid + '/coin') !== wallet.coins) {
      fail('MALFORMED_LEDGER', 'coin balance diverges from ledger');
    }
    if (balances.has(uid + '/exp') && balances.get(uid + '/exp') !== wallet.exp) {
      fail('MALFORMED_LEDGER', 'exp balance diverges from ledger');
    }
    if (versions.has(uid) && versions.get(uid) !== wallet.version) {
      fail('MALFORMED_LEDGER', 'wallet version diverges from ledger');
    }
  }

  if (state.expResults.size !== expectedExpResults.size) {
    fail('MALFORMED_STATE', 'exp result store mismatch');
  }
  for (const key of expectedExpResults) {
    if (!state.expResults.has(key)) fail('MALFORMED_STATE', 'exp result store mismatch');
  }
  for (const key of state.expResults) {
    if (!expectedExpResults.has(key)) fail('MALFORMED_STATE', 'exp result store mismatch');
  }

  if (state.operations.size !== ledgerOps.size) fail('MALFORMED_STATE', 'operation store mismatch');
  for (const [key, op] of state.operations) {
    if (!isOperationKey(key) ||
        !isPlainObject(op) || !Object.isFrozen(op) ||
        !exactKeys(op, ['fingerprint', 'receipt']) ||
        typeof op.fingerprint !== 'string' || op.fingerprint.length === 0 ||
        !isPlainObject(op.receipt) || !Object.isFrozen(op.receipt) ||
        op.receipt.operationKey !== key || !ledgerOps.has(key)) {
      fail('MALFORMED_STATE', 'malformed operation store');
    }
  }
  for (const opKey of ledgerOps) {
    if (!state.operations.has(opKey)) fail('MALFORMED_STATE', 'ledger operation missing in store');
  }
  return state;
}

function fingerprint(parts) {
  return JSON.stringify(parts);
}

function validateSessionClaim(actor) {
  if (!isPlainObject(actor) || !own(actor, 'uid') || !own(actor, 'role') || !own(actor, 'authTime') ||
      !isIdentifier(actor.uid) || !ROLE_SET.has(actor.role) ||
      !isNonNegativeInteger(actor.authTime)) {
    fail('INVALID_SESSION', 'session invalid');
  }
  return actor;
}

function isThenable(value) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return false;
  let then;
  try {
    then = value.then;
  } catch {
    return true;
  }
  if (typeof then === 'function') {
    try { then.call(value, undefined, () => {}); } catch {}
    return true;
  }
  return false;
}

function createLedgerDomain(options = {}) {
  if (!isPlainObject(options)) fail('INVALID_OPTIONS', 'invalid ledger options');
  const {
    expectedProject,
    expectedIssuer,
    expectedAudience,
    sessionVerifier,
    adminAuthorizer,
    operationAuthorizer,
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
  if (adminAuthorizer !== undefined && typeof adminAuthorizer !== 'function') {
    fail('INVALID_OPTIONS', 'admin authorizer must be a function');
  }
  if (operationAuthorizer !== undefined && typeof operationAuthorizer !== 'function') {
    fail('INVALID_OPTIONS', 'operation authorizer must be a function');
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
      if (isThenable(result)) fail('AUDIT_FAILED', 'audit hook must be synchronous');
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
    if (isThenable(verified)) fail('SESSION_UNAVAILABLE', 'session verifier must be synchronous');
    try {
      if (!isPlainObject(verified) ||
          !own(verified, 'project') || !own(verified, 'issuer') || !own(verified, 'audience') ||
          !own(verified, 'signatureValid') || !own(verified, 'active') ||
          !own(verified, 'revoked') || !own(verified, 'disabled') ||
          verified.project !== expectedProject || verified.issuer !== expectedIssuer ||
          verified.audience !== expectedAudience ||
          verified.signatureValid !== true ||
          verified.active !== true || verified.revoked !== false || verified.disabled !== false) {
        fail('INVALID_SESSION', 'session invalid');
      }
      const hasExpiresAt = own(verified, 'expiresAt') && verified.expiresAt !== undefined;
      const hasExpires = own(verified, 'expires') && verified.expires !== undefined;
      if (!hasExpiresAt && !hasExpires) fail('INVALID_SESSION', 'session invalid');
      const expires = hasExpiresAt ? verified.expiresAt : verified.expires;
      if (!isNonNegativeInteger(expires) || expires <= now) fail('INVALID_SESSION', 'session expired');
      if (hasExpiresAt && hasExpires && verified.expiresAt !== verified.expires) {
        fail('INVALID_SESSION', 'session invalid');
      }
      const actor = validateSessionClaim(verified);
      if (actor.authTime > now) fail('INVALID_SESSION', 'session invalid');
      return { actor, now };
    } catch (error) {
      if (error instanceof LedgerError) throw error;
      fail('INVALID_SESSION', 'session invalid');
    }
  }

  function requireOperation(actor, action, now) {
    if (typeof operationAuthorizer !== 'function') fail('FORBIDDEN', 'explicit operation authorization required');
    const principal = Object.freeze({ uid: actor.uid, role: actor.role, authTime: actor.authTime });
    let allowed;
    try {
      allowed = operationAuthorizer(principal, Object.freeze({ action, now }));
      if (isThenable(allowed)) fail('FORBIDDEN', 'operation authorization failed');
    } catch {
      fail('FORBIDDEN', 'operation authorization failed');
    }
    if (allowed !== true) fail('FORBIDDEN', 'operation forbidden');
  }

  function requireAdmin(claim, action) {
    const { actor, now } = verifySession(claim);
    if (actor.role !== 'admin-primary') fail('FORBIDDEN', 'primary admin required');
    if (now - actor.authTime > ADMIN_REAUTH_MAX_AGE_SECONDS) fail('REAUTH_REQUIRED', 'admin/reauth required');
    requireOperation(actor, action, now);
    return { actor, now };
  }

  function requireAuthorizedAdmin(uid, now) {
    if (typeof adminAuthorizer !== 'function') {
      fail('ADMIN_AUTH_UNAVAILABLE', 'trusted admin authorizer unavailable');
    }
    let verdict;
    try {
      verdict = adminAuthorizer(uid, Object.freeze({ expectedProject, now }));
      if (isThenable(verdict)) fail('ADMIN_AUTH_FAILED', 'admin authorizer must be synchronous');
    } catch (error) {
      if (error instanceof LedgerError) throw error;
      fail('ADMIN_AUTH_FAILED', 'admin authorization failed');
    }
    if (verdict === false) fail('FORBIDDEN', 'recipient is not an authorized admin');
    if (verdict !== true) fail('ADMIN_AUTH_FAILED', 'admin authorization must confirm success');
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

  function commit(next, operationKey, fp, receipt, auditEvent) {
    next.operations.set(operationKey, { fingerprint: fp, receipt: { ...receipt } });
    const sealed = sealState(next);
    requireState(sealed, limits);
    runSynchronousAudit(auditEvent);
    return { state: sealed, receipt: Object.freeze({ ...receipt }) };
  }

  function runGrant(claim, state, targetUid, input, selfGrant) {
    const action = selfGrant ? 'admin-self-grant' : 'coin-grant';
    const { actor, now } = requireAdmin(claim, action);
    if (selfGrant) targetUid = actor.uid;
    requireState(state, limits);
    if (!isIdentifier(targetUid)) fail('INVALID_ACCOUNT', 'invalid target uid');
    if (!exactKeys(input, ['idempotencyKey', 'version', 'amount', 'category']) ||
        !isIdentifier(input.idempotencyKey) || !isNonNegativeInteger(input.version) ||
        !isPositiveAmount(input.amount) || !isIdentifier(input.category)) {
      fail('INVALID_INPUT', 'invalid grant input');
    }
    if (!selfGrant && actor.uid === targetUid) fail('FORBIDDEN', 'self grant requires adminSelfGrant');
    const fp = fingerprint([action, actor.uid, targetUid, input.version, input.amount, input.category]);
    const op = checkIdempotency(state, actor.uid, action, input, fp);
    if (op.replay) return { state, receipt: Object.freeze({ ...op.replay }) };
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
    return commit(next, op.operationKey, fp, receipt, {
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
    return runGrant(claim, state, undefined, input, true);
  }

  function returnCoins(claim, state, adminUid, input) {
    const { actor, now } = verifySession(claim);
    if (actor.role !== 'player') fail('FORBIDDEN', 'player required');
    const action = 'coin-return';
    requireOperation(actor, action, now);
    requireState(state, limits);
    if (!isIdentifier(adminUid) || adminUid === actor.uid) fail('INVALID_INPUT', 'invalid admin target');
    if (!exactKeys(input, ['idempotencyKey', 'version', 'adminVersion', 'amount', 'category']) ||
        !isIdentifier(input.idempotencyKey) || !isNonNegativeInteger(input.version) ||
        !isNonNegativeInteger(input.adminVersion) || !isPositiveAmount(input.amount) ||
        !isIdentifier(input.category)) {
      fail('INVALID_INPUT', 'invalid return input');
    }
    const admin = walletFor(state, adminUid);
    requireAuthorizedAdmin(adminUid, now);
    const fp = fingerprint([action, actor.uid, adminUid, input.version, input.adminVersion, input.amount, input.category]);
    const op = checkIdempotency(state, actor.uid, action, input, fp);
    if (op.replay) return { state, receipt: Object.freeze({ ...op.replay }) };
    const player = walletFor(state, actor.uid);
    if (input.version !== player.version || input.adminVersion !== admin.version) {
      fail('VERSION_CONFLICT', 'version conflict');
    }
    const available = player.coins - player.reserved;
    if (input.amount > available) fail('INSUFFICIENT_BALANCE', 'insufficient available coin balance');
    const playerCoins = addChecked(player.coins, -input.amount, limits.maxCoins, 'coin balance');
    if (playerCoins < player.reserved) fail('INSUFFICIENT_BALANCE', 'reserved balance protected');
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
    return commit(next, op.operationKey, fp, receipt, {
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
    const { actor, now } = requireAdmin(claim, 'exp-award');
    requireState(state, limits);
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
    if (op.replay) return { state, receipt: Object.freeze({ ...op.replay }) };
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
      resultId: input.resultId,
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
    return commit(next, op.operationKey, fp, receipt, {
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
