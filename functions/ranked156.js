'use strict';

const { createHash, randomInt } = require('node:crypto');
const { permitsMode } = require('./catalog156');
const { place, validate } = require('./ranked');
const boardEngine = require('./board-core155');
const { recordExperience } = require('./experience-ledger156');

const verifiedGames = new Set(['catur', 'kotak']);
const hash = input => createHash('sha256').update(JSON.stringify(input)).digest('hex');

function requireRoom(ok) {
  if (!ok) throw new Error('Room, akun atau giliran tidak sah.');
}

function visible(id, room, uid) {
  requireRoom(uid === room.a || uid === room.b);
  const { board, game, turn, status, winner, moves, nameA, nameB } = room;
  return { id, room: { board, game, turn, status, winner, moves, nameA, nameB, me: uid === room.a ? 'X' : 'O' } };
}

// Internal trusted service. The caller supplies an actor already verified by
// V156 session policy. There is no exported Firebase HTTP endpoint for this.
async function playVerified156(db, actor, query, now = Date.now()) {
  validate(query);
  requireRoom(['create', 'join', 'read', 'move'].includes(query.op) &&
    actor?.role === 'player' && typeof actor.uid === 'string' && /^[\w-]{1,128}$/.test(actor.uid) &&
    typeof actor.username === 'string' && /^[\w-]{1,40}$/.test(actor.username));
  const { uid, username } = actor;
  const rooms = db.collection('verifiedRooms156');
  const creation = query.op === 'create';
  if (creation) requireRoom(verifiedGames.has(query.game) && permitsMode(query.game, 'multi'));
  const candidate = creation ? 'RT' + Array.from({ length: 6 }, () => randomInt(36).toString(36)).join('').toUpperCase() : query.id;

  return db.runTransaction(async tx => {
    if (creation) {
      const receipt = db.collection('verifiedCreates156').doc(hash([uid, query.request]));
      const prior = (await tx.get(receipt)).data();
      if (prior) {
        requireRoom(prior.game === query.game);
        return visible(prior.id, (await tx.get(rooms.doc(prior.id))).data(), uid);
      }
      const data = { a: uid, nameA: username, b: null, nameB: null, created: now, status: 'waiting',
        game: query.game, board: boardEngine.init(query.game, ['X', 'O']), turn: 'X', actors: '', moves: [], winner: null };
      tx.create(rooms.doc(candidate), data);
      tx.create(receipt, { id: candidate, game: query.game });
      return visible(candidate, data, uid);
    }

    const ref = rooms.doc(query.id);
    const room = (await tx.get(ref)).data();
    requireRoom(room && verifiedGames.has(room.game));
    if (query.op === 'join' && uid !== room.b) {
      requireRoom(room.status === 'waiting' && room.a !== uid && !room.b && now - room.created < 3600000);
      room.b = uid;
      room.nameB = username;
      room.status = 'playing';
      tx.set(ref, room);
    }
    const state = visible(query.id, room, uid);
    if (query.op !== 'move') return state;
    if (query.version < room.moves.length) {
      requireRoom(room.actors[query.version] === state.room.me && room.moves[query.version] === query.i);
      return state;
    }
    requireRoom(room.status === 'playing' && room.turn === state.room.me &&
      query.version === room.moves.length && now - room.created < 86400000);
    // Ranked forfeiture needs an explicitly audited result policy. Until that
    // exists, a resignation cannot trigger EXP settlement.
    requireRoom(!(room.game === 'catur' && query.i === 81920));
    place(room, query.i);
    if (room.status === 'done') {
      const resultId = hash(['ranked156', query.id]);
      const result = { schema: 1, mode: 'multi', game: room.game, roomId: query.id, finished: now,
        participants: [['X', room.a], ['O', room.b]].map(([mark, participant]) => ({
          uid: participant, outcome: room.winner === 'draw' ? 'draw' : room.winner === mark ? 'win' : 'loss',
        })) };
      await recordExperience(tx, db, resultId, result);
      tx.create(db.collection('officialResults156').doc(resultId), result);
    }
    tx.set(ref, room);
    return visible(query.id, room, uid);
  });
}

module.exports = { playVerified156 };
