'use strict';

const assert = require('node:assert/strict');
const E = globalThis.XMS132 = require('../xms-game132');
const B = require('../xms-bot135');
const { botActions } = require('../xms-134');
const { decide } = require('../xms-extreme155');
const titles = ['catur', 'kotak', 'ludo', 'gaple', 'kapal'];
const budget = 60;
const caps = { catur: 160, kotak: 24, ludo: 700, gaple: 100, kapal: 100 };

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function play(game, seed, extremeSeat, samples) {
  const original = Math.random;
  Math.random = seeded(seed);
  try {
    let state = E.init(game, ['A', 'B']);
    let n = 0;
    while (state.winner === undefined && n < caps[game]) {
      const candidates = botActions(game, state, true);
      assert(candidates.length, game + ' lacks legal actions');
      const level = state.turn === extremeSeat ? 'extreme' : 'normal';
      const visible = B.visibleState(game, state, candidates);
      const before = performance.now();
      const result = decide(game, visible, budget, level);
      samples[level].push(performance.now() - before);
      assert(candidates.some(action => JSON.stringify(action) === JSON.stringify(result.action)), game + ' illegal action');
      state = E.move(game, state, state.turn, 2, result.action);
      n++;
    }
    return { seed, extremeSeat, moves: n, outcome: state.winner === undefined ? 'move-cap' :
      state.winner < 0 ? 'draw' : state.winner === extremeSeat ? 'extreme' : 'normal' };
  } finally {
    Math.random = original;
  }
}

function p95(predictions) {
  predictions.sort((a, b) => a - b);
  return +predictions[Math.ceil(predictions.length * 0.95) - 1].toFixed(2);
}

for (const game of titles) {
  const samples = { extreme: [], normal: [] };
  const matches = [614, 972].flatMap(seed => [0, 1].map(seat => play(game, seed, seat, samples)));
  console.log(JSON.stringify({ game, matches, decisions: { extreme: samples.extreme.length, normal: samples.normal.length },
    p95Ms: { extreme: p95(samples.extreme), normal: p95(samples.normal) } }));
}
console.log('PASS five paired Extreme versus Normal comparisons, legal moves only, two seeds and both seats');
