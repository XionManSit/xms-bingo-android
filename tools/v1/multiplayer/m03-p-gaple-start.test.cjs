'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createLobbyDomain } = require('../domain/lobby/lobby-domain.cjs');
const { prepareHumanGapleMatch } = require('../domain/room/room-domain.cjs');
const { createGapleDomain } = require('../domain/gaple/gaple-domain.cjs');
const { observe, playGapleAiTurn } = require('../domain/gaple/gaple-ai.cjs');

const project = 'fixture-project';
const issuer = 'fixture-issuer';
const audience = 'fixture-audience';
const limits = { maxRooms: 6, maxCapacity: 4, maxInvitations: 6, maxReceipts: 100 };
const deck = Object.freeze(Array.from({ length: 49 }, (_, tile) => tile).filter(tile => Math.floor(tile / 7) <= tile % 7));
const players = ['alice', 'bob', 'carol', 'dani', 'outside'];

function fixture({ initialCapacity = 2, withGaple = true, cap = limits } = {}) {
  const sessionIds = new Map(players.map(uid => [uid, 'session-' + uid]));
  const bindings = new Map();
  const audits = [];
  const plans = [];
  const hooks = {
    plan: ({ room }) => ({ matchId: 'match-' + room.roomId, deck }),
    startAudit: () => true,
    policy: () => true,
  };
  const ports = {
    isAvailable: () => true,
    clock: () => 1000,
    verifySessionProof(proof) {
      const uid = proof.replace(/^proof-/, '');
      const sessionId = sessionIds.get(uid);
      if (!sessionId || !proof.startsWith('proof-')) return null;
      return {
        project, uid, issuer, audience, sessionId, signatureValid: true, active: true, revoked: false,
        disabled: false, expiresAt: 1100, authTime: 990,
      };
    },
    readRoleAssignment: uid => ({ project, uid, role: uid === 'bob' ? 'admin-primary' : 'player' }),
    readLobbySession: ({ uid }) => ({
      project, uid, sessionId: sessionIds.get(uid), active: true, revoked: false,
    }),
    authorizeLobby: context => hooks.policy(context),
    planRoom: ({ requestId }) => ({ roomId: 'room-' + requestId, capacity: initialCapacity }),
    selectRoom: ({ candidates }) => ({ roomId: candidates[0].roomId, version: candidates[0].version }),
    planInvitation: ({ requestId }) => ({ inviteId: 'invite-' + requestId, expiresAt: 1050 }),
    auditHook(event) {
      audits.push(event);
      return event.action !== 'lobby-start' || hooks.startAudit(event);
    },
  };
  const gamePorts = {
    planMatch(context) {
      plans.push(context);
      return hooks.plan(context);
    },
    readSession(proof) {
      const binding = bindings.get(proof);
      return binding && { ...binding, active: sessionIds.get(binding.uid) === binding.sessionId };
    },
    auditHook: () => true,
  };
  const lobby = createLobbyDomain({
    expectedProject: project, expectedIssuer: issuer, expectedAudience: audience, limits: cap,
    ports, budget: { admit: () => ({ allowed: true }) }, ...(withGaple ? { gaple: gamePorts } : {}),
  });
  const send = (uid, type, payload = {}) => lobby.handle({ type, proof: 'proof-' + uid, payload });
  const bind = (uid, roomId, matchId) => bindings.set('proof-' + uid, {
    project, uid, roomId, matchId, sessionId: sessionIds.get(uid),
  });
  return { lobby, send, bind, hooks, audits, plans, sessionIds };
}

function pass(result) {
  assert.equal(result.ok, true, JSON.stringify(result));
  return result.receipt ?? result.data;
}

function denied(result, code) {
  assert.deepEqual(result, { ok: false, code });
}

function create(ctx, host = 'alice', requestId = 'new') {
  return pass(ctx.send(host, 'create', { requestId, gameId: 'gaple', visibility: 'public' }));
}

function action(ctx, actor, type, room, extras = {}, requestId = type) {
  return ctx.send(actor, type, { roomId: room.roomId, version: room.version, requestId, ...extras });
}

function fill(ctx, capacity, start = create(ctx), members = players.slice(0, capacity)) {
  let current = start;
  for (const uid of members.slice(1)) current = pass(action(ctx, uid, 'join', current));
  return current;
}

function ready(ctx, room, members) {
  let current = room;
  for (const uid of members) current = pass(action(ctx, uid, 'ready', current, { ready: true }));
  return current;
}

function begin(ctx, capacity = 2, receipt = create(ctx), members = players.slice(0, capacity)) {
  const room = ready(ctx, fill(ctx, capacity, receipt, members), members);
  return pass(action(ctx, members[0], 'start', room));
}

