'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { chessStart, chLegal, chApply, chCheck } = require('../../../../xms-game132.js');
const { createChessDomain } = require('./chess-domain.cjs');
const { createMemoryChessJournal, recoverChessDomain } = require('./chess-recovery.cjs');
const { chooseChessAction, playChessAiTurn } = require('./chess-ai.cjs');

const scope = { roomId: 'room-ai', matchId: 'match-ai' };
const config = { ...scope, project: 'project-test', players: ['white-ai', 'black-human'] };
function fixture(position, persisted = false) {
  const sessions = new Map([['ai', 'white-ai'], ['human', 'black-human']]);
  const audit = [];
  const readSession = proof => sessions.has(proof) ? { ...scope, project: config.project,
    uid: sessions.get(proof), sessionId: 'session-' + proof, active: true } : undefined;
  const ports = { readSession, auditHook: e => { audit.push(e); return true; } };
  const store = persisted ? createMemoryChessJournal(config) : null;
  const open = () => persisted ? recoverChessDomain(config, ports, store)
    : createChessDomain({ ...config, fixturePosition: position }, ports);
  return { domain: open(), open, store, sessions, audit, ports };
}
const input = (extra = {}) => ({ ...scope, aiUid: 'white-ai', sessionProof: 'ai',
  eventId: 'ai-event-1', expectedSeq: 0, difficulty: 'hard', ...extra });
const peek = (domain, proof = 'ai') => domain.reconnect({ ...scope, sessionProof: proof, afterSeq: 0 });
function position(pieces, turn = 1) {
  const b = Array(128).fill('.');
  for (const [i, p] of Object.entries(pieces)) b[i] = p;
  return { b: b.join(''), turn, castle: 0, ep: -1, half: 0, hist: [] };
}
function legalChoice(p, a) {
  return chLegal(p).find(m => m.f === a.from && m.t === a.to && (m.p || undefined) === a.promotion);
}

