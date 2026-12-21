'use strict';

const { createGatewayRequest, GatewayError, identifier, record, validProof } = require('../gateway/gateway-ports.cjs');
const { createSessionAuthority, SecurityError } = require('../security/security-domain.cjs');

const PORTS = [
  'isAvailable', 'clock', 'verifySessionProof', 'readRoleAssignment', 'readLobbySession', 'auditHook',
  'authorizeLobby', 'planRoom', 'selectRoom', 'planInvitation',
];
const LIMITS = ['maxRooms', 'maxCapacity', 'maxInvitations', 'maxReceipts'];
const TYPES = new Map([
  ['discover', { fields: ['gameId'] }], ['inbox', { fields: [] }], ['recover', { fields: [] }],
  ['create', { fields: ['gameId', 'visibility'], write: true }],
  ['match', { fields: ['gameId'], write: true }],
  ['join', { fields: ['roomId', 'version'], write: true }],
  ['invite', { fields: ['roomId', 'version', 'recipientUid'], write: true }],
  ['accept', { fields: ['inviteId', 'version'], write: true }],
  ['ready', { fields: ['roomId', 'version', 'ready'], write: true }],
  ['lock', { fields: ['roomId', 'version'], write: true }],
  ['leave', { fields: ['roomId', 'version'], write: true }],
  ['close', { fields: ['roomId', 'version'], write: true }],
]);

