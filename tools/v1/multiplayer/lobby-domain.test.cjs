'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createLobbyDomain } = require('../domain/lobby/lobby-domain.cjs');
const { createRoomDomain } = require('../domain/room/room-domain.cjs');
const { createBudgetGuard, createSyntheticMeter } = require('../domain/budget/budget-domain.cjs');

const project = 'demo';
const boundary = { expectedProject: project, expectedIssuer: 'demo-issuer', expectedAudience: 'demo-audience' };
const params = { maxRooms: 4, maxCapacity: 4, maxInvitations: 8, maxReceipts: 100 };
const verbs = ['create', 'discover', 'inbox', 'match', 'join', 'invite', 'accept', 'ready', 'lock', 'leave', 'close', 'recover'];

function budget(quotaLimit = 200, extra = {}) {
  return createBudgetGuard({
    project, resource: 'lobby-requests', thresholdProfile: 'general',
    quotaLimit, reservedUnits: 0, meterMaxAgeSeconds: 100, requestsPerPlayer: 100,
    rateWindowSeconds: 100, maxPlayersPerWindow: 10,
    meter: createSyntheticMeter({
      project, resource: 'lobby-requests', startsAt: 1000, endsAt: 1100, observedAt: 1000,
      usedUnits: 0, spentRp: 0, freePlan: true, billingEnabled: false, overageEnabled: false, ...extra,
    }),
    operations: verbs.map(verb => ({ action: 'lobby-' + verb, units: 1, estimatedCostRp: 0 })),
  });
}

function fixture(overrides = {}, options = {}) {
  const log = [];
  const clock = { value: 1000 };
  const sessions = new Map([['proof-a', 'sid-a'], ['proof-b', 'sid-b'], ['proof-c', 'sid-c']]);
  const active = new Map([['a', 'sid-a'], ['b', 'sid-b'], ['c', 'sid-c']]);
  const ports = {
    isAvailable: () => true,
    clock: () => clock.value,
    verifySessionProof(proof) {
      if (!sessions.has(proof)) return null;
      const uid = proof[6];
      return {
        uid, sessionId: sessions.get(proof), project, issuer: 'demo-issuer', audience: 'demo-audience',
        signatureValid: true, active: true, revoked: false, disabled: false, expiresAt: 1100, authTime: 990,
      };
    },
    readRoleAssignment: uid => ({ uid, project, role: 'player' }),
    readLobbySession: ({ uid }) => ({ uid, project, sessionId: active.get(uid), active: true, revoked: false }),
    authorizeLobby: ({ action, actor, room }) =>
      (action !== 'close' || actor.uid === 'a') &&
      (action !== 'lock' || (actor.uid === 'a' && room.members.length === 2 && room.members.every(x => x.ready))),
    planRoom: ({ actor, requestId }) => ({ roomId: 'room-' + actor.uid + '-' + requestId, capacity: 2 }),
    selectRoom: ({ candidates }) => ({ roomId: candidates[0].roomId, version: candidates[0].version }),
    planInvitation: ({ requestId }) => ({ inviteId: 'invite-' + requestId, expiresAt: 1050 }),
    auditHook: event => { log.push(event); return true; },
    ...overrides,
  };
  const lobby = createLobbyDomain({ ...boundary, ports, limits: { ...params, ...options.limits }, budget: options.budget ?? budget() });
  const send = (actor, type, payload = {}) => lobby.handle({ type, proof: actor.startsWith('proof-') ? actor : 'proof-' + actor, payload });
  return { lobby, clock, sessions, active, log, send, ports };
}

function ok(result) {
  assert.equal(result.ok, true, JSON.stringify(result));
  return result.receipt ?? result.data;
}

function rejects(result, code) {
  assert.deepEqual(result, { ok: false, code });
}

function create(ctx, actor = 'a', requestId = 'make', visibility = 'public') {
  return ok(ctx.send(actor, 'create', { gameId: 'demo-game', visibility, requestId }));
}

function join(ctx, actor, room, requestId = 'join', version = room.version) {
  return ctx.send(actor, 'join', { requestId, roomId: room.roomId, version });
}

function invite(ctx, room, recipientUid = 'b', requestId = 'send-invite', version = room.version) {
  return ctx.send('a', 'invite', { requestId, roomId: room.roomId, version, recipientUid });
}

