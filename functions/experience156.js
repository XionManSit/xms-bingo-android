'use strict';

const experienceByGame = Object.freeze({
  bingo75: Object.freeze({ win: 100, loss: 15 }),
  multi: Object.freeze({ win: 100, loss: 15 }),
  ular: Object.freeze({ win: 40, loss: 10 }),
  ludo: Object.freeze({ win: 60, loss: 15 }),
  gaple: Object.freeze({ win: 50, draw: 20, loss: 10 }),
  kapal: Object.freeze({ win: 60, draw: 20, loss: 15 }),
  kotak: Object.freeze({ win: 40, draw: 15, loss: 10 }),
  catur: Object.freeze({ win: 80, draw: 30, loss: 15 }),
});

const aiMultiplier = Object.freeze({ easy: 1, normal: 2, hard: 3, extreme: 4 });
const boardGames = new Set(['ular', 'ludo', 'gaple', 'kapal', 'kotak', 'catur']);

// Calculate from normalized, validated outcomes supplied by the server.
// This module does not accept client results or write balances.
function awardUnits({ game, mode, difficulty, outcome }) {
  if (typeof game !== 'string' || !Object.hasOwn(experienceByGame, game)) {
    throw new RangeError('Game is not eligible for EXP');
  }
  let multiplier;
  if (mode === 'multi' && difficulty === undefined) {
    multiplier = 4;
  } else if (mode === 'ai' && boardGames.has(game) &&
             typeof difficulty === 'string' && Object.hasOwn(aiMultiplier, difficulty)) {
    multiplier = aiMultiplier[difficulty];
  } else {
    throw new RangeError('Game mode is not eligible for EXP');
  }
  if (outcome === 'quit') return 0;
  const points = experienceByGame[game];
  if (typeof outcome !== 'string' || !Object.hasOwn(points, outcome)) {
    throw new RangeError('Outcome is not eligible for EXP');
  }
  return points[outcome] * multiplier;
}

const tiers = [
  [10, 'Bronze'],
  [20, 'Silver'],
  [35, 'Gold'],
  [50, 'Platinum'],
  [70, 'Diamond'],
  [90, 'Master'],
  [100, 'Legend'],
];

function tierForLevel(level) {
  if (!Number.isInteger(level) || level < 1 || level > 100) {
    throw new RangeError('Level must be an integer between 1 and 100');
  }
  return tiers.find(([maximum]) => level <= maximum)[1];
}

module.exports = { awardUnits, tierForLevel };
