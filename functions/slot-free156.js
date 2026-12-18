'use strict';

const { SCATTER } = require('./slot-bonus156');

const FREE_SPIN_LIMIT = 5;

// Prototype only. Both inputs must come from server-owned state and outcomes
// before the rule can participate in an official slot transaction.
function nextFreeSpin(grid, freeRemaining) {
  if (!Number.isInteger(freeRemaining) || freeRemaining < 0 || freeRemaining > FREE_SPIN_LIMIT) {
    throw new RangeError('Invalid free spin balance');
  }
  if (!Array.isArray(grid) || grid.length !== 3 || !Array.from(grid).every(row =>
    Array.isArray(row) && row.length === 3 &&
    Array.from(row).every(symbol => Number.isInteger(symbol) && symbol >= 0 && symbol <= SCATTER))) {
    throw new RangeError('Invalid free spin grid');
  }

  const scatterCount = grid.flat().filter(symbol => symbol === SCATTER).length;
  const usesFreeSpin = freeRemaining > 0;
  const awarded = !usesFreeSpin && scatterCount >= 3 ? Math.min(FREE_SPIN_LIMIT, scatterCount) : 0;
  return { scatterCount, usesFreeSpin, awarded, remaining: usesFreeSpin ? freeRemaining - 1 : awarded };
}

module.exports = { nextFreeSpin, FREE_SPIN_LIMIT };