test('M02-B exposes public room summaries and never lists or directly joins a private room', () => {
  const ctx = fixture();
  const pub = create(ctx);
  const priv = create(ctx, 'b', 'hidden', 'private');
  assert.deepEqual(ok(ctx.send('c', 'discover', { gameId: 'demo-game' })), [
    { roomId: pub.roomId, gameId: 'demo-game', visibility: 'public', phase: 'waiting', version: 1, capacity: 2, memberCount: 1 },
  ]);
  rejects(join(ctx, 'c', priv), 'ROOM_UNAVAILABLE');
  rejects(join(ctx, 'c', { ...priv, roomId: 'unknown' }), 'ROOM_UNAVAILABLE');
  rejects(ctx.send('c', 'recover'), 'ROOM_UNAVAILABLE');
  assert.deepEqual(ok(ctx.send('b', 'recover')).members, [{ uid: 'b', ready: false }]);
});

test('M02-B selects only eligible public rooms through an explicit matchmaking port', () => {
  const ctx = fixture();
  const priv = create(ctx, 'a', 'hidden', 'private');
  const pub = create(ctx, 'b', 'open');
  const receipt = ok(ctx.send('c', 'match', { gameId: 'demo-game', requestId: 'match' }));
  assert.equal(receipt.roomId, pub.roomId);
  assert.notEqual(receipt.roomId, priv.roomId);
  assert.equal(ok(ctx.send('c', 'recover')).memberCount, 2);
  const bad = fixture({ selectRoom: () => ({ roomId: 'room-a-private', version: 1 }) });
  create(bad, 'a', 'private', 'private');
  create(bad, 'b', 'public');
  rejects(bad.send('c', 'match', { gameId: 'demo-game', requestId: 'match' }), 'INVALID_SELECTION');
  const noChoice = fixture({ selectRoom: () => null });
  create(noChoice);
  rejects(noChoice.send('c', 'match', { gameId: 'demo-game', requestId: 'match' }), 'NO_MATCH');
});

test('M02-B reuses the same join policy for matchmaking and direct public join', () => {
  const ctx = fixture({ authorizeLobby: ({ action }) => action !== 'join' });
  const room = create(ctx);
  rejects(join(ctx, 'b', room), 'POLICY_DENIED');
  rejects(ctx.send('b', 'match', { gameId: 'demo-game', requestId: 'find' }), 'POLICY_DENIED');
  assert.equal(ok(ctx.send('a', 'recover')).memberCount, 1);
});

test('M02-B invites a bound recipient and consumes a private invitation once', () => {
  const ctx = fixture();
  const room = create(ctx, 'a', 'private', 'private');
  const issued = ok(invite(ctx, room));
  assert.deepEqual(ok(ctx.send('c', 'inbox')), []);
  assert.deepEqual(ok(ctx.send('b', 'inbox')), [
    { inviteId: issued.inviteId, roomId: room.roomId, expiresAt: 1050, version: 2 },
  ]);
  const accept = { inviteId: issued.inviteId, version: 2, requestId: 'accept' };
  rejects(ctx.send('c', 'accept', accept), 'INVITE_UNAVAILABLE');
  const result = ok(ctx.send('b', 'accept', accept));
  assert.equal(result.version, 3);
  assert.deepEqual(ctx.send('b', 'accept', accept), { ok: true, replay: true, receipt: result });
  rejects(ctx.send('b', 'accept', { ...accept, requestId: 'another' }), 'INVITE_UNAVAILABLE');
  assert.deepEqual(ok(ctx.send('b', 'inbox')), []);
  assert.equal(ok(ctx.send('b', 'recover')).memberCount, 2);
  assert.ok(ctx.log.every(event => Object.isFrozen(event) && !Object.hasOwn(event, 'inviteId') &&
    !Object.hasOwn(event, 'sessionId') && !Object.hasOwn(event, 'proof')));
});

