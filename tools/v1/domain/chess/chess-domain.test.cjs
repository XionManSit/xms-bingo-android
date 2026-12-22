'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createChessDomain } = require('./chess-domain.cjs');

const scope = Object.freeze({ roomId: 'room-fixture', matchId: 'match-fixture' });
const project = 'project-fixture';
const white = 'uid-white';
const black = 'uid-black';

function fixture(fixturePosition) {
  const audit = [];
  const session = (uid, sessionId) => ({ ...scope, project, uid, sessionId, active: true });
  const sessions = new Map([
    ['white', session(white, 'session-white')],
    ['white-renewed', session(white, 'session-white-renewed')],
    ['black', session(black, 'session-black')],
    ['observer', session('uid-observer', 'session-observer')],
  ]);
  const hooks = {
    readSession: proof => sessions.get(proof),
    auditHook: event => { audit.push(event); return true; },
  };
  const domain = createChessDomain({ ...scope, project, players: [white, black], fixturePosition }, hooks);
  const snapshot = (sessionProof = 'white', afterSeq = 0) => domain.reconnect({ ...scope, sessionProof, afterSeq });
  return { domain, audit, hooks, sessions, snapshot };
}

function request(sessionProof, seq, from, to, promotion) {
  const action = { type: 'move', from, to };
  if (promotion !== undefined) action.promotion = promotion;
  return { ...scope, sessionProof, seq, eventId: 'event-' + seq, action };
}

function position(pieces, { castle = 0, half = 0, turn = 1 } = {}) {
  const board = Array(128).fill('.');
  for (const [square, piece] of Object.entries(pieces)) board[square] = piece;
  return { b: board.join(''), turn, castle, half, ep: -1, hist: [] };
}

test('accepts legal moves and rejects blocked moves or wrong turns without mutation', () => {
  const { domain, audit, snapshot } = fixture();
  const start = snapshot();
  assert.throws(() => domain.move(request('black', 1, 20, 52)), { code: 'TURN_DENIED' });
  assert.throws(() => domain.move(request('white', 1, 112, 80)), { code: 'ILLEGAL_MOVE' });
  assert.deepEqual(snapshot(), start);
  assert.equal(audit.length, 0);

  const receipt = domain.move(request('white', 1, 100, 68));
  assert.deepEqual(receipt, { ...scope, seq: 1, eventId: 'event-1', result: null });
  assert.equal(snapshot().turnUid, black);
  assert.equal(snapshot().position.b[68], 'P');
  assert.equal(snapshot().position.ep, 84);
  assert.equal(audit.length, 1);
  assert.equal(audit[0].uid, white);
  assert.equal(Object.hasOwn(audit[0], 'sessionProof'), false);
  assert.equal(Object.hasOwn(audit[0], 'sessionId'), false);
});

test('rejects malformed DTOs and disallows client-owned results or resign actions', () => {
  const { domain, snapshot } = fixture();
  const start = snapshot();
  const valid = request('white', 1, 100, 68);
  assert.throws(() => domain.move({ ...valid, winnerUid: white }), { code: 'INVALID_REQUEST' });
  assert.throws(() => domain.move({ ...valid, seq: Number.MAX_SAFE_INTEGER + 1 }), { code: 'INVALID_REQUEST' });
  assert.throws(() => domain.move({ ...valid, action: { ...valid.action, type: 'resign' } }), { code: 'INVALID_ACTION' });
  assert.throws(() => domain.move({ ...valid, action: { ...valid.action, to: 104 } }), { code: 'INVALID_ACTION' });
  assert.throws(() => domain.move({ ...valid, action: { ...valid.action, promotion: undefined } }), { code: 'INVALID_ACTION' });
  assert.throws(() => domain.move({ ...valid, action: { ...valid.action, get type() { assert.fail(); } } }), { code: 'INVALID_ACTION' });
  assert.deepEqual(snapshot(), start);
});