function natural(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function stop(code) {
  throw new GatewayError(code);
}

function reject(code) {
  return Object.freeze({ ok: false, code });
}

function validPayload(field, value) {
  if (field === 'version') return natural(value);
  if (field === 'ready') return typeof value === 'boolean';
  if (field === 'visibility') return value === 'public' || value === 'private';
  return identifier(value);
}

function summary(room) {
  const { roomId, gameId, visibility, phase, version, capacity } = room;
  return Object.freeze({ roomId, gameId, visibility, phase, version, capacity, memberCount: room.members.size });
}

function roster(room) {
  return Object.freeze([...room.members].map(([uid, ready]) => Object.freeze({ uid, ready })));
}

function memberView(room) {
  return Object.freeze({ ...summary(room), members: roster(room) });
}

function currentLobbySession(raw, actor) {
  const binding = record(raw, ['project', 'uid', 'sessionId', 'active', 'revoked'], true);
  return binding && binding.project === actor.project && binding.uid === actor.uid &&
    binding.sessionId === actor.sessionId && binding.active === true && binding.revoked === false;
}

// One process holds the lobby index, rooms, invitations and receipts. The
// enclosing authority supplies explicit policy decisions and an M08-A guard.
function createLobbyDomain({ expectedProject, expectedIssuer, expectedAudience, limits, ports, budget } = {}) {
  const cap = record(limits, LIMITS, true);
  const configured = record(ports, PORTS);
  const guard = record(budget, ['admit']);
  if (!cap || LIMITS.some(key => !natural(cap[key]) || cap[key] === 0) ||
      !configured || PORTS.some(name => typeof configured[name] !== 'function') ||
      !guard || typeof guard.admit !== 'function') throw new TypeError('INVALID_LOBBY_CONFIG');

  const rooms = new Map();
  const memberships = new Map();
  const invitations = new Map();
  const receipts = new Map();
  let busy = false;

  function handle(raw) {
    if (busy) return reject('LOBBY_BUSY');
    const request = record(raw, ['type', 'proof', 'payload'], true);
    if (!request) return reject('INVALID_REQUEST');
    const type = TYPES.get(request.type);
    if (!type) return reject('ACTION_FORBIDDEN');
    if (!validProof(request.proof)) return reject('INVALID_SESSION');
    const fields = type.write ? ['requestId', ...type.fields] : type.fields;
    const payload = record(request.payload, fields, true);
    if (!payload || fields.some(field => !validPayload(field, payload[field]))) return reject('INVALID_REQUEST');
    Object.freeze(payload);

    busy = true;
    const gateway = createGatewayRequest({ ...configured, budget: guard.admit });
    try {
      let time;
      const authority = createSessionAuthority({
        expectedProject, expectedIssuer, expectedAudience,
        clock() { time = gateway.call('clock', []); return time; },
        verifySessionProof: (...args) => gateway.call('verifySessionProof', args),
        readRoleAssignment: (...args) => gateway.call('readRoleAssignment', args),
      });
      function verify() {
        gateway.requireAvailable();
        const principal = authority.authenticate(request.proof);
        if (!identifier(principal.sessionId)) stop('INVALID_SESSION');
        const key = Object.freeze({ project: principal.project, uid: principal.uid });
        if (!currentLobbySession(gateway.call('readLobbySession', [key]), principal)) stop('LOBBY_SESSION_DENIED');
        return principal;
      }

      const actor = verify();
      const beganAt = time;
      const principal = Object.freeze({ uid: actor.uid, role: actor.role });
      const admission = record(gateway.call('budget', [
        Object.freeze({ project: actor.project, playerId: actor.uid, action: 'lobby-' + request.type }), time,
      ], 'BUDGET_UNAVAILABLE'), ['allowed']);
      if (admission?.allowed !== true) stop('BUDGET_DENIED');

      function allowed(action, room) {
        return gateway.call('authorizeLobby', [Object.freeze({
          action, actor: principal, payload, now: time,
          ...(room ? { room: memberView(room) } : {}),
        })], 'POLICY_UNAVAILABLE') === true;
      }

      function authorize(action, room) {
        if (!allowed(action, room)) stop('POLICY_DENIED');
      }

      function audit(action, room) {
        gateway.requireAvailable();
        gateway.audit({ action: 'lobby-' + action, actorUid: actor.uid, ...(room ? {
          roomId: room.roomId, version: room.version,
        } : {}) });
      }

      function verifyUnchangedSession() {
        const latest = verify();
        if (time < beganAt || latest.uid !== actor.uid || latest.role !== actor.role ||
            latest.sessionId !== actor.sessionId) stop('LOBBY_SESSION_DENIED');
      }

      const occupied = memberships.get(actor.uid);
      function requireFree() {
        if (occupied !== undefined) stop('ALREADY_IN_ROOM');
      }

      function openRoom(id, access) {
        const room = rooms.get(id);
        if (!room || room.phase !== 'waiting' ||
            (access === 'public' && room.visibility !== 'public') ||
            (access === 'member' && occupied !== id)) stop('ROOM_UNAVAILABLE');
        return room;
      }

      function next(room, version) {
        if (room.version !== version) stop('VERSION_CONFLICT');
        if (room.version === Number.MAX_SAFE_INTEGER) stop('VERSION_EXHAUSTED');
        return { ...room, version: room.version + 1, members: new Map(room.members) };
      }

      function eligibleRooms({ availableOnly }) {
        return Object.freeze([...rooms.values()].filter(room => room.phase === 'waiting' &&
          room.visibility === 'public' && room.gameId === payload.gameId &&
          (!availableOnly || room.members.size < room.capacity) && allowed('discover', room)).map(summary));
      }

      function liveInvitation(invite) {
        if (!invite || invite.recipientUid !== actor.uid || invite.used || time >= invite.expiresAt) return false;
        const room = rooms.get(invite.roomId);
        return room?.phase === 'waiting' && room.members.has(invite.inviterUid);
      }

      if (!type.write) {
        let data;
        let room;
        if (request.type === 'discover') {
          data = eligibleRooms({ availableOnly: false });
        } else if (request.type === 'inbox') {
          authorize('inbox');
          data = Object.freeze([...invitations.values()].filter(invite => liveInvitation(invite) &&
            allowed('view-invite', rooms.get(invite.roomId))).map(invite => Object.freeze({
            inviteId: invite.inviteId, roomId: invite.roomId, expiresAt: invite.expiresAt,
            version: rooms.get(invite.roomId).version,
          })));
        } else {
          room = rooms.get(occupied);
          if (!room || room.phase === 'closed' || !room.members.has(actor.uid)) stop('ROOM_UNAVAILABLE');
          authorize('recover', room);
          data = memberView(room);
        }
        verifyUnchangedSession();
        if (request.type === 'inbox') data = Object.freeze(data.filter(entry => time < entry.expiresAt));
        audit(request.type, room);
        return Object.freeze({ ok: true, data });
      }

      const receiptKey = actor.uid + '/' + payload.requestId;
      const fingerprint = JSON.stringify([request.type, payload]);
      const original = receipts.get(receiptKey);
      if (original) {
        if (original.fingerprint !== fingerprint) stop('REQUEST_CONFLICT');
        const room = rooms.get(original.receipt.roomId);
        // Terminal retries may return their own receipt after membership is gone.
        if (occupied !== room?.roomId && request.type !== 'leave' && request.type !== 'close') stop('ROOM_UNAVAILABLE');
        authorize('replay', occupied === room?.roomId ? room : undefined);
        verifyUnchangedSession();
        audit('replay', occupied === room?.roomId ? room : undefined);
        return Object.freeze({ ok: true, replay: true, receipt: original.receipt });
      }
      if (receipts.size >= cap.maxReceipts) stop('RECEIPT_CAPACITY');

      let draft;
      let invitation;
      let deadline;
      let removed;
      let added = false;

      function join(room, version, action) {
        requireFree();
        if (room.members.size >= room.capacity) stop('ROOM_FULL');
        draft = next(room, version);
        authorize(action, room);
        draft.members.set(actor.uid, false);
        added = true;
      }

      switch (request.type) {
        case 'create': {
          requireFree();
          if (rooms.size >= cap.maxRooms) stop('ROOM_CAPACITY');
          authorize('create');
          const plan = record(gateway.call('planRoom', [Object.freeze({
            actor: principal, gameId: payload.gameId, visibility: payload.visibility, requestId: payload.requestId,
          })], 'POLICY_UNAVAILABLE'), ['roomId', 'capacity'], true);
          if (!plan || !identifier(plan.roomId) || !natural(plan.capacity) ||
              plan.capacity === 0 || plan.capacity > cap.maxCapacity) stop('POLICY_UNAVAILABLE');
          if (rooms.has(plan.roomId)) stop('ROOM_EXISTS');
          draft = {
            roomId: plan.roomId, gameId: payload.gameId, visibility: payload.visibility,
            phase: 'waiting', version: 1, capacity: plan.capacity, members: new Map([[actor.uid, false]]),
          };
          added = true;
          break;
        }
        case 'match': {
          requireFree();
          authorize('match');
          const candidates = eligibleRooms({ availableOnly: true });
          if (candidates.length === 0) stop('NO_MATCH');
          const choice = gateway.call('selectRoom', [Object.freeze({ actor: principal, gameId: payload.gameId, candidates })],
            'POLICY_UNAVAILABLE');
          if (choice === null) stop('NO_MATCH');
          const selected = record(choice, ['roomId', 'version'], true);
          if (!selected || !candidates.some(room => room.roomId === selected.roomId && room.version === selected.version)) {
            stop('INVALID_SELECTION');
          }
          join(openRoom(selected.roomId, 'public'), selected.version, 'join');
          break;
        }
        case 'join':
          join(openRoom(payload.roomId, 'public'), payload.version, 'join');
          break;
        case 'accept': {
          const invite = invitations.get(payload.inviteId);
          if (!liveInvitation(invite)) stop('INVITE_UNAVAILABLE');
          join(openRoom(invite.roomId), payload.version, 'accept');
          invitation = { ...invite, used: true };
          deadline = invite.expiresAt;
          break;
        }
        default: {
          const room = openRoom(payload.roomId, 'member');
          draft = next(room, payload.version);
          authorize(request.type, room);
          if (request.type === 'invite') {
            if (invitations.size >= cap.maxInvitations) stop('INVITE_CAPACITY');
            if (payload.recipientUid === actor.uid || memberships.has(payload.recipientUid)) stop('INVITE_UNAVAILABLE');
            if (room.members.size >= room.capacity) stop('ROOM_FULL');
            const plan = record(gateway.call('planInvitation', [Object.freeze({
              actor: principal, room: summary(room), recipientUid: payload.recipientUid, now: time,
              requestId: payload.requestId,
            })], 'POLICY_UNAVAILABLE'), ['inviteId', 'expiresAt'], true);
            if (!plan || !identifier(plan.inviteId) || !natural(plan.expiresAt) || plan.expiresAt <= time) {
              stop('POLICY_UNAVAILABLE');
            }
            if (invitations.has(plan.inviteId)) stop('INVITE_EXISTS');
            invitation = { ...plan, roomId: room.roomId, inviterUid: actor.uid, recipientUid: payload.recipientUid, used: false };
            deadline = plan.expiresAt;
          } else if (request.type === 'ready') {
            draft.members.set(actor.uid, payload.ready);
          } else if (request.type === 'lock') {
            draft.phase = 'locked';
          } else if (request.type === 'leave') {
            if (draft.members.size === 1) stop('ROOM_CLOSE_REQUIRED');
            draft.members.delete(actor.uid);
            removed = [actor.uid];
          } else if (request.type === 'close') {
            removed = [...draft.members.keys()];
            draft.members.clear();
            draft.phase = 'closed';
          }
          break;
        }
      }

      verifyUnchangedSession();
      if (deadline !== undefined && time >= deadline) stop('INVITE_UNAVAILABLE');
      audit(request.type, draft);
      const receipt = Object.freeze({
        type: request.type, requestId: payload.requestId, roomId: draft.roomId, version: draft.version,
        ...(request.type === 'invite' ? { inviteId: invitation.inviteId } : {}),
      });
      rooms.set(draft.roomId, draft);
      if (added) memberships.set(actor.uid, draft.roomId);
      if (removed) {
        const departing = new Set(removed);
        for (const uid of departing) memberships.delete(uid);
        for (const entry of invitations.values()) {
          if (entry.roomId === draft.roomId && departing.has(entry.inviterUid)) entry.used = true;
        }
      }
      if (invitation) invitations.set(invitation.inviteId, invitation);
      receipts.set(receiptKey, { fingerprint, receipt });
      return Object.freeze({ ok: true, replay: false, receipt });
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

  // Trusted composition can seed M02-A from the locked roster, using an
  // explicitly chosen match ID and initial state. No second store is mutated.
  function readLockedRoster(roomId, version) {
    if (busy || !identifier(roomId) || !natural(version)) return null;
    const room = rooms.get(roomId);
    if (!room || room.phase !== 'locked' || room.version !== version) return null;
    return Object.freeze({ roomId, gameId: room.gameId, version, members: roster(room) });
  }

  return Object.freeze({ handle, readLockedRoster });
}

module.exports = { createLobbyDomain };