test('M03-P binds host to verified creator and keeps the host and seats out of public discovery', () => {
  const ctx = fixture();
  const room = create(ctx);
  const member = pass(ctx.send('alice', 'recover'));
  const [listed] = pass(ctx.send('outside', 'discover', { gameId: 'gaple' }));
  assert.equal(member.hostUid, 'alice');
  assert.deepEqual(member.members, [{ uid: 'alice', ready: false, seat: 0 }]);
  assert.equal(listed.roomId, room.roomId);
  assert.equal(Object.hasOwn(listed, 'hostUid'), false);
  assert.equal(Object.hasOwn(listed, 'members'), false);
  assert.equal(Object.hasOwn(listed, 'matchId'), false);
});

test('M03-P rejects non-host start and capacity even with the admin-primary role and permissive policy', () => {
  const ctx = fixture();
  const room = ready(ctx, fill(ctx, 2), players.slice(0, 2));
  denied(action(ctx, 'bob', 'start', room), 'HOST_REQUIRED');
  denied(action(ctx, 'bob', 'capacity', room, { capacity: 3 }), 'HOST_REQUIRED');
  denied(action(ctx, 'bob', 'close', room), 'HOST_REQUIRED');
  denied(action(ctx, 'alice', 'lock', room), 'START_REQUIRED');
  denied(action(ctx, 'outside', 'start', room), 'ROOM_UNAVAILABLE');
  denied(action(ctx, 'bob', 'start', room, { hostUid: 'bob' }), 'INVALID_REQUEST');
  assert.equal(ctx.plans.length, 0);
  assert.equal(pass(ctx.send('alice', 'recover')).phase, 'waiting');
});

for (const capacity of [2, 3, 4]) {
  test('M03-P host can select ' + capacity + ' human seats and start the authentic M03-O match', () => {
    const ctx = fixture();
    const before = create(ctx);
    const after = pass(action(ctx, 'alice', 'capacity', before, { capacity }));
    assert.equal(pass(ctx.send('alice', 'recover')).capacity, capacity);
    const start = begin(ctx, capacity, after);
    assert.equal(pass(ctx.send('alice', 'recover')).matchId, start.matchId);
    const locked = ctx.lobby.readLockedRoster(start.roomId, start.version);
    assert.deepEqual(locked.members, players.slice(0, capacity).map((uid, seat) => ({ uid, seat, ready: true })));
    const game = ctx.lobby.readGapleMatch(start.roomId, start.matchId);
    ctx.bind('alice', start.roomId, start.matchId);
    ctx.bind('bob', start.roomId, start.matchId);
    ctx.bind('outside', start.roomId, start.matchId);
    const reconnect = uid => game.reconnect({
      roomId: start.roomId, matchId: start.matchId, sessionProof: 'proof-' + uid, afterSeq: 0,
    });
    const alice = reconnect('alice');
    assert.deepEqual(alice.ownHand, deck.slice(0, 7));
    assert.deepEqual(reconnect('bob').ownHand, deck.slice(7, 14));
    assert.equal(alice.capacity, capacity);
    assert.equal(alice.stockCount, 28 - capacity * 7);
    assert.equal(Object.hasOwn(alice, 'hands'), false);
    assert.equal(Object.hasOwn(alice, 'stock'), false);
    assert.throws(() => reconnect('outside'), { code: 'SESSION_DENIED' });
    ctx.sessionIds.set('alice', 'renewed-alice');
    assert.throws(() => reconnect('alice'), { code: 'SESSION_DENIED' });
    ctx.bind('alice', start.roomId, start.matchId);
    assert.equal(reconnect('alice').turnUid, 'alice');
    assert.equal(ctx.lobby.readGapleMatch(start.roomId, 'wrong-match'), null);
  });
}

test('M03-P prevents duplicate membership and client-supplied seats or roster', () => {
  const ctx = fixture({ initialCapacity: 3 });
  let room = create(ctx);
  denied(action(ctx, 'bob', 'join', room, { seat: 0 }), 'INVALID_REQUEST');
  room = pass(action(ctx, 'bob', 'join', room));
  denied(action(ctx, 'bob', 'join', room, {}, 'retry-as-new'), 'ALREADY_IN_ROOM');
  denied(action(ctx, 'alice', 'start', room, { players: ['alice', 'bob', 'bob'] }), 'INVALID_REQUEST');
  denied(action(ctx, 'bob', 'ready', room, { ready: true, uid: 'alice' }), 'INVALID_REQUEST');
  room = pass(action(ctx, 'bob', 'ready', room, { ready: true }));
  const after = pass(ctx.send('alice', 'recover'));
  assert.deepEqual(after.members, [{ uid: 'alice', ready: false, seat: 0 }, { uid: 'bob', ready: true, seat: 1 }]);
});

