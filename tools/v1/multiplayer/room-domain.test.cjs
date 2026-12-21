'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createRoomDomain } = require('../domain/room/room-domain.cjs');

const now = 1000;
const expectedProject = 'demo-project';
const boundary = { expectedProject, expectedIssuer: 'demo-issuer', expectedAudience: 'demo-audience' };
const roomId = 'demo-room';
const matchId = 'demo-match';
const a = 'demo-a';
const b = 'demo-b';
const outside = 'demo-outsider';
const firstProof = 'proof-a';
const secondProof = 'proof-b';
const limits = { maxRooms: 2, maxMembers: 3, maxCells: 4, maxEvents: 4 };
const seed = { roomId, matchId, members: [a, b], initialState: { turnUid: a, position: [null, null] } };

function verified(uid, sessionId, extra = {}) {
  return {
    uid, sessionId, project: expectedProject, issuer: 'demo-issuer', audience: 'demo-audience',
    signatureValid: true, active: true, revoked: false, disabled: false,
    expiresAt: now + 60, authTime: now - 10, ...extra,
  };
}

function binding(uid, sessionId, extra = {}) {
  return { project: expectedProject, roomId, matchId, uid, sessionId, active: true, revoked: false, ...extra };
}

function fixture(overrides = {}, settings = {}) {
  const audit = [];
  const sessions = new Map([
    [firstProof, verified(a, 'sid-a')], [secondProof, verified(b, 'sid-b')],
    ['proof-outsider', verified(outside, 'sid-outsider')],
  ]);
  const roomSessions = new Map([[a, binding(a, 'sid-a')], [b, binding(b, 'sid-b')]]);
  const ports = {
    isAvailable: () => true,
    clock: () => now,
    verifySessionProof: proof => sessions.get(proof) ?? null,
    readRoleAssignment: uid => ({ uid, project: expectedProject, role: 'player' }),
    readRoomSession: key => roomSessions.get(key.uid) ?? null,
    advanceMatch({ action, actorUid, state }) {
      const index = ['place-0', 'place-1'].indexOf(action);
      if (index < 0 || state.position[index] !== null) return false;
      const position = [...state.position];
      position[index] = actorUid;
      return { position, turnUid: actorUid === a ? b : a };
    },
    auditHook: event => { audit.push(event); return true; },
    ...overrides,
  };
  const domain = createRoomDomain({ ...boundary, limits: { ...limits, ...settings }, ports });
  assert.deepEqual(domain.registerRoom(seed), { ok: true, roomId, matchId });
  return { domain, audit, sessions, roomSessions };
}

function submit(proof = firstProof, eventId = 'event-1', seq = 1, action = 'place-0') {
  return { type: 'submit', proof, roomId, matchId, payload: { eventId, seq, action } };
}

function reconnect(proof = firstProof, lastSeq = 0) {
  return { type: 'reconnect', proof, roomId, matchId, payload: { lastSeq } };
}

function rejects(response, code) {
  assert.deepEqual(response, { ok: false, code });
}

test('M02-A seeds one room identity, refuses room reuse and does not expose lifecycle decisions', () => {
  const { domain } = fixture();
  rejects(domain.registerRoom({ ...seed, matchId: 'other-match' }), 'ROOM_EXISTS');
  rejects(domain.registerRoom({ ...seed, roomId: 'other-room', members: [a, a] }), 'INVALID_ROOM');
  rejects(domain.registerRoom({ ...seed, roomId: 'other-room', initialState: { turnUid: outside, position: [null] } }), 'INVALID_ROOM');
  assert.equal(domain.registerRoom({ ...seed, roomId: 'other-room' }).ok, true);
  rejects(domain.registerRoom({ ...seed, roomId: 'third-room' }), 'ROOM_CAPACITY');
  for (const type of ['join', 'quit', 'forfeit', 'start', 'finish', 'award-exp']) {
    rejects(domain.handle({ ...reconnect(), type }), 'ACTION_FORBIDDEN');
  }
});

