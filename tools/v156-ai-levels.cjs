'use strict';
const assert = require('node:assert/strict');
const E = globalThis.XMS132 = require('../xms-game132');
const B = require('../xms-bot135');
const { botActions } = require('../xms-134');
const { decide } = require('../xms-extreme155');
const { catalog, cpuLevels } = require('../functions/catalog156');

for (const { id: game } of catalog.filter(game => game.category === 'board')) {
  for (const level of cpuLevels) {
    if (game === 'ular') {
      const state = B.start(game, level === 'extreme' ? 'hard' : level);
      const action = B.action(state, { type: 'roll' });
      assert(action.pos.every(n => Number.isInteger(n) && n >= 1 && n <= 100));
      continue;
    }
    let state = E.init(game, ['human', 'cpu']);
    if (game === 'catur' || game === 'kotak') {
      const first = botActions(game, state, true)[0];
      state = E.move(game, state, 0, 2, first);
    } else state.turn = 1;
    const options = botActions(game, state, true);
    assert(options.length);
    const view = B.visibleState(game, state, options);
    if (game === 'kapal') assert(!('fleet' in view));
    if (game === 'gaple') assert(!('stock' in view) && !('hands' in view));
    const result = decide(game, view, 120, level);
    assert(options.some(action => JSON.stringify(result.action) === JSON.stringify(action)), game + ' invalid ' + level);
    if (level === 'easy') assert.equal(result.depth, 0);
    if (game === 'catur' || game === 'kotak') {
      if (level === 'normal') assert(result.depth <= 1);
      if (level === 'hard') assert(result.depth <= 3);
    }
    assert.doesNotThrow(() => E.move(game, state, state.turn, 2, result.action));
  }
}
assert.throws(() => decide('catur', null, 20, 'unknown'), /Unknown AI level/);
console.log('PASS 6 board games × 4 levels, legal actions, capped search and private-information boundaries');