test('binds session, UID, project, room and match on move and reconnect', () => {
  const { domain, sessions, snapshot, audit } = fixture();
  const start = snapshot();
  for (const [field, value] of Object.entries({
    project: 'other-project', roomId: 'other-room', matchId: 'other-match', active: false, sessionId: '',
  })) {
    sessions.set('mismatch', { ...sessions.get('white'), [field]: value });
    assert.throws(() => domain.move(request('mismatch', 1, 100, 68)), { code: 'SESSION_DENIED' });
    assert.throws(() => snapshot('mismatch'), { code: 'SESSION_DENIED' });
  }
  assert.throws(() => snapshot('observer'), { code: 'SESSION_DENIED' });
  assert.throws(() => snapshot('unknown'), { code: 'SESSION_DENIED' });
  assert.throws(() => domain.move({ ...request('white', 1, 100, 68), matchId: 'other-match' }), { code: 'SCOPE_DENIED' });
  assert.throws(() => domain.reconnect({ ...scope, roomId: 'other-room', afterSeq: 0, sessionProof: 'white' }), { code: 'SCOPE_DENIED' });
  assert.deepEqual(snapshot(), start);
  assert.equal(audit.length, 0);
});

test('enforces sequence and returns one receipt for identical retry', () => {
  const { domain, audit, snapshot, sessions } = fixture();
  const first = request('white', 1, 100, 68);
  assert.throws(() => domain.move(request('white', 2, 100, 68)), { code: 'SEQUENCE_GAP' });
  const receipt = domain.move(first);

  assert.deepEqual(domain.move(first), receipt);
  assert.deepEqual(domain.move({ ...first, sessionProof: 'white-renewed' }), receipt);
  assert.throws(() => domain.move({ ...first, sessionProof: 'black' }), { code: 'EVENT_CONFLICT' });
  assert.throws(() => domain.move({ ...first, seq: 2 }), { code: 'EVENT_CONFLICT' });
  assert.throws(() => domain.move({ ...first, action: { ...first.action, to: 84 } }), { code: 'EVENT_CONFLICT' });
  assert.throws(() => domain.move({ ...first, eventId: 'stale-event' }), { code: 'STALE_SEQUENCE' });

  sessions.delete('white');
  assert.throws(() => domain.move(first), { code: 'SESSION_DENIED' });
  assert.deepEqual(snapshot('white-renewed').receipts, [receipt]);
  assert.equal(audit.length, 1);
});

test('reconnect returns later receipts and protects authoritative board/history from edits', () => {
  const { domain, snapshot } = fixture();
  domain.move(request('white', 1, 100, 68));
  const second = domain.move(request('black', 2, 20, 52));
  const restored = snapshot('white-renewed', 1);
  assert.equal(restored.seq, 2);
  assert.equal(restored.turnUid, white);
  assert.deepEqual(restored.receipts, [second]);
  assert.deepEqual(snapshot('white-renewed', 2).receipts, []);
  assert.throws(() => snapshot('white-renewed', 3), { code: 'SEQUENCE_GAP' });
  restored.position.hist.length = 0;
  restored.position.b = '';
  assert.equal(snapshot().position.b[52], 'p');
  assert.ok(snapshot().position.hist.length);
});

test('failed or reentrant audit preserves state and admits one explicit retry', async () => {
  const { domain, hooks, audit, snapshot } = fixture();
  const start = snapshot();
  const first = request('white', 1, 100, 68);
  const publish = hooks.auditHook;
  for (const failure of [() => false, () => { throw Error('fixture failure'); }, async () => true, async () => { throw Error('fixture failure'); }]) {
    hooks.auditHook = failure;
    assert.throws(() => domain.move(first), { code: 'AUDIT_FAILED' });
    assert.deepEqual(snapshot(), start);
  }
  hooks.auditHook = () => domain.move(first);
  assert.throws(() => domain.move(first), { code: 'AUDIT_FAILED' });
  assert.deepEqual(snapshot(), start);
  hooks.auditHook = publish;
  assert.deepEqual(domain.move(first), domain.move(first));
  assert.equal(audit.length, 1);
});

test('aborts when a session changes between validation and commitment', () => {
  const { domain, hooks, audit, snapshot, sessions } = fixture();
  const start = snapshot();
  const resolve = hooks.readSession;
  let validations = 0;
  for (const replacement of [undefined, sessions.get('white-renewed'), sessions.get('black')]) {
    validations = 0;
    hooks.readSession = proof => ++validations === 1 ? resolve(proof) : replacement;
    assert.throws(() => domain.move(request('white', 1, 100, 68)), { code: 'SESSION_DENIED' });
  }
  hooks.readSession = resolve;
  assert.deepEqual(snapshot(), start);
  assert.equal(audit.length, 0);
});

