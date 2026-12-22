'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { createMemoryChessJournal, recoverChessDomain } = require('./chess-recovery.cjs');

const scope = { roomId: 'room-test', matchId: 'match-test' };
const config = { ...scope, project: 'project-test', players: ['white-uid', 'black-uid'] };
function fixture() {
  const sessions = new Map([['white', 'white-uid'], ['renewed', 'white-uid'], ['black', 'black-uid'], ['outsider', 'other-uid']]);
  const ports = { readSession: proof => sessions.has(proof) ? {
    ...scope, project: config.project, uid: sessions.get(proof), sessionId: 'session-' + proof, active: true,
  } : undefined };
  const store = createMemoryChessJournal(config);
  const open = (s = store, c = config) => recoverChessDomain(c, ports, s);
  return { store, ports, sessions, open, domain: open() };
}
const move = (proof, seq, from, to) => ({ ...scope, sessionProof: proof, seq, eventId: 'event-' + seq, action: { type: 'move', from, to } });
const peek = (domain, sessionProof = 'white', afterSeq = 0) => domain.reconnect({ ...scope, sessionProof, afterSeq });
const e4 = move('white', 1, 100, 68);
const e5 = move('black', 2, 20, 52);
const signed = data => ({ data, head: createHash('sha256').update(data).digest('hex') });
function modified(store, fn, rehash = true) {
  const original = store.read();
  const journal = JSON.parse(original.data);
  fn(journal);
  const data = JSON.stringify(journal);
  return { read: () => rehash ? signed(data) : { ...original, data }, compareAndSwap: () => false };
}