test('M02-A reconnects after a lost acknowledgement and restores current state with ordered receipts', () => {
  const { domain, audit } = fixture();
  domain.handle(submit()); // A response lost in transit after accepted event.
  const reply = domain.handle(submit(secondProof, 'event-2', 2, 'place-1'));
  assert.deepEqual(reply, { ok: true, replay: false, event: { eventId: 'event-2', seq: 2 } });
  const recovered = domain.handle(reconnect(firstProof, 0));
  assert.deepEqual(recovered, {
    ok: true,
    snapshot: { seq: 2, turnUid: a, position: [a, b] },
    events: [{ eventId: 'event-1', seq: 1 }, { eventId: 'event-2', seq: 2 }],
  });
  assert.deepEqual(domain.handle(reconnect(firstProof, 1)).events, [{ eventId: 'event-2', seq: 2 }]);
  assert.deepEqual(domain.handle(reconnect(firstProof, 2)).events, []);
  assert.throws(() => { recovered.snapshot.position[0] = outside; }, TypeError);
  assert.deepEqual(audit[0], { action: 'room-event-commit', actorUid: a, roomId, matchId, seq: 1 });
  assert.ok(Object.isFrozen(audit[0]));
});

test('M02-A returns the original receipt for an identical retry without another move', () => {
  let calls = 0;
  const { domain, audit } = fixture({
    advanceMatch: () => { calls += 1; return { turnUid: b, position: [a, null] }; },
  });
  const accepted = domain.handle(submit());
  const retry = domain.handle(submit());
  assert.deepEqual(retry, { ok: true, replay: true, event: accepted.event });
  assert.equal(calls, 1);
  assert.equal(domain.handle(reconnect()).snapshot.seq, 1);
  assert.deepEqual(audit.map(event => event.action), ['room-event-commit', 'room-event-replay', 'room-reconnect']);
});

test('M02-A rejects conflicting IDs, stale sequence, gaps and impossible cursors', () => {
  const { domain } = fixture();
  rejects(domain.handle(submit(firstProof, 'event-2', 2)), 'EVENT_GAP');
  assert.equal(domain.handle(submit()).ok, true);
  rejects(domain.handle(submit(firstProof, 'event-1', 1, 'place-1')), 'EVENT_CONFLICT');
  rejects(domain.handle(submit(secondProof, 'event-1', 2, 'place-1')), 'EVENT_CONFLICT');
  rejects(domain.handle(submit(secondProof, 'stale-event', 1, 'place-1')), 'EVENT_STALE');
  rejects(domain.handle(submit(secondProof, 'future-event', 3, 'place-1')), 'EVENT_GAP');
  rejects(domain.handle(reconnect(firstProof, 2)), 'CURSOR_AHEAD');
  assert.equal(domain.handle(reconnect()).snapshot.seq, 1);
});

test('M02-A applies turn guard and delegates move legality without guessing game rules', () => {
  const { domain } = fixture();
  rejects(domain.handle(submit(secondProof)), 'TURN_FORBIDDEN');
  rejects(domain.handle(submit(firstProof, 'event-1', 1, 'unknown-move')), 'ACTION_FORBIDDEN');
  assert.equal(domain.handle(submit()).ok, true);
  rejects(domain.handle(submit(secondProof, 'event-2', 2, 'place-0')), 'ACTION_FORBIDDEN');
  assert.equal(domain.handle(submit(secondProof, 'event-2', 2, 'place-1')).ok, true);
});

test('M02-A denies nonmembers and cross-room or cross-match commands before disclosing state', () => {
  const { domain, audit } = fixture();
  rejects(domain.handle(reconnect('proof-outsider')), 'ROOM_UNAVAILABLE');
  rejects(domain.handle({ ...submit(), matchId: 'other-match' }), 'ROOM_UNAVAILABLE');
  rejects(domain.handle({ ...reconnect(), roomId: 'other-room' }), 'ROOM_UNAVAILABLE');
  assert.deepEqual(audit, []);
});

test('M02-A rejects expired, revoked, disabled, ambiguous or invalid proofs', () => {
  const { domain, sessions } = fixture();
  for (const extra of [
    { expiresAt: now }, { revoked: true }, { active: false }, { disabled: true },
    { signatureValid: 'true' }, { project: 'other-project' }, { issuer: 'other-issuer' },
    { audience: 'other-audience' }, { sessionId: undefined },
  ]) {
    sessions.set(firstProof, verified(a, 'sid-a', extra));
    rejects(domain.handle(reconnect()), 'INVALID_SESSION');
  }
  rejects(domain.handle(reconnect('unknown-proof')), 'INVALID_SESSION');
});