test('M02-B denies expiration, nonmember invitation, and invitations to a closed room', () => {
  const ctx = fixture();
  const room = create(ctx, 'a', 'private', 'private');
  rejects(ctx.send('b', 'invite', { roomId: room.roomId, recipientUid: 'c', version: 1, requestId: 'fake' }), 'ROOM_UNAVAILABLE');
  const issued = ok(invite(ctx, room));
  ctx.clock.value = 1050;
  rejects(ctx.send('b', 'accept', { inviteId: issued.inviteId, version: 2, requestId: 'expired' }), 'INVITE_UNAVAILABLE');
  assert.deepEqual(ok(ctx.send('b', 'inbox')), []);
  const closed = fixture();
  const marked = create(closed, 'a', 'private', 'private');
  const pending = ok(invite(closed, marked));
  ok(closed.send('a', 'close', { roomId: marked.roomId, version: 2, requestId: 'close' }));
  rejects(closed.send('b', 'accept', { inviteId: pending.inviteId, version: 3, requestId: 'late' }), 'INVITE_UNAVAILABLE');
});

test('M02-B does not revive a departed inviter’s pending invitation after rejoining', () => {
  // Keep one synthetic seat open both when issuing and when accepting.
  const ctx = fixture({ planRoom: () => ({ roomId: 'demo-invite-rejoin', capacity: 3 }) });
  const room = create(ctx);
  const joined = ok(join(ctx, 'b', room));
  const issued = ok(invite(ctx, room, 'c', 'pending', joined.version));
  assert.deepEqual(ok(ctx.send('c', 'inbox')), [
    { inviteId: issued.inviteId, roomId: room.roomId, expiresAt: 1050, version: issued.version },
  ]);
  const left = ok(ctx.send('a', 'leave', { roomId: room.roomId, version: issued.version, requestId: 'leave-a' }));
  const rejoined = ok(join(ctx, 'a', room, 'rejoin-a', left.version));
  const recovered = ok(ctx.send('a', 'recover'));
  assert.equal(recovered.memberCount, 2);
  assert.equal(recovered.capacity, 3);
  assert.equal(recovered.version, rejoined.version);
  assert.ok(ctx.clock.value < 1050);
  assert.deepEqual(ok(ctx.send('c', 'inbox')), []);
  rejects(ctx.send('c', 'accept', { inviteId: issued.inviteId, version: rejoined.version, requestId: 'old-invite' }),
    'INVITE_UNAVAILABLE');
});

test('M02-B prevents parallel membership across create, direct join, matching and invited acceptance', () => {
  const ctx = fixture();
  const room = create(ctx);
  const next = create(ctx, 'b', 'second');
  const issued = ok(invite(ctx, room, 'c'));
  ok(join(ctx, 'c', next));
  rejects(ctx.send('c', 'create', { requestId: 'new', gameId: 'demo-game', visibility: 'public' }), 'ALREADY_IN_ROOM');
  rejects(join(ctx, 'c', room, 'other', 2), 'ALREADY_IN_ROOM');
  rejects(ctx.send('c', 'match', { requestId: 'find', gameId: 'demo-game' }), 'ALREADY_IN_ROOM');
  rejects(ctx.send('c', 'accept', { inviteId: issued.inviteId, version: 2, requestId: 'enter' }), 'ALREADY_IN_ROOM');
  assert.equal(ok(ctx.send('c', 'recover')).roomId, next.roomId);
});

test('M02-B enforces configured capacity and stale-version checks without dropping existing members', () => {
  const ctx = fixture();
  const room = create(ctx);
  ok(join(ctx, 'b', room));
  rejects(join(ctx, 'c', room, 'fill', 2), 'ROOM_FULL');
  rejects(ctx.send('a', 'ready', { requestId: 'stale', roomId: room.roomId, ready: true, version: 1 }), 'VERSION_CONFLICT');
  assert.equal(ok(ctx.send('a', 'recover')).memberCount, 2);
  const bad = fixture({ planRoom: () => ({ roomId: 'bad-limit', capacity: 5 }) });
  rejects(bad.send('a', 'create', { gameId: 'demo-game', visibility: 'public', requestId: 'create' }), 'POLICY_UNAVAILABLE');
});

