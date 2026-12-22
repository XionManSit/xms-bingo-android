'use strict';

const engine = require('../../../../functions/board-core155.js');
const { chCheck, chLegal } = require('../../../../xms-game132.js');
const {
  createGatewayRequest, identifier, record, validProof,
} = require('../gateway/gateway-ports.cjs');

const GAME = 'catur';
const MAX_EVENTS = 2048;
const SCOPE_FIELDS = ['roomId', 'matchId', 'sessionProof'];
const MOVE_FIELDS = [...SCOPE_FIELDS, 'eventId', 'seq', 'action'];
const SESSION_FIELDS = ['project', 'roomId', 'matchId', 'uid', 'sessionId', 'active'];
const ACTION_FIELDS = ['type', 'from', 'to'];

class ChessDomainError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function square(value) {
  return Number.isInteger(value) && value >= 0 && value < 128 && !(value & 0x88);
}

function readAction(input) {
  const action = record(input, [...ACTION_FIELDS, 'promotion'], true)
    ?? record(input, ACTION_FIELDS, true);
  const promotion = action?.promotion;
  if (action?.type !== 'move' || !square(action.from) || !square(action.to)
    || action.from === action.to
    || (Object.hasOwn(action, 'promotion') && !['q', 'r', 'b', 'n'].includes(promotion))) {
    throw new ChessDomainError('INVALID_ACTION');
  }
  return action;
}

function chessMove(state, seat, action, scope, players) {
  let next;
  try {
    next = engine.move(GAME, state, seat, players.length, {
      type: 'chess', f: action.from, t: action.to, p: action.promotion,
    });
  } catch {
    throw new ChessDomainError('ILLEGAL_MOVE');
  }
  let result = null;
  if (next.winner === seat) {
    result = { ...scope, kind: 'checkmate', winnerUid: players[seat] };
  } else if (next.winner === -1) {
    if (chLegal(next.chess).length || chCheck(next.chess, next.chess.turn)) {
      throw new ChessDomainError('RULE_REVIEW_REQUIRED');
    }
    result = { ...scope, kind: 'stalemate', winnerUid: null };
  }
  return { next, result: result && Object.freeze(result) };
}

function createChessDomain({ project, roomId, matchId, players, fixturePosition }, ports) {
  if (![project, roomId, matchId].every(identifier) || !Array.isArray(players)
    || players.length !== 2 || !Array.from(players).every(identifier) || players[0] === players[1]
    || typeof ports?.readSession !== 'function' || typeof ports?.auditHook !== 'function') {
    throw new ChessDomainError('INVALID_FIXTURE');
  }
  const seats = [...players];
  const scope = Object.freeze({ roomId, matchId });
  const journal = new Map();
  let state = engine.init(GAME, seats);
  // Fixture positions are supplied by the local harness at construction, never by move or reconnect.
  if (fixturePosition !== undefined) {
    state.chess = structuredClone(fixturePosition);
    state.turn = state.chess.turn === 1 ? 0 : 1;
  }
  let result = null;
  let busy = false;

  function exclusive(callback) {
    if (busy) throw new ChessDomainError('CHESS_BUSY');
    busy = true;
    try {
      return callback(createGatewayRequest(ports));
    } finally {
      busy = false;
    }
  }

  function authenticate(gateway, input) {
    if (input.roomId !== roomId || input.matchId !== matchId || !validProof(input.sessionProof)) {
      throw new ChessDomainError('SCOPE_DENIED');
    }
    const session = record(gateway.call('readSession', [input.sessionProof], 'SESSION_DENIED'), SESSION_FIELDS);
    if (!session || session.active !== true || session.project !== project
      || session.roomId !== roomId || session.matchId !== matchId
      || !seats.includes(session.uid) || !identifier(session.sessionId)) {
      throw new ChessDomainError('SESSION_DENIED');
    }
    return session;
  }

  function move(input) {
    return exclusive(gateway => {
      const request = record(input, MOVE_FIELDS, true);
      if (!request || !identifier(request.eventId) || !Number.isSafeInteger(request.seq) || request.seq < 1) {
        throw new ChessDomainError('INVALID_REQUEST');
      }
      const session = authenticate(gateway, request);
      const action = readAction(request.action);
      const { uid, sessionId } = session;
      const { eventId, seq } = request;
      const fingerprint = JSON.stringify([uid, seq, action.from, action.to, action.promotion]);
      const prior = journal.get(eventId);
      if (prior) {
        if (prior.fingerprint !== fingerprint) throw new ChessDomainError('EVENT_CONFLICT');
        return prior.receipt;
      }
      if (result) throw new ChessDomainError('MATCH_TERMINAL');
      if (seq <= state.step) throw new ChessDomainError('STALE_SEQUENCE');
      if (seq !== state.step + 1) throw new ChessDomainError('SEQUENCE_GAP');
      if (journal.size >= MAX_EVENTS) throw new ChessDomainError('JOURNAL_FULL');
      const seat = seats.indexOf(uid);
      if (seat !== state.turn) throw new ChessDomainError('TURN_DENIED');

      const transition = chessMove(state, seat, action, scope, seats);
      const current = authenticate(gateway, request);
      if (current.uid !== uid || current.sessionId !== sessionId) throw new ChessDomainError('SESSION_DENIED');
      const receipt = Object.freeze({ ...scope, eventId, seq, result: transition.result });
      gateway.audit({
        ...scope, uid, eventId, seq, action: Object.freeze(action), result: receipt.result,
      });
      state = transition.next;
      result = transition.result;
      journal.set(eventId, { fingerprint, receipt });
      return receipt;
    });
  }

  function reconnect(input) {
    return exclusive(gateway => {
      const request = record(input, [...SCOPE_FIELDS, 'afterSeq'], true);
      if (!request || !Number.isSafeInteger(request.afterSeq) || request.afterSeq < 0) {
        throw new ChessDomainError('INVALID_REQUEST');
      }
      authenticate(gateway, request);
      if (request.afterSeq > state.step) throw new ChessDomainError('SEQUENCE_GAP');
      const receipts = [];
      for (const { receipt } of journal.values()) {
        if (receipt.seq > request.afterSeq) receipts.push(receipt);
      }
      return {
        ...scope,
        seq: state.step,
        turnUid: result ? null : seats[state.turn],
        position: structuredClone(state.chess),
        result,
        receipts,
      };
    });
  }

  return Object.freeze({ move, reconnect });
}

module.exports = { createChessDomain };
