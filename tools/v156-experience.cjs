'use strict';

const assert = require('node:assert/strict');
const { awardUnits, tierForLevel } = require('../functions/experience156');

const games = [
  ['bingo75', 100, undefined, 15], ['multi', 100, undefined, 15],
  ['ular', 40, undefined, 10], ['ludo', 60, undefined, 15],
  ['gaple', 50, 20, 10], ['kapal', 60, 20, 15],
  ['kotak', 40, 15, 10], ['catur', 80, 30, 15],
];

let allowed = 0;
let rejected = 0;
function deny(result) {
  assert.throws(() => awardUnits(result), RangeError);
  rejected++;
}

for (const [game, win, draw, loss] of games) {
  for (const [outcome, points] of [['win', win], ['draw', draw], ['loss', loss], ['quit', 0]]) {
    const modes = [['multi', undefined, 4], ['ai', 'easy', 1],
      ['ai', 'normal', 2], ['ai', 'hard', 3], ['ai', 'extreme', 4]];
    for (const [mode, difficulty, multiplier] of modes) {
      const result = { game, mode, difficulty, outcome };
      if (points === undefined || (mode === 'ai' && ['bingo75', 'multi'].includes(game))) {
        deny(result);
      } else {
        assert.equal(awardUnits(result), points * multiplier);
        allowed++;
      }
    }
  }
}

for (const game of ['zeus', 'aztec', 'kipas', 'naga', 'phoenix', 'dragon', 'reversi', 'unknown', null]) {
  deny({ game, mode: 'multi', outcome: 'win' });
}
deny({ game: 'catur', mode: 'ai', difficulty: 'unknown', outcome: 'win' });
deny({ game: 'catur', mode: 'multi', difficulty: 'hard', outcome: 'win' });
deny({ game: 'catur', mode: 'offline', outcome: 'win' });
deny({ game: 'catur', mode: 'multi', outcome: 'unknown' });

const bands = [[1, 10, 'Bronze'], [11, 20, 'Silver'], [21, 35, 'Gold'],
  [36, 50, 'Platinum'], [51, 70, 'Diamond'], [71, 90, 'Master'], [91, 100, 'Legend']];
for (const [first, last, tier] of bands) {
  for (let level = first; level <= last; level++) assert.equal(tierForLevel(level), tier);
}
for (const n of [0, -1, 101, 10.1, '10', NaN, Infinity]) {
  assert.throws(() => tierForLevel(n), RangeError);
}
console.log('PASS EXP award units', allowed, 'cases and', rejected, 'rejections. Verified 100 levels and 7 invalid levels.');
