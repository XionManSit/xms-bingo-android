'use strict';
const assert = require('node:assert/strict');
const { applyBonus, WILD, SCATTER } = require('../functions/slot-bonus156');
const grid = [[0, 1, 2, SCATTER], [2, 1, WILD, 4], [0, 3, 5, 6]];
const original = structuredClone(grid);
assert.deepEqual(applyBonus('zeus', grid, { multiplier: 3 }), { grid, multiplier: 3, carry: null });
assert.deepEqual(applyBonus('aztec', grid, { from: 1, to: 4 }).grid.map(row => row[1]), [4, 4, 3]);
assert.deepEqual(applyBonus('kipas', grid, { column: 3 }).grid.map(row => row[3]), [SCATTER, WILD, WILD]);
const dragon = applyBonus('naga', grid, { row: 2, column: 3, remaining: 2 });
assert.equal(dragon.grid[2][3], WILD);
assert.deepEqual(dragon.carry, { row: 2, column: 0, remaining: 1 });
const last = applyBonus('naga', grid, dragon.carry);
assert.equal(last.grid[2][0], WILD);
assert.equal(last.carry, null);
assert.equal(applyBonus('naga', grid, { row: 0, column: 3, remaining: 1 }).grid[0][3], SCATTER);
const replacement = { row: 0, column: 0, symbol: 7 };
assert.equal(applyBonus('phoenix', grid, { replacements: [replacement] }).grid[0][0], 7);
assert.deepEqual(grid, original);
for (const [id, input, event] of [
  ['dragon', grid, {}],
  ['zeus', [[0, 1, 2]], { multiplier: 3 }],
  ['zeus', grid, { multiplier: 999 }],
  ['aztec', grid, { from: SCATTER, to: 4 }],
  ['kipas', grid, { column: 4 }],
  ['naga', grid, { row: 0, column: 1, remaining: 4 }],
  ['phoenix', grid, { replacements: [replacement, replacement] }],
  ['phoenix', grid, { replacements: [{ row: 0, column: 3, symbol: 7 }] }],
]) assert.throws(() => applyBonus(id, input, event), /Bonus V156/);
console.log('PASS five distinct slot bonus transformations, scatter preservation, 8 rejections, no wallet writes');
