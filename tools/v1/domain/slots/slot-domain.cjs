'use strict';

const { createGatewayRequest, GatewayError, identifier, record, validProof } = require('../gateway/gateway-ports.cjs');
const { createSessionAuthority, SecurityError } = require('../security/security-domain.cjs');
const { readGame } = require('./catalog.cjs');
const { compileFixtureRules, evaluateFixtureGrid, readArray } = require('./fixture-patterns.cjs');

const FIELDS = new Map([
  ['rules', ['gameId']], ['open', ['gameId', 'requestId']],
  ['spin', ['sessionId', 'requestId', 'version', 'mode', 'bet']],
  ['recover', ['sessionId', 'spinRequestId']], ['close', ['sessionId', 'requestId', 'version']],
]);
const PORTS = ['isAvailable', 'clock', 'verifySessionProof', 'readRoleAssignment',
  'authorizeSlot', 'resolveFixtureOutcome', 'auditHook'];
const LIMITS = ['maxCoins', 'maxSessions', 'maxReceipts', 'maxSessionSeconds', 'maxPaidSpins'];

function natural(value) { return Number.isSafeInteger(value) && value >= 0; }
function reject(code) { return Object.freeze({ ok: false, code }); }
function deny(code) { throw new GatewayError(code); }

function validField(field, value) {
  if (field === 'mode') return value === 'paid' || value === 'bonus';
  if (field === 'bet') return value === null || (natural(value) && value > 0);
  if (field === 'spinRequestId') return value === null || identifier(value);
  if (field === 'version') return natural(value) && value > 0;
  return identifier(value);
}

function buildModels(input) {
  const entries = readArray(input, 5, () => true);
  if (!entries) throw new TypeError('INVALID_SLOT_MODELS');
  const models = new Map();
  for (const item of entries) {
    const model = record(item, ['gameId', 'version', 'rules'], true);
    const game = readGame(model?.gameId);
    if (!game || models.has(game.id) || !identifier(model.version)) throw new TypeError('INVALID_SLOT_MODELS');
    models.set(game.id, Object.freeze({ version: model.version, rules: compileFixtureRules(game, model.rules) }));
  }
  return models;
}

function buildBalances(input, cap) {
  const entries = readArray(input, cap.maxSessions, () => true);
  if (!entries) throw new TypeError('INVALID_SLOT_BALANCES');
  const balances = new Map();
  for (const item of entries) {
    const entry = record(item, ['uid', 'coins'], true);
    if (!entry || !identifier(entry.uid) || balances.has(entry.uid) ||
        !natural(entry.coins) || entry.coins > cap.maxCoins) throw new TypeError('INVALID_SLOT_BALANCES');
    balances.set(entry.uid, entry.coins);
  }
  return balances;
}

function snapshot(session) {
  const { sessionId, gameId, version, expiresAt, paidSpins, bonusRemaining, bonusBet, closed } = session;
  return Object.freeze({ sessionId, gameId, version, expiresAt, paidSpins, bonusRemaining, bonusBet, closed });
}

function grossPayout(stake, multiplierMilli, limit) {
  if (!natural(multiplierMilli)) deny('OUTCOME_INVALID');
  const product = BigInt(stake) * BigInt(multiplierMilli);
  if (product % 1000n !== 0n || product / 1000n > BigInt(limit)) deny('OUTCOME_INVALID');
  return Number(product / 1000n);
}

// Presentation is a local projection of the committed receipt. Skip/Stop has no
// channel into RNG, session state, the fixture balance or recovery.
function slotPresentation(receipt, { skip = false } = {}) {
  return Object.freeze({
    grid: receipt.grid, matches: receipt.matches, scatterStage: Math.min(3, receipt.scatterCount),
    animate: !skip, gross: receipt.gross, net: receipt.net,
  });
}

