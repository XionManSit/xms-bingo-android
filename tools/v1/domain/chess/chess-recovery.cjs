'use strict';

const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { createChessDomain } = require('./chess-domain.cjs');
const { identifier, record } = require('../gateway/gateway-ports.cjs');

const VERSION = 'chess-m03-b-1';
const MAX_EVENTS = 2048;
const MAX_BYTES = 1_500_000;
const digest = data => createHash('sha256').update(data, 'utf8').digest('hex');
const fail = code => { throw Object.assign(new Error(code), { code }); };

function configOf(input) {
  const c = record(input, ['project', 'roomId', 'matchId', 'players'], true);
  if (!c || ![c.project, c.roomId, c.matchId].every(identifier)
    || !Array.isArray(c.players) || c.players.length !== 2
    || !Array.from(c.players).every(identifier) || c.players[0] === c.players[1]) {
    fail('RECOVERY_CONFIG');
  }
  return { project: c.project, roomId: c.roomId, matchId: c.matchId, players: [...c.players] };
}

function encode(config, events) {
  const data = JSON.stringify({ version: VERSION, config, events });
  if (Buffer.byteLength(data) > MAX_BYTES) fail('RECOVERY_CAPACITY');
  return { head: digest(data), data };
}

// Single-process synthetic store. Its CAS is atomic only inside this fixture.
// No external audit, filesystem, Firebase, or production writer is used.
function createMemoryChessJournal(input) {
  const config = configOf(input);
  let current = encode(config, []);
  return Object.freeze({
    read: () => ({ ...current }),
    compareAndSwap(expected, next) {
      if (current.head !== expected || typeof next !== 'string'
        || Buffer.byteLength(next) > MAX_BYTES) return false;
      current = { head: digest(next), data: next };
      return true;
    },
  });
}

function readVerified(store) {
  let snapshot;
  try {
    snapshot = record(store.read(), ['head', 'data'], true);
  } catch {
    fail('RECOVERY_STORE_UNAVAILABLE');
  }
  if (!snapshot || typeof snapshot.data !== 'string'
    || Buffer.byteLength(snapshot.data) > MAX_BYTES
    || typeof snapshot.head !== 'string' || digest(snapshot.data) !== snapshot.head) {
    fail('RECOVERY_INTEGRITY');
  }
  return snapshot;
}

// Trusted store contract: read returns current authoritative head and bytes;
// compareAndSwap commits both atomically, or returns false. A digest alone
// does not authenticate data or prove freshness against a dishonest store.
function recoverChessDomain(input, ports, store) {
  const config = configOf(input);
  if (typeof ports?.readSession !== 'function' || typeof store?.read !== 'function'
    || typeof store?.compareAndSwap !== 'function') fail('RECOVERY_CONFIG');
  let current = readVerified(store);
  let parsed;
  try { parsed = JSON.parse(current.data); } catch { fail('RECOVERY_INTEGRITY'); }
  const journal = record(parsed, ['version', 'config', 'events'], true);
  if (!journal || journal.version !== VERSION || !isDeepStrictEqual(journal.config, config)
    || !Array.isArray(journal.events) || journal.events.length > MAX_EVENTS) {
    fail('RECOVERY_SCOPE_OR_VERSION');
  }
  const scope = { roomId: config.roomId, matchId: config.matchId };
  let events = [];
  let replayEvent = null;
  let replaying = true;
  let unusable = false;
  let busy = false;

  const domain = createChessDomain(config, {
    readSession(proof) {
      if (!replaying) return proof === 'internal-replay' ? undefined : ports.readSession(proof);
      if (proof !== 'internal-replay' || !replayEvent) return undefined;
      return { ...scope, project: config.project, uid: replayEvent.uid,
        sessionId: 'internal-replay-session', active: true };
    },
    auditHook(event) {
      if (replaying) {
        if (!isDeepStrictEqual(event, replayEvent)) return false;
        events.push(event);
        return true;
      }
      // Unknown ACK or failure poisons this instance; restart from the
      // authoritative store before any further operation.
      try {
        const next = encode(config, [...events, event]);
        if (store.compareAndSwap(current.head, next.data) !== true) {
          unusable = true;
          return false;
        }
        const readback = readVerified(store);
        if (readback.head !== next.head || readback.data !== next.data) {
          unusable = true;
          return false;
        }
        current = next;
        events.push(event);
        return true;
      } catch {
        unusable = true;
        return false;
      }
    },
  });

  try {
    for (let i = 0; i < journal.events.length; i++) {
      const event = record(journal.events[i], ['roomId', 'matchId', 'uid', 'eventId', 'seq', 'action', 'result'], true);
      if (!event || event.roomId !== config.roomId || event.matchId !== config.matchId
        || event.seq !== i + 1 || !config.players.includes(event.uid)) fail('RECOVERY_REPLAY');
      replayEvent = event;
      domain.move({ ...scope, sessionProof: 'internal-replay', eventId: event.eventId,
        seq: event.seq, action: event.action });
      if (events.length !== i + 1) fail('RECOVERY_REPLAY');
    }
    // Canonical byte comparison also rejects unexpected fields, duplicate
    // JSON keys and alternative serialization in a stored checkpoint.
    if (encode(config, events).data !== current.data) fail('RECOVERY_REPLAY');
  } catch {
    fail('RECOVERY_REPLAY');
  } finally {
    replaying = false;
    replayEvent = null;
  }

  function exclusive(fn) {
    if (busy) fail('RECOVERY_BUSY');
    if (unusable) fail('RECOVERY_RESTART_REQUIRED');
    busy = true;
    try {
      const latest = readVerified(store);
      if (latest.head !== current.head || latest.data !== current.data) {
        unusable = true;
        fail('RECOVERY_STALE');
      }
      const result = fn();
      const after = readVerified(store);
      if (after.head !== current.head || after.data !== current.data) {
        unusable = true;
        fail('RECOVERY_STALE');
      }
      return result;
    } finally {
      busy = false;
    }
  }

  return Object.freeze({
    move: input => exclusive(() => domain.move(input)),
    reconnect: input => exclusive(() => domain.reconnect(input)),
  });
}

module.exports = { createMemoryChessJournal, recoverChessDomain };
