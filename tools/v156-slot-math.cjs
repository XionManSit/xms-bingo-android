'use strict';
// Reproducible game-math study only. Never use seeded draws in the live engine.
const assert = require('node:assert/strict');
const { applyBonus, WILD, SCATTER } = require('../functions/slot-bonus156');
const { nextFreeSpin } = require('../functions/slot-free156');

const weights = [14, 14, 12, 12, 11, 11, 10, 10, 3, 3];
const basePrizes = [25, 30, 36, 42, 48, 54, 65, 80, 100];
const bonusRate = { zeus: 4, aztec: 6, kipas: 2, naga: 2, phoenix: 5 };
const cost = 10;
const TARGET = 0.95;
const includeFreeSpins = process.argv.includes('--free-spins');

function rng(seed) {
  let state = seed >>> 0;
  function sampleUint32() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return (mixed ^ (mixed >>> 14)) >>> 0;
  }
  return range => {
    // Map the full unsigned 32-bit range to a bucket with rejection.
    const cutoff = Math.floor(0x100000000 / range) * range;
    let value;
    do {
      value = sampleUint32();
    } while (value >= cutoff);
    return value % range;
  };
}

function symbol(draw) {
  let bucket = draw(100);
  for (const [id, weight] of weights.entries()) {
    if (bucket < weight) return id;
    bucket -= weight;
  }
  throw Error('Weights do not cover all buckets');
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

function sample(game, paidTarget, seed) {
  const draw = rng(seed);
  let carry = null;
  let bonuses = 0;
  let paid = 0, free = 0, freeRemaining = 0, triggers = 0, awarded = 0;
  const scores = new Map();
  const freeScores = new Map();
  while (paid < paidTarget || freeRemaining > 0) {
    let grid = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => symbol(draw)));
    let usesFreeSpin = false;
    if (includeFreeSpins) {
      const next = nextFreeSpin(grid, freeRemaining);
      ({ usesFreeSpin, remaining: freeRemaining } = next);
      if (next.awarded) triggers++;
      awarded += next.awarded;
    }
    let multiplier = 1;
    const event = carry || (draw(100) < bonusRate[game] ? eventFor(game, grid, draw) : null);
    if (event) {
      const result = applyBonus(game, grid, event);
      ({ grid, carry, multiplier } = result);
      bonuses++;
    }
    const raw = prize(grid[1]) * multiplier;
    scores.set(raw, (scores.get(raw) || 0) + 1);
    if (usesFreeSpin) {
      free++;
      freeScores.set(raw, (freeScores.get(raw) || 0) + 1);
    } else {
      paid++;
    }
  }
  assert.equal(free, awarded);
  return { count: paid + free, paid, free, triggers, scores, freeScores, bonuses };
}

function stats(sample, scale) {
  let payout = 0, freePayout = 0, paid = 0, net = 0, max = 0;
  for (const [raw, count] of sample.scores) {
    const amount = Math.round(raw * scale / 1000);
    payout += amount * count;
    freePayout += amount * (sample.freeScores.get(raw) || 0);
    if (amount > 0) paid += count;
    if (amount > cost) net += count;
    max = Math.max(max, amount);
  }
  return { rtp: payout / (cost * sample.paid), freeRtp: freePayout / (cost * sample.paid),
    hit: paid / sample.count, net: net / sample.count, max };
}

function fit(sample) {
  let low = 0, high = 20000;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (stats(sample, mid).rtp < TARGET) low = mid;
    else high = mid;
  }
  return [low, high].reduce((best, candidate) =>
    Math.abs(stats(sample, candidate).rtp - TARGET) < Math.abs(stats(sample, best).rtp - TARGET) ? candidate : best);
}

assert.equal(weights.reduce((a, b) => a + b), 100);
assert.equal(prize([WILD, WILD, WILD]), 100);
assert.equal(prize([WILD, SCATTER, WILD]), 0);
assert.equal(prize([WILD, 1, 1]), 30);
assert.equal(prize([0, 1, WILD]), 0);
const percentage = n => +(n * 100).toFixed(3);

for (const [i, game] of Object.keys(bonusRate).entries()) {
  const training = sample(game, 300000, (i + 1) * 12347);
  const scale = fit(training);
  const validation = sample(game, 1000000, ((i + 1) * 127031) ^ 0x68201acd);
  const measured = stats(validation, scale);
  assert(Math.abs(measured.rtp - TARGET) < 0.045, game + ' estimate outside exploratory tolerance');
  const report = { game, scale, training: training.paid, validation: validation.paid,
    trainingRtpPct: percentage(stats(training, scale).rtp), validationRtpPct: percentage(measured.rtp),
    hitPct: percentage(measured.hit), maxPayout: measured.max,
    bonusPct: percentage(validation.bonuses / validation.count) };
  if (includeFreeSpins) {
    const triggerRate = validation.triggers / validation.paid;
    assert(Math.abs(triggerRate - 0.0019795901263482235) < 0.00025, game + ' Scatter trigger drift');
    Object.assign(report, { triggers: validation.triggers, triggerPct: percentage(triggerRate),
      freeSpins: validation.free, freeRtpContributionPct: percentage(measured.freeRtp) });
  } else {
    report.netWinPct = percentage(measured.net);
  }
  console.log(JSON.stringify(report));
}
console.log(includeFreeSpins ? 'PASS five Scatter and Free Spin holdout runs, all awards consumed, no wallet calls' :
  'PASS provisional slot study, five independent holdout runs; no online balances or wallet calls');