test('M02-B readiness belongs to the authenticated player and locking requires the injected policy', () => {
  const ctx = fixture();
  const room = create(ctx);
  ok(join(ctx, 'b', room));
  rejects(ctx.send('a', 'lock', { roomId: room.roomId, version: 2, requestId: 'too-early' }), 'POLICY_DENIED');
  rejects(ctx.send('a', 'ready', { roomId: room.roomId, version: 2, requestId: 'forge', ready: true, uid: 'b' }), 'INVALID_REQUEST');
  ok(ctx.send('a', 'ready', { roomId: room.roomId, version: 2, requestId: 'ready-a', ready: true }));
  ok(ctx.send('b', 'ready', { roomId: room.roomId, version: 3, requestId: 'ready-b', ready: true }));
  assert.equal(ctx.lobby.readLockedRoster(room.roomId, 4), null);
  ok(ctx.send('a', 'lock', { roomId: room.roomId, version: 4, requestId: 'lock' }));
  assert.equal(ctx.lobby.readLockedRoster(room.roomId, 4), null);
  const locked = ctx.lobby.readLockedRoster(room.roomId, 5);
  assert.deepEqual(locked.members, [{ uid: 'a', ready: true }, { uid: 'b', ready: true }]);
  assert.throws(() => { locked.members[0].ready = false; }, TypeError);
  for (const [type, extra] of [['ready', { ready: false }], ['leave', {}], ['close', {}]]) {
    rejects(ctx.send('a', type, { requestId: type, roomId: room.roomId, version: 5, ...extra }), 'ROOM_UNAVAILABLE');
  }
  assert.equal(ok(ctx.send('a', 'recover')).phase, 'locked');

  const match = createRoomDomain({
    ...boundary, limits: { maxRooms: 1, maxMembers: 2, maxCells: 1, maxEvents: 1 },
    ports: { ...ctx.ports, readRoomSession: () => null, advanceMatch: () => false },
  });
  assert.equal(match.registerRoom({
    roomId: locked.roomId, matchId: 'demo-match', members: locked.members.map(member => member.uid),
    initialState: { position: [null], turnUid: 'a' },
  }).ok, true);
});

test('M02-B waiting lifecycle releases memberships on authorized leave or close without active-match quit', () => {
  const ctx = fixture();
  const room = create(ctx);
  rejects(ctx.send('a', 'leave', { requestId: 'last', roomId: room.roomId, version: 1 }), 'ROOM_CLOSE_REQUIRED');
  ok(join(ctx, 'b', room));
  rejects(ctx.send('b', 'close', { requestId: 'no-close', roomId: room.roomId, version: 2 }), 'POLICY_DENIED');
  const leave = { requestId: 'leave', roomId: room.roomId, version: 2 };
  const result = ok(ctx.send('b', 'leave', leave));
  assert.deepEqual(ctx.send('b', 'leave', leave), { ok: true, replay: true, receipt: result });
  rejects(ctx.send('b', 'recover'), 'ROOM_UNAVAILABLE');
  const other = create(ctx, 'b', 'new-room');
  assert.notEqual(other.roomId, room.roomId);
  ok(ctx.send('a', 'close', { requestId: 'close', roomId: room.roomId, version: 3 }));
  rejects(ctx.send('a', 'recover'), 'ROOM_UNAVAILABLE');
  assert.equal(create(ctx, 'a', 'another-room').version, 1);
  rejects(ctx.send('a', 'quit', {}), 'ACTION_FORBIDDEN');
});

test('M02-B idempotency rejects request collisions and cannot replay across actors', () => {
  const ctx = fixture();
  const room = create(ctx);
  const repeat = { gameId: 'demo-game', visibility: 'public', requestId: 'make' };
  assert.deepEqual(ctx.send('a', 'create', repeat), { ok: true, replay: true, receipt: room });
  rejects(ctx.send('a', 'create', { ...repeat, visibility: 'private' }), 'REQUEST_CONFLICT');
  assert.notEqual(ok(ctx.send('b', 'create', repeat)).roomId, room.roomId);
  assert.equal(ok(ctx.send('a', 'recover')).version, 1);
});

test('M02-B current M11/lobby session gates recovery and replay after rotation', () => {
  const ctx = fixture();
  create(ctx);
  ctx.sessions.set('proof-a-new', 'sid-a-new');
  ctx.active.set('a', 'sid-a-new');
  rejects(ctx.send('a', 'recover'), 'LOBBY_SESSION_DENIED');
  rejects(ctx.send('a', 'create', { gameId: 'demo-game', visibility: 'public', requestId: 'make' }), 'LOBBY_SESSION_DENIED');
  assert.equal(ok(ctx.send('proof-a-new', 'recover')).version, 1);
  ctx.clock.value = 1100;
  rejects(ctx.send('proof-a-new', 'recover'), 'INVALID_SESSION');
});