test('all three approved difficulties produce legal bounded deterministic moves without mutating state', () => {
  const p = chessStart(), before = structuredClone(p);
  for (const [level, depth, budget] of [['easy', 1, 256], ['normal', 2, 900], ['hard', 3, 2500]]) {
    const a = chooseChessAction(p, level);
    assert.ok(legalChoice(p, a.action));
    assert.ok(a.nodes <= budget);
    assert.equal(a.completedDepth, depth);
    assert.deepEqual(chooseChessAction(p, level), a);
  }
  assert.deepEqual(p, before);
});
test('hard finds legal checkmate in one and does not rely on result supplied by caller', () => {
  const p = position({ 0: 'k', 18: 'Q', 34: 'K' });
  const a = chooseChessAction(p, 'hard');
  const next = chApply(p, legalChoice(p, a.action), false);
  assert.equal(chLegal(next).length, 0);
  assert.equal(chCheck(next, next.turn), true);
  const { domain } = fixture(p);
  const receipt = playChessAiTurn(domain, input());
  assert.equal(receipt.result.kind, 'checkmate');
  assert.equal(receipt.result.winnerUid, 'white-ai');
});
test('promotion choice is explicit and passes actual domain validation', () => {
  const p = position({ 7: 'k', 16: 'P', 119: 'K' });
  const { domain } = fixture(p);
  const a = chooseChessAction(p, 'normal');
  assert.equal(a.action.promotion, 'q');
  assert.ok(legalChoice(p, a.action));
  assert.equal(playChessAiTurn(domain, input({ difficulty: 'normal' })).seq, 1);
  assert.equal(peek(domain).position.b[0], 'Q');
});
test('terminal board yields no proposal', () => {
  const p = position({ 0: 'k', 17: 'Q', 34: 'K' }, -1);
  assert.equal(chLegal(p).length, 0);
  assert.equal(chooseChessAction(p, 'hard').action, null);
});
test('malformed state and unapproved difficulty fail closed', () => {
  const p = chessStart();
  for (const bad of [{ ...p, b: '' }, { ...p, turn: 0 }, { ...p, castle: 16 }, { ...p, ep: 1 },
    { ...p, half: -1 }, { ...p, b: p.b.replace('K', '.') }, { ...p, uid: 'spoof' }]) {
    assert.throws(() => chooseChessAction(bad, 'easy'), { code: 'AI_POSITION_INVALID' });
  }
  for (const level of ['expert', 'toString', null]) assert.throws(() => chooseChessAction(p, level), { code: 'AI_DIFFICULTY_INVALID' });
});
test('trusted AI turn commits exactly one domain receipt and rejects stale repetition', () => {
  const { domain, audit } = fixture();
  const receipt = playChessAiTurn(domain, input({ difficulty: 'easy' }));
  assert.equal(receipt.seq, 1);
  assert.equal(peek(domain).turnUid, 'black-human');
  assert.equal(audit.length, 1);
  assert.throws(() => playChessAiTurn(domain, input()), { code: 'AI_STALE_SEQUENCE' });
  assert.throws(() => playChessAiTurn(domain, input({ expectedSeq: 1 })), { code: 'AI_TURN_DENIED' });
  assert.equal(audit.length, 1);
});
test('expired session, wrong proof, cross-scope and extra DTO field cannot commit', () => {
  const { domain, sessions, audit } = fixture();
  assert.throws(() => playChessAiTurn(domain, input({ sessionProof: 'human', difficulty: 'easy' })), { code: 'TURN_DENIED' });
  assert.throws(() => playChessAiTurn(domain, input({ matchId: 'other' })), { code: 'SCOPE_DENIED' });
  assert.throws(() => playChessAiTurn(domain, input({ winnerUid: 'white-ai' })), { code: 'AI_REQUEST_INVALID' });
  sessions.delete('ai');
  assert.throws(() => playChessAiTurn(domain, input()), { code: 'SESSION_DENIED' });
  assert.equal(audit.length, 0);
  assert.equal(peek(domain, 'human').seq, 0);
});
test('audit refusal is fail-closed; next legal attempt can proceed', () => {
  const { domain, ports, audit } = fixture();
  const original = ports.auditHook;
  ports.auditHook = () => false;
  assert.throws(() => playChessAiTurn(domain, input({ difficulty: 'easy' })), { code: 'AUDIT_FAILED' });
  assert.equal(peek(domain).seq, 0);
  ports.auditHook = original;
  assert.equal(playChessAiTurn(domain, input({ difficulty: 'easy' })).seq, 1);
  assert.equal(audit.length, 1);
});
test('recovered M03-B instance keeps AI receipt once and denies duplicate AI turn', () => {
  const { domain, open, store } = fixture(undefined, true);
  const receipt = playChessAiTurn(domain, input({ difficulty: 'easy' }));
  const before = store.read();
  const recovered = open();
  assert.deepEqual(peek(recovered).receipts, [receipt]);
  assert.throws(() => playChessAiTurn(recovered, input()), { code: 'AI_STALE_SEQUENCE' });
  assert.deepEqual(store.read(), before);
});
test('AI never bypasses unresolved draw ruling', () => {
  const p = { ...position({ 0: 'k', 103: 'R', 119: 'K' }), half: 99 };
  const { domain, audit } = fixture(p);
  assert.throws(() => playChessAiTurn(domain, input({ difficulty: 'easy' })), { code: 'RULE_REVIEW_REQUIRED' });
  assert.equal(peek(domain).seq, 0);
  assert.equal(audit.length, 0);
});
test('hard remains within node budget on nontrivial midgame', () => {
  let p = chessStart();
  for (const [f,t] of [[100,68],[20,52],[118,85],[1,34],[117,66],[6,37]]) {
    const m = chLegal(p).find(x => x.f===f && x.t===t);
    assert.ok(m); p=chApply(p,m);
  }
  const result = chooseChessAction(p, 'hard');
  assert.ok(result.nodes <= 2500);
  assert.ok(result.completedDepth >= 1);
  assert.ok(legalChoice(p,result.action));
});
test('normal and hard avoid a tactical trap taken by easy', () => {
  const p = position({ 0: 'k', 3: 'r', 51: 'p', 67: 'Q', 119: 'K' });
  const easy = chooseChessAction(p, 'easy');
  assert.deepEqual(easy.action, { type: 'move', from: 67, to: 51 });
  for (const difficulty of ['normal', 'hard']) {
    const a = chooseChessAction(p, difficulty);
    assert.notDeepEqual(a.action, easy.action);
    assert.ok(legalChoice(p, a.action));
  }
});