test('derives inert checkmate and accepts identical retry after terminal', () => {
  const { domain, audit, snapshot } = fixture();
  domain.move(request('white', 1, 101, 85));
  domain.move(request('black', 2, 20, 52));
  domain.move(request('white', 3, 102, 70));
  const mate = request('black', 4, 3, 71);
  const receipt = domain.move(mate);
  const terminal = snapshot();
  assert.deepEqual(receipt.result, { ...scope, kind: 'checkmate', winnerUid: black });
  assert.deepEqual(terminal.result, receipt.result);
  assert.equal(terminal.turnUid, null);
  assert.deepEqual(domain.move(mate), receipt);
  assert.throws(() => domain.move({ ...mate, sessionProof: 'white' }), { code: 'EVENT_CONFLICT' });
  assert.throws(() => domain.move(request('white', 5, 116, 117)), { code: 'MATCH_TERMINAL' });
  assert.deepEqual(snapshot(), terminal);
  assert.equal(audit.length, 4);
  assert.deepEqual(snapshot('white-renewed', 3).receipts, [receipt]);
});

test('derives stalemate without a winner or active turn', () => {
  const { domain, snapshot, audit } = fixture(position({ 0: 'k', 18: 'Q', 34: 'K' }));
  const stale = request('white', 1, 18, 33);
  const receipt = domain.move(stale);
  assert.deepEqual(receipt.result, { ...scope, kind: 'stalemate', winnerUid: null });
  assert.equal(snapshot().turnUid, null);
  assert.deepEqual(domain.move(stale), receipt);
  assert.throws(() => domain.move(request('black', 2, 0, 1)), { code: 'MATCH_TERMINAL' });
  assert.equal(audit.length, 1);
});

test('preserves castling rights and history and executes legal castling', () => {
  const { domain, snapshot } = fixture(position({ 4: 'k', 116: 'K', 119: 'R' }, { castle: 1 }));
  assert.equal(snapshot().position.castle, 1);
  domain.move(request('white', 1, 116, 118));
  const board = snapshot().position;
  assert.equal(board.b[118], 'K');
  assert.equal(board.b[117], 'R');
  assert.equal(board.b[119], '.');
  assert.equal(board.castle, 0);
  assert.equal(board.hist.length, 1);
});

test('preserves and applies en passant', () => {
  const { domain, snapshot } = fixture();
  domain.move(request('white', 1, 100, 68));
  domain.move(request('black', 2, 16, 32));
  domain.move(request('white', 3, 68, 52));
  domain.move(request('black', 4, 19, 51));
  assert.equal(snapshot().position.ep, 35);
  domain.move(request('white', 5, 52, 35));
  assert.equal(snapshot().position.b[35], 'P');
  assert.equal(snapshot().position.b[51], '.');
  assert.equal(snapshot().position.ep, -1);
});

test('enforces explicit promotion and preserves the promoted piece', () => {
  const { domain, snapshot } = fixture(position({ 7: 'k', 16: 'P', 119: 'K' }));
  assert.throws(() => domain.move(request('white', 1, 16, 0, 'k')), { code: 'INVALID_ACTION' });
  assert.throws(() => domain.move(request('white', 1, 16, 0)), { code: 'ILLEGAL_MOVE' });
  domain.move(request('white', 1, 16, 0, 'r'));
  assert.equal(snapshot().position.b[0], 'R');
  assert.equal(snapshot().position.b[16], '.');
});

test('withholds unapproved draw rules without state or audit changes', () => {
  const { domain, audit, snapshot } = fixture(position({ 0: 'k', 103: 'R', 119: 'K' }, { half: 99 }));
  const start = snapshot();
  assert.throws(() => domain.move(request('white', 1, 103, 102)), { code: 'RULE_REVIEW_REQUIRED' });
  assert.deepEqual(snapshot(), start);
  assert.equal(audit.length, 0);
});

test('identical synthetic games produce identical snapshots, receipts and audit', () => {
  function game() {
    const { domain, audit, snapshot } = fixture();
    domain.move(request('white', 1, 118, 85));
    domain.move(request('black', 2, 6, 37));
    const state = snapshot();
    assert.equal(state.position.hist.length, 3);
    return { audit, state };
  }
  assert.deepEqual(game(), game());
});

test('rejects a move that would leave the acting king in check', () => {
  const { domain, snapshot, audit } = fixture(position({ 0: 'k', 4: 'r', 100: 'R', 116: 'K' }));
  const start = snapshot();
  assert.throws(() => domain.move(request('white', 1, 100, 101)), { code: 'ILLEGAL_MOVE' });
  assert.deepEqual(snapshot(), start);
  assert.equal(audit.length, 0);
});