test('M02-B checks session again after policy evaluation and before changing room state', () => {
  let ctx;
  ctx = fixture({ planRoom() {
    ctx.active.set('a', 'another-session');
    return { roomId: 'during-policy', capacity: 2 };
  } });
  rejects(ctx.send('a', 'create', { gameId: 'demo-game', visibility: 'public', requestId: 'new' }), 'LOBBY_SESSION_DENIED');
  assert.deepEqual(ok(ctx.send('b', 'discover', { gameId: 'demo-game' })), []);
});

test('M02-B denies accept if the invitation expires during policy evaluation', () => {
  let ctx;
  ctx = fixture({ authorizeLobby: ({ action }) => {
    if (action === 'accept') ctx.clock.value = 1050;
    return true;
  } });
  const room = create(ctx);
  const issued = ok(invite(ctx, room));
  rejects(ctx.send('b', 'accept', { inviteId: issued.inviteId, version: 2, requestId: 'accept' }), 'INVITE_UNAVAILABLE');
  assert.equal(ok(ctx.send('a', 'recover')).memberCount, 1);
});

test('M02-B audit, gateway and async policy failure do not commit changes', () => {
  let auditOk = false;
  const ctx = fixture({ auditHook: () => auditOk });
  const payload = { gameId: 'demo-game', visibility: 'public', requestId: 'make' };
  rejects(ctx.send('a', 'create', payload), 'AUDIT_FAILED');
  auditOk = Promise.resolve(true);
  rejects(ctx.send('a', 'create', payload), 'AUDIT_FAILED');
  auditOk = true;
  const room = ok(ctx.send('a', 'create', payload));
  assert.equal(room.version, 1);
  rejects(fixture({ isAvailable: () => false }).send('a', 'create', payload), 'GATEWAY_UNAVAILABLE');
  rejects(fixture({ authorizeLobby: async () => true }).send('a', 'create', payload), 'POLICY_UNAVAILABLE');
  rejects(fixture({ authorizeLobby: () => 'true' }).send('a', 'create', payload), 'POLICY_DENIED');
});

test('M02-B honors M08-A exhausted or invalid budget before invoking lobby policy', () => {
  let calls = 0;
  const ctx = fixture({ authorizeLobby: () => { calls += 1; return true; } }, { budget: budget(1) });
  ok(ctx.send('a', 'discover', { gameId: 'demo-game' }));
  rejects(ctx.send('a', 'create', { gameId: 'demo-game', visibility: 'public', requestId: 'create' }), 'BUDGET_DENIED');
  assert.equal(calls, 0);
  const invalid = fixture({}, { budget: budget(10, { billingEnabled: true }) });
  rejects(invalid.send('a', 'discover', { gameId: 'demo-game' }), 'BUDGET_DENIED');
});

test('M02-B keeps replay receipts bounded and never evicts the old entry to admit another write', () => {
  const ctx = fixture({}, { limits: { maxReceipts: 1 } });
  const room = create(ctx);
  rejects(join(ctx, 'b', room), 'RECEIPT_CAPACITY');
  const retry = ctx.send('a', 'create', { gameId: 'demo-game', visibility: 'public', requestId: 'make' });
  assert.deepEqual(retry, { ok: true, replay: true, receipt: room });
  assert.equal(ok(ctx.send('a', 'recover')).memberCount, 1);
});

test('M02-B rejects malformed request data without invoking getters or accepting caller authority', () => {
  const ctx = fixture();
  let touched = false;
  const get = Object.defineProperty({ gameId: 'demo-game', visibility: 'public', requestId: 'x' }, 'gameId', {
    get() { touched = true; },
  });
  const proxy = new Proxy({}, { ownKeys() { touched = true; return []; } });
  for (const payload of [
    get, proxy, { gameId: 'demo-game', visibility: 'public', requestId: 'x', capacity: 4 },
    { gameId: 'demo-game', visibility: 'secret', requestId: 'x' },
  ]) rejects(ctx.send('a', 'create', payload), 'INVALID_REQUEST');
  assert.equal(touched, false);
});