test('restart restores exact board, turn, cursor and historical receipts', () => {
  const { domain, open, store } = fixture();
  const receipt = domain.move(e4);
  domain.move(e5);
  const before = peek(domain);
  const persisted = store.read();
  const restarted = open();
  assert.deepEqual(peek(restarted), before);
  assert.deepEqual(peek(restarted, 'black', 1).receipts, [before.receipts[1]]);
  assert.deepEqual(restarted.move({ ...e4, sessionProof: 'renewed' }), receipt);
  assert.deepEqual(store.read(), persisted);
  assert.throws(() => restarted.move({ ...e4, action: { type: 'move', from: 99, to: 67 } }), { code: 'EVENT_CONFLICT' });
  assert.equal(restarted.move(move('white', 3, 118, 85)).seq, 3);
});
test('empty restart deterministic; proof, scope and UID remain enforced', () => {
  const { open, sessions, domain } = fixture();
  assert.deepEqual(peek(open()), peek(domain));
  domain.move(e4);
  sessions.delete('white');
  const restored = open();
  assert.throws(() => restored.move(e4), { code: 'SESSION_DENIED' });
  assert.throws(() => peek(restored, 'outsider'), { code: 'SESSION_DENIED' });
  assert.throws(() => peek(restored, 'internal-replay'), { code: 'SESSION_DENIED' });
  assert.throws(() => restored.move({ ...e5, roomId: 'other' }), { code: 'SCOPE_DENIED' });
  assert.throws(() => peek(restored, 'black', 2), { code: 'SEQUENCE_GAP' });
  assert.equal(peek(restored, 'renewed').seq, 1);
});
test('checkpoint contains no session proof or session identifier', () => {
  const { domain, store } = fixture();
  domain.move(e4);
  const { data } = store.read();
  assert.doesNotMatch(data, /sessionProof|sessionId|internal-replay|session-white/);
  assert.deepEqual(Object.keys(JSON.parse(data).events[0]).sort(),
    ['action', 'eventId', 'matchId', 'result', 'roomId', 'seq', 'uid'].sort());
});
test('bad digest, invalid JSON and oversized checkpoint rejected', () => {
  const { domain, store, open } = fixture();
  domain.move(e4);
  assert.throws(() => open(modified(store, j => { j.events[0].action.to = 67; }, false)), { code: 'RECOVERY_INTEGRITY' });
  assert.throws(() => open({ read: () => signed('{'), compareAndSwap() {} }), { code: 'RECOVERY_INTEGRITY' });
  assert.throws(() => open({ read: () => signed('x'.repeat(1500001)), compareAndSwap() {} }), { code: 'RECOVERY_INTEGRITY' });
});
test('cross-project, room, match, swapped seats and unknown version rejected', () => {
  const { open, store } = fixture();
  for (const override of [{ project: 'other' }, { roomId: 'other' }, { matchId: 'other' }, { players: [...config.players].reverse() }]) {
    assert.throws(() => open(store, { ...config, ...override }), { code: 'RECOVERY_SCOPE_OR_VERSION' });
  }
  assert.throws(() => open(modified(store, j => { j.version = 'unknown'; })), { code: 'RECOVERY_SCOPE_OR_VERSION' });
});
test('rehashed illegal, reordered, duplicate, forged result and malformed events rejected', () => {
  const { domain, store, open } = fixture();
  domain.move(e4); domain.move(e5);
  for (const corrupt of [
    j => { j.events[0].action.to = 99; },
    j => { j.events.reverse(); },
    j => { j.events[1].eventId = j.events[0].eventId; },
    j => { j.events[0].result = { kind: 'checkmate', winnerUid: 'white-uid', ...scope }; },
    j => { j.events[0].uid = 'black-uid'; },
    j => { j.events[0].sessionProof = 'fake'; },
    j => { j.events[0].roomId = 'other'; },
    j => { j.events[0].seq = 0; },
    j => { j.events[0].action.extra = 1; },
  ]) assert.throws(() => open(modified(store, corrupt)), { code: 'RECOVERY_REPLAY' });
});
test('old instance refuses moves and reads after another instance commits', () => {
  const { domain, open } = fixture();
  const old = open();
  domain.move(e4);
  assert.throws(() => peek(old), { code: 'RECOVERY_STALE' });
  assert.throws(() => old.move(e4), { code: 'RECOVERY_RESTART_REQUIRED' });
  assert.equal(peek(open()).seq, 1);
});
test('CAS rejection does not commit and forces reopen', () => {
  const { store, open } = fixture();
  const domain = open({ read: store.read, compareAndSwap: () => false });
  assert.throws(() => domain.move(e4), { code: 'AUDIT_FAILED' });
  assert.throws(() => peek(domain), { code: 'RECOVERY_RESTART_REQUIRED' });
  assert.equal(peek(open()).seq, 0);
});
test('uncertain acknowledgement after commit recovers exactly once', () => {
  const { store, open } = fixture();
  const domain = open({ read: store.read, compareAndSwap(expected, data) {
    assert.equal(store.compareAndSwap(expected, data), true);
    throw new Error('lost ACK');
  } });
  assert.throws(() => domain.move(e4), { code: 'AUDIT_FAILED' });
  assert.throws(() => peek(domain), { code: 'RECOVERY_RESTART_REQUIRED' });
  const restarted = open();
  const before = store.read();
  assert.equal(restarted.move(e4).seq, 1);
  assert.equal(peek(restarted).receipts.length, 1);
  assert.deepEqual(store.read(), before);
});
test('interleaving competing writers permits only one CAS winner', () => {
  const { store, open, domain: winner } = fixture();
  const loser = open({ read: store.read, compareAndSwap(expected, data) {
    winner.move(e4);
    return store.compareAndSwap(expected, data);
  } });
  assert.throws(() => loser.move(move('white', 1, 99, 67)), { code: 'AUDIT_FAILED' });
  assert.deepEqual(peek(open()), peek(winner));
});
test('failed readback after apparent success cannot expose unverified state', () => {
  const { store, open } = fixture();
  const domain = open({ read: store.read, compareAndSwap: () => true });
  assert.throws(() => domain.move(e4), { code: 'AUDIT_FAILED' });
  assert.equal(peek(open()).seq, 0);
});
test('terminal result survives restart and is not emitted twice', () => {
  const { domain, open, store } = fixture();
  domain.move(move('white', 1, 101, 85));
  domain.move(e5);
  domain.move(move('white', 3, 102, 70));
  const last = move('black', 4, 3, 71);
  const terminal = domain.move(last);
  assert.equal(terminal.result.kind, 'checkmate');
  const before = store.read();
  const restored = open();
  assert.deepEqual(restored.move(last), terminal);
  assert.equal(peek(restored).turnUid, null);
  assert.throws(() => restored.move(move('white', 5, 100, 84)), { code: 'MATCH_TERMINAL' });
  assert.deepEqual(store.read(), before);
});
test('store read failure is fail-closed and recoverable from unchanged data', () => {
  const { store, open } = fixture();
  let unavailable = false;
  const domain = open({ read() { if (unavailable) throw Error('offline'); return store.read(); }, compareAndSwap: store.compareAndSwap });
  unavailable = true;
  assert.throws(() => domain.move(e4), { code: 'RECOVERY_STORE_UNAVAILABLE' });
  unavailable = false;
  assert.equal(peek(domain).seq, 0);
});
test('persisted bytes reconstruct under a fresh store transport; live identity still required', () => {
  const { domain, store, open } = fixture();
  domain.move(e4);
  const saved = JSON.parse(JSON.stringify(store.read()));
  const transport = { read: () => ({ ...saved }), compareAndSwap: () => false };
  assert.deepEqual(peek(open(transport)), peek(domain));
});
test('invalid new moves and conflict retries do not change checkpoint', () => {
  const { domain, store, open } = fixture();
  const initial = store.read();
  assert.throws(() => domain.move(e5), { code: 'SEQUENCE_GAP' });
  assert.throws(() => domain.move(move('white', 1, 112, 80)), { code: 'ILLEGAL_MOVE' });
  assert.deepEqual(store.read(), initial);
  domain.move(e4);
  const prior = store.read();
  assert.throws(() => open().move({ ...e4, sessionProof: 'black' }), { code: 'EVENT_CONFLICT' });
  assert.deepEqual(store.read(), prior);
});
