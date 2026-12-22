'use strict';
const { chessStart, chLegal, chApply, chCheck } = require('../../../../xms-game132.js');
const { record, identifier, validProof } = require('../gateway/gateway-ports.cjs');

const POLICIES = Object.freeze({
  easy: Object.freeze({ depth: 1, nodes: 256 }),
  normal: Object.freeze({ depth: 2, nodes: 900 }),
  hard: Object.freeze({ depth: 3, nodes: 2500 }),
});
const VALUE = Object.freeze({ p: 100, n: 320, b: 330, r: 500, q: 900, k: 0, '.': 0 });
const MATE = 100000;
const EXHAUSTED = Symbol('node-budget');
const fail = code => { throw Object.assign(new Error(code), { code }); };
const square = i => Number.isInteger(i) && i >= 0 && i < 128 && !(i & 0x88);

function validatePosition(position) {
  const p = record(position, Object.keys(chessStart()), true);
  if (!p || typeof p.b !== 'string' || p.b.length !== 128 || !/^[.prnbqkPRNBQK]+$/.test(p.b)
    || ![1, -1].includes(p.turn) || !Number.isInteger(p.castle) || p.castle < 0 || p.castle > 15
    || !Number.isSafeInteger(p.half) || p.half < 0
    || !(p.ep === -1 || (square(p.ep) && [2, 5].includes(p.ep >> 4) && p.b[p.ep] === '.'))
    || !Array.isArray(p.hist) || [...p.b].filter(x => x === 'K').length !== 1
    || [...p.b].filter(x => x === 'k').length !== 1) fail('AI_POSITION_INVALID');
  for (let i = 0; i < 128; i++) {
    if (!square(i) && p.b[i] !== '.') fail('AI_POSITION_INVALID');
    if (square(i) && [0,7].includes(i >> 4) && p.b[i].toLowerCase() === 'p') fail('AI_POSITION_INVALID');
  }
  if (chCheck(p, -p.turn)) fail('AI_POSITION_INVALID');
  return p;
}

function staticValue(p) {
  let total = 0;
  for (let i = 0; i < p.b.length; i++) {
    const c = p.b[i];
    if (c === '.') continue;
    const type = c.toLowerCase();
    const side = c === c.toUpperCase() ? 1 : -1;
    const center = 14 - Math.abs(2 * (i & 7) - 7) - Math.abs(2 * (i >> 4) - 7);
    const positional = type === 'p' ? center : ['n', 'b'].includes(type) ? 3 * center : 0;
    total += side * (VALUE[type] + positional);
  }
  return p.turn * total;
}

function ordered(position, moves) {
  const priority = m => (m.p ? VALUE[m.p] : 0) +
    (m.flag === 'ep' ? VALUE.p : VALUE[position.b[m.t].toLowerCase()]);
  return moves.sort((a, b) => priority(b) - priority(a) || a.f - b.f || a.t - b.t
    || (a.p < b.p ? -1 : a.p > b.p ? 1 : 0));
}

function actionOf(m) {
  return Object.freeze({ type: 'move', from: m.f, to: m.t, ...(m.p ? { promotion: m.p } : {}) });
}

// Trusted local engine state only; no player-provided position or difficulty
// in the live move DTO. Search has no access to sessions or account data.
function chooseChessAction(position, difficulty) {
  if (typeof difficulty !== 'string' || !Object.hasOwn(POLICIES, difficulty)) fail('AI_DIFFICULTY_INVALID');
  const policy = POLICIES[difficulty];
  const root = validatePosition(position);
  const moves = ordered(root, chLegal(root));
  if (!moves.length) return Object.freeze({ action: null, nodes: 0, completedDepth: 0 });
  let nodes = 0, completedDepth = 0, selected = moves[0];

  function search(p, depth, alpha, beta, ply) {
    if (nodes >= policy.nodes) throw EXHAUSTED;
    nodes++;
    const legal = chLegal(p);
    if (!legal.length) return chCheck(p, p.turn) ? -MATE + ply : 0;
    if (depth === 0) return staticValue(p);
    let best = -Infinity;
    for (const m of ordered(p, legal)) {
      const value = -search(chApply(p, m, false), depth - 1, -beta, -alpha, ply + 1);
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }

  // Use only fully completed depth; never commit a partially searched choice.
  for (let depth = 1; depth <= policy.depth; depth++) {
    try {
      let best = -Infinity, choice = moves[0];
      for (const m of moves) {
        const score = -search(chApply(root, m, false), depth - 1, -Infinity, -best, 1);
        if (score > best) { best = score; choice = m; }
      }
      selected = choice;
      completedDepth = depth;
    } catch (error) {
      if (error !== EXHAUSTED) throw error;
      break;
    }
  }
  return Object.freeze({ action: actionOf(selected), nodes, completedDepth });
}

// Harness-only synchronous adapter. Config/proof are supplied by the trusted
// harness, not a player's DTO. M03-A/B still authorize and commit every move.
function playChessAiTurn(domain, input) {
  const req = record(input, ['roomId', 'matchId', 'aiUid', 'sessionProof', 'eventId', 'expectedSeq', 'difficulty'], true);
  if (!req || ![req.roomId, req.matchId, req.aiUid, req.eventId].every(identifier)
    || !validProof(req.sessionProof) || !Number.isSafeInteger(req.expectedSeq) || req.expectedSeq < 0
    || req.expectedSeq >= Number.MAX_SAFE_INTEGER
    || typeof domain?.reconnect !== 'function' || typeof domain?.move !== 'function') fail('AI_REQUEST_INVALID');
  const scope = { roomId: req.roomId, matchId: req.matchId, sessionProof: req.sessionProof };
  const state = domain.reconnect({ ...scope, afterSeq: 0 });
  if (state.roomId !== req.roomId || state.matchId !== req.matchId) fail('AI_SCOPE_DENIED');
  if (state.seq !== req.expectedSeq) fail('AI_STALE_SEQUENCE');
  if (state.result) fail('AI_MATCH_TERMINAL');
  if (state.turnUid !== req.aiUid) fail('AI_TURN_DENIED');
  const choice = chooseChessAction(state.position, req.difficulty);
  if (!choice.action) fail('AI_NO_LEGAL_MOVE');
  // No automatic retries: on uncertain ACK, reconnect to inspect receipts.
  // The domain rechecks scope, identity, turn, sequence, legality, and audit.
  return domain.move({ ...scope, eventId: req.eventId, seq: req.expectedSeq + 1, action: choice.action });
}

module.exports = { chooseChessAction, playChessAiTurn };
