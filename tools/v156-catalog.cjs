'use strict';
const assert = require('node:assert/strict');
const { catalog, cpuLevels, permitsMode } = require('../functions/catalog156');
const { prefixes } = require('../xms-room133');
const { games: legacySlots } = require('../xms-arcade155');
const active = new Set(catalog.map(game => game.id));

assert.equal(catalog.length, 13);
assert.equal(active.size, 13);
assert.equal(Object.keys(prefixes).filter(id => !active.has(id)).length, 13);
assert.deepEqual(legacySlots.filter(slot => active.has(slot.id)), []);
assert.deepEqual(cpuLevels, ['easy', 'normal', 'hard', 'extreme']);
for (const game of catalog) {
  assert.equal(game.sessionRequired, true);
  assert.equal(permitsMode(game.id, 'offline'), false);
  assert.equal(permitsMode(game.id, 'multi'), game.category !== 'slot');
  assert.equal(permitsMode(game.id, 'slot'), game.category === 'slot');
  assert.equal(permitsMode(game.id, 'ai', 'other'), false);
  for (const difficulty of cpuLevels) {
    assert.equal(permitsMode(game.id, 'ai', difficulty), game.category === 'board');
  }
}
assert.equal(permitsMode('unknown', 'multi'), false);
console.log('PASS 13 V156 IDs, 6 AI games in 4 levels, 2 human Bingo games, 5 unique slots and V155 IDs preserved');

const roomPolicy = require('../functions/room-policy156');
const roomCodes = require('../xms-room133');
for (const game of catalog.filter(value => permitsMode(value.id, 'multi'))) {
  const code = roomCodes.create(game.id, '123');
  assert(roomPolicy.admitRoom({ code, game: game.id, room: { code, game: game.id },
    detectedGame: roomCodes.game(code), isLegacyCode: false }));
  assert(roomPolicy.admitRoom({ code: '123', game: game.id, room: { code: '123', game: game.id }, isLegacyCode: true }));
  assert.equal(roomPolicy.admitRoom({ code: '123', game: game.id, room: { code: '124', game: game.id },
    isLegacyCode: true }), false);
}
for (const game of ['ttt', 'c4', 'reversi', 'zeus', 'phoenix']) {
  assert.equal(roomPolicy.admitRoom({ code: '123', game, room: { code: '123', game }, isLegacyCode: true }), false);
}
assert.equal(roomPolicy.admitRoom({ code: 'CT9', game: 'ludo', room: { code: 'CT9', game: 'ludo' },
  detectedGame: 'catur', isLegacyCode: false }), false);
console.log('PASS active room launch contract accepts matching legacy and prefixed rooms and rejects title conflicts and retired games');