test('M03-P composition rejects malformed trusted rosters before exposing a match', () => {
  const base = { project, roomId: 'room-seed', capacity: 2, plan: { matchId: 'match-seed', deck } };
  const ports = { readSession: () => null, auditHook: () => true };
  for (const seats of [['alice', 'alice'], ['alice'], ['alice', null], ['alice', 'bob', 'carol']]) {
    assert.throws(() => prepareHumanGapleMatch({ ...base, players: seats }, ports), { code: 'MATCH_UNAVAILABLE' });
  }
});

test('M03-P verbs are confined to Gaple even in a lobby serving multiple games', () => {
  const ctx = fixture();
  const room = pass(ctx.send('alice', 'create', { requestId: 'other', gameId: 'other-game', visibility: 'public' }));
  denied(action(ctx, 'alice', 'capacity', room, { capacity: 4 }), 'ACTION_FORBIDDEN');
  denied(action(ctx, 'alice', 'start', room), 'ACTION_FORBIDDEN');
  assert.equal(ctx.plans.length, 0);
  assert.equal(Object.hasOwn(pass(ctx.send('alice', 'recover')), 'hostUid'), false);
});

test('M03-P start requires a full roster and every player ready', () => {
  const ctx = fixture();
  let room = create(ctx);
  denied(action(ctx, 'alice', 'start', room), 'ROOM_NOT_FULL');
  room = fill(ctx, 2, room);
  denied(action(ctx, 'carol', 'join', room), 'ROOM_FULL');
  denied(action(ctx, 'alice', 'start', room), 'PLAYERS_NOT_READY');
  room = pass(action(ctx, 'alice', 'ready', room, { ready: true }));
  denied(action(ctx, 'alice', 'start', room), 'PLAYERS_NOT_READY');
  assert.equal(ctx.plans.length, 0);
});

test('M03-P rejects stale and invalid capacity, prevents dropping members, and grants no host transfer', () => {
  const ctx = fixture({ initialCapacity: 4 });
  const room = fill(ctx, 3);
  denied(action(ctx, 'alice', 'capacity', room, { capacity: 1 }), 'INVALID_REQUEST');
  denied(action(ctx, 'alice', 'capacity', room, { capacity: 2 }), 'CAPACITY_CONFLICT');
  denied(action(ctx, 'alice', 'start', { ...room, version: room.version - 1 }), 'VERSION_CONFLICT');
  denied(action(ctx, 'alice', 'leave', room), 'ROOM_CLOSE_REQUIRED');
  const next = pass(action(ctx, 'bob', 'leave', room));
  assert.equal(pass(ctx.send('alice', 'recover')).hostUid, 'alice');
  assert.equal(pass(action(ctx, 'alice', 'capacity', next, { capacity: 2 })).version, next.version + 1);
});

test('M03-P start is idempotent, rejects changed payload and creates no second match', () => {
  const ctx = fixture();
  const room = ready(ctx, fill(ctx, 2), players.slice(0, 2));
  const first = pass(action(ctx, 'alice', 'start', room, {}, 'start-one'));
  const published = ctx.lobby.readGapleMatch(room.roomId, first.matchId);
  const retried = action(ctx, 'alice', 'start', room, {}, 'start-one');
  assert.equal(retried.replay, true);
  assert.equal(retried.receipt, first);
  denied(action(ctx, 'alice', 'start', first, {}, 'start-one'), 'REQUEST_CONFLICT');
  denied(action(ctx, 'alice', 'start', first, {}, 'start-two'), 'ROOM_UNAVAILABLE');
  denied(action(ctx, 'alice', 'capacity', first, { capacity: 3 }), 'ROOM_UNAVAILABLE');
  assert.equal(ctx.plans.length, 1);
  assert.equal(ctx.lobby.readGapleMatch(room.roomId, first.matchId), published);
});

test('M03-P audit failure publishes neither roster lock nor match and retry commits exactly once', () => {
  const ctx = fixture();
  const room = ready(ctx, fill(ctx, 2), players.slice(0, 2));
  const matchId = 'match-' + room.roomId;
  ctx.hooks.startAudit = event => {
    assert.equal(event.matchId, matchId);
    assert.deepEqual(Object.keys(event).sort(), ['action', 'actorUid', 'matchId', 'roomId', 'version']);
    assert.equal(ctx.lobby.readGapleMatch(room.roomId, matchId), null);
    denied(action(ctx, 'alice', 'start', room, {}, 'reentrant'), 'LOBBY_BUSY');
    return false;
  };
  denied(action(ctx, 'alice', 'start', room), 'AUDIT_FAILED');
  assert.equal(ctx.lobby.readLockedRoster(room.roomId, room.version + 1), null);
  assert.equal(ctx.lobby.readGapleMatch(room.roomId, matchId), null);
  assert.equal(pass(ctx.send('alice', 'recover')).version, room.version);
  ctx.hooks.startAudit = () => true;
  assert.equal(pass(action(ctx, 'alice', 'start', room)).matchId, matchId);
  assert.equal(action(ctx, 'alice', 'start', room).replay, true);
});