test('M02-A binds access to the current live room session and allows reconnect after authorized rotation', () => {
  const { domain, sessions, roomSessions } = fixture();
  assert.equal(domain.handle(submit()).ok, true);
  roomSessions.set(a, binding(a, 'sid-a', { revoked: true }));
  rejects(domain.handle(reconnect()), 'ROOM_SESSION_DENIED');
  rejects(domain.handle(submit()), 'ROOM_SESSION_DENIED');
  roomSessions.set(a, binding(a, 'sid-new'));
  sessions.set('new-proof-a', verified(a, 'sid-new'));
  rejects(domain.handle(reconnect()), 'ROOM_SESSION_DENIED');
  const recovered = domain.handle(reconnect('new-proof-a'));
  assert.equal(recovered.snapshot.seq, 1);
  assert.equal(domain.handle(submit('new-proof-a')).replay, true);
});

test('M02-A stops an event when the session is revoked before commit', () => {
  let current = binding(a, 'sid-a');
  const { domain, audit } = fixture({
    readRoomSession: () => current,
    advanceMatch: () => {
      current = binding(a, 'sid-a', { revoked: true });
      return { turnUid: b, position: [a, null] };
    },
  });
  rejects(domain.handle(submit()), 'ROOM_SESSION_DENIED');
  assert.deepEqual(audit, []);
  current = binding(a, 'sid-a');
  assert.equal(domain.handle(reconnect()).snapshot.seq, 0);
});

test('M02-A denies mismatched room binding, failed role lookup and gateway outage', () => {
  for (const extra of [{ uid: b }, { matchId: 'other' }, { roomId: 'other' }, { project: 'other' }, { active: false }]) {
    rejects(fixture({ readRoomSession: () => binding(a, 'sid-a', extra) }).domain.handle(reconnect()), 'ROOM_SESSION_DENIED');
  }
  for (const overrides of [
    { isAvailable: () => false }, { isAvailable: () => 1 },
    { readRoleAssignment: () => null },
    { readRoomSession: async () => binding(a, 'sid-a') },
    { verifySessionProof: () => Promise.reject(new Error('synthetic fault')) },
  ]) rejects(fixture(overrides).domain.handle(reconnect()), 'GATEWAY_UNAVAILABLE');
});

test('M02-A audit failure releases no state and retains the original event sequence', () => {
  let auditResult = false;
  const { domain } = fixture({ auditHook: () => auditResult });
  rejects(domain.handle(submit()), 'AUDIT_FAILED');
  rejects(domain.handle(reconnect()), 'AUDIT_FAILED');
  auditResult = Promise.resolve(true);
  rejects(domain.handle(submit()), 'AUDIT_FAILED');
  auditResult = () => true;
  rejects(domain.handle(reconnect()), 'AUDIT_FAILED');
  auditResult = true;
  assert.equal(domain.handle(reconnect()).snapshot.seq, 0);
  assert.equal(domain.handle(submit()).ok, true);
});

test('M02-A validates event data and trusted output without invoking accessors or accepting extra fields', () => {
  let touched = false;
  const accessor = Object.defineProperty({ ...submit().payload }, 'seq', { get() { touched = true; } });
  const proxy = new Proxy(submit().payload, { ownKeys() { touched = true; return []; } });
  const { domain } = fixture();
  for (const payload of [accessor, proxy, { ...submit().payload, actorUid: b }, { ...submit().payload, seq: 0 }]) {
    rejects(domain.handle({ ...submit(), payload }), 'INVALID_REQUEST');
  }
  assert.equal(touched, false);
  for (const value of [
    { position: [null], turnUid: outside }, { position: [null], turnUid: b, result: 'win' },
    { position: Array(5).fill(null), turnUid: b }, { position: [undefined], turnUid: b },
  ]) rejects(fixture({ advanceMatch: () => value }).domain.handle(submit()), 'MATCH_UNAVAILABLE');
});

test('M02-A journal bound retains deduplication and recovery when no more events can be admitted', () => {
  const { domain } = fixture({}, { maxEvents: 1 });
  assert.equal(domain.handle(submit()).ok, true);
  rejects(domain.handle(submit(secondProof, 'event-2', 2, 'place-1')), 'JOURNAL_CAPACITY');
  assert.equal(domain.handle(submit()).replay, true);
  assert.deepEqual(domain.handle(reconnect()).events, [{ eventId: 'event-1', seq: 1 }]);
});

test('M02-A request port reentrancy cannot reorder the local journal', () => {
  let domain;
  let nested;
  ({ domain } = fixture({
    advanceMatch: () => {
      nested = domain.handle(submit(firstProof, 'nested', 1));
      return { turnUid: b, position: [a, null] };
    },
  }));
  assert.equal(domain.handle(submit()).ok, true);
  rejects(nested, 'ROOM_BUSY');
  assert.deepEqual(domain.handle(reconnect()).events, [{ eventId: 'event-1', seq: 1 }]);
});
