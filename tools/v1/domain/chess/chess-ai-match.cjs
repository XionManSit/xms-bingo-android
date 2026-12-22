'use strict';
const { randomBytes } = require('node:crypto');
const { types: { isPromise } } = require('node:util');
const { identifier, record, validProof } = require('../gateway/gateway-ports.cjs');
const { createMemoryChessJournal, recoverChessDomain } = require('./chess-recovery.cjs');
const { playChessAiTurn } = require('./chess-ai.cjs');

const RESERVED = 'ai-turn-';
const SCOPE = ['roomId', 'matchId', 'sessionProof'];
const fail = code => { throw Object.assign(new Error(code), { code }); };
const integer = n => Number.isSafeInteger(n) && n >= 0;

// Harness only. The match policy is pinned in this factory closure; the
// supplied journal must be a fresh trusted fixture. open() recovers the
// same match during this fixture lifetime, not across actual process death.
function createChessAiMatch(input, ports, injectedStore) {
  const c = record(input, ['project', 'roomId', 'matchId', 'players', 'aiUid', 'difficulty'], true);
  if (!c || ![c.project,c.roomId,c.matchId,c.aiUid].every(identifier)
    || !Array.isArray(c.players) || c.players.length !== 2
    || !Array.from(c.players).every(identifier) || c.players[0] === c.players[1]
    || !c.players.includes(c.aiUid) || !['easy','normal','hard'].includes(c.difficulty)
    || typeof ports?.readHumanSession !== 'function' || typeof ports?.now !== 'function') fail('AI_MATCH_CONFIG');
  const config = { project:c.project, roomId:c.roomId, matchId:c.matchId, players:[...c.players] };
  const scope = { roomId:c.roomId, matchId:c.matchId };
  const aiUid = c.aiUid, difficulty = c.difficulty;
  const humanUid = config.players.find(x => x !== aiUid);
  const store = injectedStore ?? createMemoryChessJournal(config);
  // Capture trusted ports. A player DTO cannot replace policy, clock or
  // resolver; production authority and scheduler are not implemented here.
  const readHumanSession = ports.readHumanSession, now = ports.now;

  function open() {
    const proof = randomBytes(32).toString('hex');
    const principal = Object.freeze({ ...scope, project:config.project, uid:aiUid,
      sessionId:'synthetic-ai-' + randomBytes(12).toString('hex'), active:true });
    const domain = recoverChessDomain(config, {
      readSession(p) {
        if (p === proof) return principal;
        const result = readHumanSession(p);
        if (isPromise(result)) {
          Promise.prototype.then.call(result, undefined, () => {});
          return undefined;
        }
        const session = record(result, ['project','roomId','matchId','uid','sessionId','active']);
        return session?.uid === humanUid ? session : undefined;
      },
    }, store);
    const aiScope = { ...scope, sessionProof:proof };
    let busy = false;
    let lastClock = -1;

    function exclusive(fn) {
      if (busy) fail('AI_MATCH_BUSY');
      busy = true;
      try { return fn(); } finally { busy = false; }
    }

    function clock() {
      let time;
      try { time = now(); } catch { fail('AI_CLOCK_UNAVAILABLE'); }
      if (isPromise(time)) {
        Promise.prototype.then.call(time, undefined, () => {});
        fail('AI_CLOCK_UNAVAILABLE');
      }
      if (!integer(time) || time < lastClock) fail('AI_CLOCK_UNAVAILABLE');
      lastClock = time;
      return time;
    }

    function humanRequest(input, keys) {
      const req = record(input, keys, true);
      if (!req || !validProof(req.sessionProof) || req.sessionProof === proof) fail('AI_HUMAN_REQUEST');
      return req;
    }

    const players = Object.freeze({
      move(input) {
        return exclusive(() => {
          const req = humanRequest(input, [...SCOPE,'eventId','seq','action']);
          if (!identifier(req.eventId) || req.eventId.startsWith(RESERVED)) fail('AI_EVENT_RESERVED');
          return domain.move(req);
        });
      },
      reconnect(input) {
        return exclusive(() => domain.reconnect(humanRequest(input,[...SCOPE,'afterSeq'])));
      },
    });

    // This capability belongs to the trusted scheduler/harness only; never
    // expose it as a player endpoint. Deadline is an absolute fixture clock
    // value. It prevents late submission, not interruption of running JS.
    function runAiTurn(input) {
      return exclusive(() => {
        const req = record(input,['expectedSeq','deadlineMs'],true);
        if (!req || !integer(req.expectedSeq) || req.expectedSeq >= Number.MAX_SAFE_INTEGER
          || !integer(req.deadlineMs)) fail('AI_SCHEDULER_REQUEST');
        const eventId = RESERVED + (req.expectedSeq + 1);
        const state = domain.reconnect({ ...aiScope, afterSeq:0 });
        // Recovery of a previously committed AI turn requires no new search,
        // even if the caller's deadline expired since the commit.
        if (state.seq > req.expectedSeq) {
          const prior = state.receipts.find(r => r.seq === req.expectedSeq + 1 && r.eventId === eventId);
          if (prior) return prior;
          fail('AI_STALE_SEQUENCE');
        }
        if (state.seq !== req.expectedSeq) fail('AI_STALE_SEQUENCE');
        if (state.result) fail('AI_MATCH_TERMINAL');
        if (state.turnUid !== aiUid) fail('AI_TURN_DENIED');
        if (clock() >= req.deadlineMs) fail('AI_TIMEOUT');
        const guarded = {
          reconnect: domain.reconnect,
          move(move) {
            if (clock() >= req.deadlineMs) fail('AI_TIMEOUT');
            return domain.move(move);
          },
        };
        return playChessAiTurn(guarded, { ...aiScope, aiUid, difficulty, eventId, expectedSeq:req.expectedSeq });
      });
    }

    return { players, runAiTurn, initialSeq: () => domain.reconnect({ ...aiScope, afterSeq:0 }).seq };
  }

  // Prior journals without the reserved-event policy cannot be imported.
  const first = open();
  if (first.initialSeq() !== 0) fail('AI_MATCH_NOT_FRESH');
  const expose = instance => Object.freeze({ players:instance.players, runAiTurn:instance.runAiTurn });
  return Object.freeze({ first:expose(first), open:() => expose(open()) });
}

module.exports = { createChessAiMatch };
