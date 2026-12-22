'use strict';

const { types: { isProxy } } = require('node:util');
const { createGatewayRequest, GatewayError, identifier, record, validProof } = require('../gateway/gateway-ports.cjs');
const { createSessionAuthority, SecurityError } = require('../security/security-domain.cjs');
const { createHumanGapleDomain } = require('../gaple/gaple-domain.cjs');

const PORTS = [
  'isAvailable', 'clock', 'verifySessionProof', 'readRoleAssignment',
  'readRoomSession', 'advanceMatch', 'auditHook',
];
const LIMITS = ['maxRooms', 'maxMembers', 'maxCells', 'maxEvents'];

function natural(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function reject(code) {
  return Object.freeze({ ok: false, code });
}

function readArray(value, limit, valid) {
  if (isProxy(value) || !Array.isArray(value) || value.length === 0 || value.length > limit) return null;
  const copy = [];
  for (let i = 0; i < value.length; i += 1) {
    const property = Object.getOwnPropertyDescriptor(value, i);
    if (!property || !Object.hasOwn(property, 'value') || !valid(property.value)) return null;
    copy.push(property.value);
  }
  return Object.freeze(copy);
}

function readState(value, members, maxCells) {
  const state = record(value, ['turnUid', 'position'], true);
  if (!state || !members.has(state.turnUid)) return null;
  const position = readArray(state.position, maxCells, cell => cell === null || identifier(cell));
  return position && Object.freeze({ turnUid: state.turnUid, position });
}

// Compose the unpublished domain. The lobby publishes it with the roster.
function prepareHumanGapleMatch({ project, roomId, capacity, players, plan }, ports) {
  const input = record(plan, ['matchId', 'deck'], true);
  const seats = readArray(players, 4, identifier);
  const deck = input && readArray(input.deck, 28, natural);
  if (!input || !identifier(input.matchId) || !seats || !deck) throw new GatewayError('MATCH_UNAVAILABLE');
  try {
    const match = createHumanGapleDomain({
      project, roomId, matchId: input.matchId, players: seats, capacity, deck,
    }, ports);
    return Object.freeze({ matchId: input.matchId, match });
  } catch {
    throw new GatewayError('MATCH_UNAVAILABLE');
  }
}

function sessionBound(binding, actor, room) {
  const current = record(binding, ['project', 'roomId', 'matchId', 'uid', 'sessionId', 'active', 'revoked'], true);
  return current && current.project === actor.project && current.roomId === room.roomId &&
    current.matchId === room.matchId && current.uid === actor.uid && current.sessionId === actor.sessionId &&
    current.active === true && current.revoked === false;
}

// One synthetic authority owns room state for its lifetime. There is no
// storage, transport, session issuance, matchmaking or match-rule fallback.
function createRoomDomain({ expectedProject, expectedIssuer, expectedAudience, limits, ports } = {}) {
  const cap = record(limits, LIMITS, true);
  const configured = record(ports, PORTS);
  if (!cap || LIMITS.some(key => !natural(cap[key]) || cap[key] === 0) ||
      !configured || PORTS.some(key => typeof configured[key] !== 'function')) {
    throw new TypeError('INVALID_ROOM_CONFIG');
  }
  const rooms = new Map();
  let busy = false;

  function registerRoom(raw) {
    // Trusted seeding only. A client request cannot reach this method.
    if (busy) return reject('ROOM_BUSY');
    const seed = record(raw, ['roomId', 'matchId', 'members', 'initialState'], true);
    if (!seed || !identifier(seed.roomId) || !identifier(seed.matchId)) return reject('INVALID_ROOM');
    if (rooms.has(seed.roomId)) return reject('ROOM_EXISTS');
    if (rooms.size >= cap.maxRooms) return reject('ROOM_CAPACITY');
    const memberIds = readArray(seed.members, cap.maxMembers, identifier);
    if (!memberIds) return reject('INVALID_ROOM');
    const members = new Set(memberIds);
    if (members.size !== memberIds.length) return reject('INVALID_ROOM');
    const state = readState(seed.initialState, members, cap.maxCells);
    if (!state) return reject('INVALID_ROOM');
    rooms.set(seed.roomId, { roomId: seed.roomId, matchId: seed.matchId, members, state, journal: [], seen: new Map() });
    return Object.freeze({ ok: true, roomId: seed.roomId, matchId: seed.matchId });
  }

  function handle(raw) {
    if (busy) return reject('ROOM_BUSY');
    const envelope = record(raw, ['type', 'proof', 'roomId', 'matchId', 'payload'], true);
    if (!envelope || !identifier(envelope.roomId) || !identifier(envelope.matchId)) return reject('INVALID_REQUEST');
    if (!validProof(envelope.proof)) return reject('INVALID_SESSION');
    const reconnect = envelope.type === 'reconnect';
    if (!reconnect && envelope.type !== 'submit') return reject('ACTION_FORBIDDEN');
    const payload = record(envelope.payload, reconnect ? ['lastSeq'] : ['eventId', 'seq', 'action'], true);
    if (!payload || (reconnect ? !natural(payload.lastSeq) :
      !identifier(payload.eventId) || !identifier(payload.action) || !natural(payload.seq) || payload.seq === 0)) {
      return reject('INVALID_REQUEST');
    }

    busy = true;
    const gateway = createGatewayRequest(configured);
    try {
      const authority = createSessionAuthority({
        expectedProject, expectedIssuer, expectedAudience,
        clock: () => gateway.call('clock', []),
        verifySessionProof: (...args) => gateway.call('verifySessionProof', args),
        readRoleAssignment: (...args) => gateway.call('readRoleAssignment', args),
      });
      gateway.requireAvailable();
      const actor = authority.authenticate(envelope.proof);
      const room = rooms.get(envelope.roomId);

      function checkAccess(principal) {
        if (!room || room.matchId !== envelope.matchId || !room.members.has(principal.uid)) {
          throw new GatewayError('ROOM_UNAVAILABLE');
        }
        if (!identifier(principal.sessionId)) throw new GatewayError('INVALID_SESSION');
        const key = Object.freeze({ project: principal.project, roomId: room.roomId, matchId: room.matchId, uid: principal.uid });
        if (!sessionBound(gateway.call('readRoomSession', [key]), principal, room)) {
          throw new GatewayError('ROOM_SESSION_DENIED');
        }
      }

      function audit(action, seq) {
        gateway.requireAvailable();
        gateway.audit({ action, actorUid: actor.uid, roomId: room.roomId, matchId: room.matchId, seq });
      }

      checkAccess(actor);
      const current = room.journal.length;
      if (reconnect) {
        if (payload.lastSeq > current) return reject('CURSOR_AHEAD');
        const events = Object.freeze(room.journal.slice(payload.lastSeq));
        const snapshot = Object.freeze({ seq: current, ...room.state });
        audit('room-reconnect', current);
        return Object.freeze({ ok: true, snapshot, events });
      }

      const existing = room.seen.get(payload.eventId);
      if (existing) {
        if (existing.actorUid !== actor.uid || existing.ack.seq !== payload.seq || existing.action !== payload.action) {
          return reject('EVENT_CONFLICT');
        }
        audit('room-event-replay', payload.seq);
        return Object.freeze({ ok: true, replay: true, event: existing.ack });
      }
      if (payload.seq <= current) return reject('EVENT_STALE');
      if (payload.seq !== current + 1) return reject('EVENT_GAP');
      if (current >= cap.maxEvents) return reject('JOURNAL_CAPACITY');
      if (room.state.turnUid !== actor.uid) return reject('TURN_FORBIDDEN');

      const decision = gateway.call('advanceMatch', [Object.freeze({
        roomId: room.roomId, matchId: room.matchId, actorUid: actor.uid,
        action: payload.action, state: room.state,
      })], 'MATCH_UNAVAILABLE');
      if (decision === false) return reject('ACTION_FORBIDDEN');
      const next = readState(decision, room.members, cap.maxCells);
      if (!next) return reject('MATCH_UNAVAILABLE');

      // Bind the commit to the same still-current identity and room session.
      const latest = authority.authenticate(envelope.proof);
      if (latest.uid !== actor.uid || latest.role !== actor.role || latest.sessionId !== actor.sessionId) {
        return reject('ROOM_SESSION_DENIED');
      }
      checkAccess(latest);
      audit('room-event-commit', payload.seq);
      const ack = Object.freeze({ eventId: payload.eventId, seq: payload.seq });
      room.state = next;
      room.journal.push(ack);
      room.seen.set(payload.eventId, { actorUid: actor.uid, action: payload.action, ack });
      return Object.freeze({ ok: true, replay: false, event: ack });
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

  return Object.freeze({ registerRoom, handle });
}

module.exports = { createRoomDomain, prepareHumanGapleMatch };