function createFixtureSlotDomain({
  expectedProject, expectedIssuer, expectedAudience, ports, limits, fixtureModels, seededBalances,
} = {}) {
  const cap = record(limits, LIMITS, true);
  const configured = record(ports, PORTS);
  if (!cap || LIMITS.some(key => !natural(cap[key]) || cap[key] === 0) ||
      !configured || PORTS.some(key => typeof configured[key] !== 'function')) {
    throw new TypeError('INVALID_SLOT_CONFIG');
  }
  const models = buildModels(fixtureModels);
  const balances = buildBalances(seededBalances, cap);
  const sessions = new Map();
  const openByUid = new Map();
  const receipts = new Map();
  const pending = new Map();
  let busy = false;

  function handle(raw) {
    if (busy) return reject('SLOT_BUSY');
    const request = record(raw, ['type', 'proof', 'payload'], true);
    if (!request) return reject('INVALID_REQUEST');
    const fields = FIELDS.get(request.type);
    if (!fields) return reject('ACTION_FORBIDDEN');
    if (!validProof(request.proof)) return reject('INVALID_SESSION');
    const payload = record(request.payload, fields, true);
    if (!payload || fields.some(key => !validField(key, payload[key]))) return reject('INVALID_REQUEST');

    busy = true;
    const gateway = createGatewayRequest(configured);
    try {
      let now;
      const authority = createSessionAuthority({
        expectedProject, expectedIssuer, expectedAudience,
        clock() { now = gateway.call('clock', []); return now; },
        verifySessionProof: (...args) => gateway.call('verifySessionProof', args),
        readRoleAssignment: (...args) => gateway.call('readRoleAssignment', args),
      });
      function verify() {
        gateway.requireAvailable();
        const actor = authority.authenticate(request.proof);
        if (!identifier(actor.sessionId)) deny('INVALID_SESSION');
        return actor;
      }
      const actor = verify();
      const beganAt = now;
      const operation = request.type;
      const id = payload.requestId === undefined ? null : actor.uid + '/' + payload.requestId;
      const fingerprint = id === null ? null : JSON.stringify([operation, payload]);
      const prior = id === null ? undefined : receipts.get(id);
      if (prior && prior.fingerprint !== fingerprint) deny('REQUEST_CONFLICT');
      const session = sessions.get(payload.sessionId);
      if (payload.sessionId && (!session || session.uid !== actor.uid)) deny('SESSION_UNAVAILABLE');
      const game = readGame(session?.gameId ?? payload.gameId);
      if (!game) deny('GAME_UNAVAILABLE');
      const model = models.get(game.id);
      const balance = balances.get(actor.uid) ?? 0;

      function authorize(current) {
        if (gateway.call('authorizeSlot', [Object.freeze({
          action: operation, uid: current.uid, role: current.role, gameId: game.id,
        })], 'POLICY_UNAVAILABLE') !== true) deny('FORBIDDEN');
      }
      function audit(version) {
        const latest = verify();
        if (latest.uid !== actor.uid || latest.sessionId !== actor.sessionId || latest.role !== actor.role ||
            now < beganAt) deny('SESSION_CHANGED');
        authorize(latest);
        gateway.requireAvailable();
        gateway.audit({ action: prior ? 'slot-replay' : 'slot-' + operation,
          actorUid: actor.uid, gameId: game.id, ...(version === undefined ? {} : { version }) });
      }
      function finish(receipt) {
        receipts.set(id, { fingerprint, receipt });
        return Object.freeze({ ok: true, replay: false, receipt });
      }

      authorize(actor);
      if (prior) {
        audit(prior.receipt.version);
        return Object.freeze({ ok: true, replay: true, receipt: prior.receipt });
      }
      if (operation === 'rules') {
        audit();
        return Object.freeze({ ok: true, data: Object.freeze({
          game, fixture: model ? Object.freeze({
            version: model.version, rules: model.rules, retrigger: false, multiplierScale: 1000,
          }) : null,
        }) });
      }
      if (operation === 'recover') {
        const found = payload.spinRequestId === null ? undefined : receipts.get(actor.uid + '/' + payload.spinRequestId);
        const sealed = pending.get(session.sessionId);
        const spin = found?.receipt.type === 'spin' && found.receipt.sessionId === session.sessionId
          ? found.receipt : null;
        audit(session.version);
        return Object.freeze({ ok: true, data: Object.freeze({
          session: snapshot(session), coins: balance, spin,
          pending: Boolean(sealed && payload.spinRequestId !== null &&
            sealed.id === actor.uid + '/' + payload.spinRequestId),
        }) });
      }
      const sealed = session && pending.get(session.sessionId);
      if (!sealed && receipts.size + pending.size >= cap.maxReceipts) deny('RECEIPT_CAPACITY');
      if (operation === 'open') {
        if (!model) deny('RULES_UNAVAILABLE');
        if (openByUid.has(actor.uid)) deny('SESSION_ALREADY_OPEN');
        if (sessions.size >= cap.maxSessions) deny('SESSION_CAPACITY');
        const expiresAt = now + cap.maxSessionSeconds;
        if (!natural(expiresAt)) deny('BALANCE_OR_SESSION_LIMIT');
        const next = Object.freeze({ uid: actor.uid, sessionId: 'slot-' + (sessions.size + 1),
          gameId: game.id, version: 1, expiresAt, paidSpins: 0, bonusRemaining: 0, bonusBet: null, closed: false });
        audit(next.version);
        sessions.set(next.sessionId, next);
        openByUid.set(actor.uid, next.sessionId);
        return finish(Object.freeze({ type: 'open', ...snapshot(next), coins: balance }));
      }
      if (session.closed) deny('SESSION_CLOSED');
      if (payload.version !== session.version) deny('VERSION_CONFLICT');
      if (session.version === Number.MAX_SAFE_INTEGER) deny('VERSION_EXHAUSTED');
      const version = session.version + 1;
      if (sealed && (sealed.id !== id || sealed.fingerprint !== fingerprint)) deny('SPIN_PENDING');
      if (operation === 'close') {
        if (session.bonusRemaining > 0) deny('BONUS_PENDING');
        const next = Object.freeze({ ...session, version, closed: true });
        audit(next.version);
        sessions.set(next.sessionId, next);
        openByUid.delete(actor.uid);
        return finish(Object.freeze({ type: 'close', ...snapshot(next), coins: balance }));
      }

      if (!model) deny('RULES_UNAVAILABLE');
      const free = payload.mode === 'bonus';
      if (free ? session.bonusRemaining === 0 : session.bonusRemaining > 0) deny('MODE_CONFLICT');
      if (free && payload.bet !== null) deny('BET_FORBIDDEN');
      const bet = free ? session.bonusBet : (payload.bet ?? game.bets[0]);
      if (!game.bets.includes(bet)) deny('BET_FORBIDDEN');
      const debit = free ? 0 : bet;
      if (!sealed && !free && (now >= session.expiresAt || session.paidSpins >= cap.maxPaidSpins)) {
        deny('SESSION_LIMIT');
      }
      if (balance < debit) deny('INSUFFICIENT_COINS');

      let prepared = sealed;
      if (!prepared) {
        // The fixture outcome source has no UID, stake, balance, request ID or history input.
        const result = record(gateway.call('resolveFixtureOutcome', [Object.freeze({
          gameId: game.id, mode: payload.mode, modelVersion: model.version,
        })], 'OUTCOME_UNAVAILABLE'), ['grid', 'multiplierMilli'], true);
        const evaluation = result && evaluateFixtureGrid(game, model.rules, result.grid);
        if (!evaluation) deny('OUTCOME_INVALID');
        const gross = grossPayout(bet, result.multiplierMilli, cap.maxCoins);
        if (gross > 0 && evaluation.matches.length === 0) deny('OUTCOME_INVALID');
        const coins = balance - debit + gross;
        if (!natural(coins) || coins > cap.maxCoins) deny('BALANCE_OR_SESSION_LIMIT');
        const bonusRemaining = free ? session.bonusRemaining - 1 :
          (evaluation.scatterCount >= 3 ? game.bonus.spins : 0);
        const next = Object.freeze({ ...session, version, paidSpins: session.paidSpins + (free ? 0 : 1),
          bonusRemaining, bonusBet: bonusRemaining > 0 ? bet : null });
        const receipt = Object.freeze({ type: 'spin', ...snapshot(next), modelVersion: model.version,
          mode: payload.mode, bet, debit, gross, net: gross - debit, coins, ...evaluation });
        prepared = { id, fingerprint, next, receipt };
        // A failed publication leaves only a sealed draft, with no debit or exposed outcome.
        pending.set(session.sessionId, prepared);
      }
      audit(version);
      balances.set(actor.uid, prepared.receipt.coins);
      sessions.set(session.sessionId, prepared.next);
      pending.delete(session.sessionId);
      return finish(prepared.receipt);
    } catch (error) {
      if (gateway.failure) return reject(gateway.failure);
      if (error instanceof SecurityError) {
        return reject(error.code === 'INVALID_SESSION' ? 'INVALID_SESSION' : 'GATEWAY_UNAVAILABLE');
      }
      return reject(error instanceof GatewayError ? error.code : 'GATEWAY_UNAVAILABLE');
    } finally {
      busy = false;
    }
  }

  return Object.freeze({ handle });
}

module.exports = { createFixtureSlotDomain, slotPresentation };