test('M03-P planner errors, promises and invalid deck keep the same starting state', () => {
  const ctx = fixture();
  const room = ready(ctx, fill(ctx, 2), players.slice(0, 2));
  const matchId = 'retry-match';
  for (const invalid of [
    () => { throw Error('fixture port error'); },
    async () => ({ matchId, deck }),
    () => ({ matchId, deck: deck.map(() => deck[0]) }),
    () => ({ matchId, deck, players: ['alice', 'alice'] }),
  ]) {
    ctx.hooks.plan = invalid;
    denied(action(ctx, 'alice', 'start', room), 'MATCH_UNAVAILABLE');
    assert.equal(ctx.lobby.readGapleMatch(room.roomId, matchId), null);
    assert.equal(pass(ctx.send('alice', 'recover')).version, room.version);
  }
  ctx.hooks.plan = () => ({ matchId, deck });
  assert.equal(pass(action(ctx, 'alice', 'start', room)).matchId, matchId);
});

test('M03-P rechecks the current host session after match planning before commit', () => {
  const ctx = fixture();
  const room = ready(ctx, fill(ctx, 2), players.slice(0, 2));
  const latest = ctx.sessionIds;
  ctx.hooks.plan = () => {
    latest.delete('alice');
    return { matchId: 'rejected-match', deck };
  };
  denied(action(ctx, 'alice', 'start', room), 'INVALID_SESSION');
  assert.equal(ctx.lobby.readGapleMatch(room.roomId, 'rejected-match'), null);
  assert.equal(pass(ctx.send('bob', 'recover')).phase, 'waiting');
});

test('M03-P rejects a duplicate match ID across rooms and leaves the later room open', () => {
  const ctx = fixture();
  ctx.hooks.plan = () => ({ matchId: 'unique-match', deck });
  const first = begin(ctx);
  const second = create(ctx, 'carol', 'second');
  const room = ready(ctx, fill(ctx, 2, second, ['carol', 'dani']), ['carol', 'dani']);
  denied(action(ctx, 'carol', 'start', room), 'MATCH_EXISTS');
  assert.equal(ctx.lobby.readGapleMatch(room.roomId, first.matchId), null);
  assert.ok(ctx.lobby.readGapleMatch(first.roomId, first.matchId));
  assert.equal(pass(ctx.send('carol', 'recover')).phase, 'waiting');
});

test('M03-P Gaple fails closed without trusted composition or an approved capacity', () => {
  const disabled = fixture({ withGaple: false });
  denied(disabled.send('alice', 'create', { requestId: 'bad', gameId: 'gaple', visibility: 'public' }), 'MATCH_UNAVAILABLE');
  const wrong = fixture({ initialCapacity: 1 });
  denied(wrong.send('alice', 'create', { requestId: 'bad', gameId: 'gaple', visibility: 'public' }), 'POLICY_UNAVAILABLE');
});

test('M03-P human match stays separate from four-seat AI and does not introduce duel AI', () => {
  const ctx = fixture();
  const human = begin(ctx);
  ctx.bind('alice', human.roomId, human.matchId);
  const snapshot = ctx.lobby.readGapleMatch(human.roomId, human.matchId).reconnect({
    roomId: human.roomId, matchId: human.matchId, sessionProof: 'proof-alice', afterSeq: 0,
  });
  assert.throws(() => observe(snapshot), { code: 'GAPLE_AI_STATE' });

  const scope = { project, roomId: 'room-ai-fixture', matchId: 'match-ai-fixture' };
  const roster = ['human', 'ai-one', 'ai-two', 'ai-three'];
  const aiPorts = {
    readSession: uid => ({ ...scope, uid, sessionId: 'session-' + uid, active: true }),
    auditHook: () => true,
  };
  assert.throws(() => createGapleDomain({ ...scope, players: roster.slice(0, 2), deck }, aiPorts),
    { code: 'INVALID_FIXTURE' });
  const ai = createGapleDomain({ ...scope, players: roster, deck }, aiPorts);
  ai.move({ roomId: scope.roomId, matchId: scope.matchId, sessionProof: 'human', eventId: 'human-first',
    seq: 1, action: { type: 'tile', tile: 6, end: 'R' } });
  const receipt = playGapleAiTurn(ai, {
    roomId: scope.roomId, matchId: scope.matchId, sessionProof: 'ai-one', aiUid: 'ai-one',
    expectedSeq: 1, eventId: 'ai-first', difficulty: 'easy',
  });
  assert.equal(receipt.seq, 2);
});
