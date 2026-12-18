'use strict';

const { randomInt } = require('node:crypto');
const { applyBonus, WILD, SCATTER } = require('./slot-bonus156');
const { nextFreeSpin } = require('./slot-free156');

const weights = [14, 14, 12, 12, 11, 11, 10, 10, 3, 3];
const basePrizes = [25, 30, 36, 42, 48, 54, 65, 80, 100];
const bonusRate = Object.freeze({ zeus: 4, aztec: 6, kipas: 2, naga: 2, phoenix: 5 });
const SCALE = Object.freeze({ zeus: 7677, aztec: 8194, kipas: 7532, naga: 7653, phoenix: 8540 });
const COST = 10;
const VERSION = 'prototype-T04d';
const MAX_PRIZE = Math.round(basePrizes[WILD] * 5 * SCALE.zeus / 1000);

function symbol(draw) {
  let bucket = draw(100);
  for (const [id, weight] of weights.entries()) {
    if (bucket < weight) return id;
    bucket -= weight;
  }
  throw Error('Invalid symbol draw');
}

function prize(line) {
  if (line.includes(SCATTER)) return 0;
  const base = line.find(cell => cell !== WILD) ?? WILD;
  return line.every(cell => cell === base || cell === WILD) ? basePrizes[base] : 0;
}

function eventFor(game, grid, draw) {
  switch (game) {
    case 'zeus': return { multiplier: [2, 3, 5][draw(3)] };
    case 'aztec': {
      const from = draw(WILD);
      return { from, to: (from + 1 + draw(WILD - 1)) % WILD };
    }
    case 'kipas': return { column: draw(3) };
    case 'naga': return { row: draw(3), column: draw(3), remaining: 3 };
    case 'phoenix': {
      const ordinary = grid.flatMap((row, i) => row.flatMap((value, j) =>
        value < WILD ? [{ row: i, column: j, value }] : []));
      if (!ordinary.length) return null;
      const { row, column, value } = ordinary[draw(ordinary.length)];
      return { replacements: [{ row, column, symbol: (value + 1 + draw(WILD - 1)) % WILD }] };
    }
  }
  throw Error('Unknown theme');
}

function sampleRound156(game, { carry = null, freeRemaining = null } = {}, draw = randomInt) {
  if (!Object.hasOwn(bonusRate, game) || (carry !== null && game !== 'naga')) throw Error('Invalid slot state');
  let grid = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => symbol(draw)));
  const free = freeRemaining === null ? null : nextFreeSpin(grid, freeRemaining);
  const event = carry || (draw(100) < bonusRate[game] ? eventFor(game, grid, draw) : null);
  let multiplier = 1;
  if (event) ({ grid, carry, multiplier } = applyBonus(game, grid, event));
  return { grid, event, multiplier, carry, free, raw: prize(grid[1]) * multiplier };
}

function candidateRound156(game, { carry, freeRemaining }) {
  if (typeof freeRemaining !== 'number') throw Error('Invalid slot state');
  const round = sampleRound156(game, { carry, freeRemaining });
  const payout = Math.round(round.raw * SCALE[game] / 1000);
  if (!Number.isSafeInteger(payout) || payout < 0 || payout > MAX_PRIZE) throw Error('Payout outside candidate limits');
  return { ...round, payout, cost: round.free.usesFreeSpin ? 0 : COST, version: VERSION };
}

module.exports = { sampleRound156, candidateRound156, prize, COST, VERSION, SCALE, MAX_PRIZE };
