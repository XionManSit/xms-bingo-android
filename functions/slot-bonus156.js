'use strict';

const { permitsMode } = require('./catalog156');

const WILD = 8;
const SCATTER = 9;
const ordinary = value => Number.isInteger(value) && value >= 0 && value < WILD;

function requireValid(ok, detail) {
  if (!ok) throw new Error('Bonus V156: ' + detail);
}

// Internal deterministic presentation and scoring input. Events must originate
// in the trusted game engine. No transaction API accepts this object from a client.
function applyBonus(game, grid, event) {
  requireValid(permitsMode(game, 'slot'), 'unknown theme');
  requireValid(Array.isArray(grid) && grid.length >= 3 && grid.length <= 6, 'invalid grid');
  const columns = grid[0]?.length;
  requireValid(Number.isInteger(columns) && columns >= 3 && columns <= 6 &&
    Array.from(grid).every(row => Array.isArray(row) && row.length === columns &&
      Array.from(row).every(symbol => ordinary(symbol) || symbol === WILD || symbol === SCATTER)),
  'invalid symbols');
  requireValid(event && typeof event === 'object', 'invalid event');
  const result = grid.map(row => [...row]);
  const height = result.length;
  const index = (value, size) => Number.isInteger(value) && value >= 0 && value < size;
  let multiplier = 1;
  let carry = null;

  switch (game) {
    case 'zeus':
      requireValid([2, 3, 5].includes(event.multiplier), 'invalid lightning multiplier');
      multiplier = event.multiplier;
      break;
    case 'aztec':
      requireValid(ordinary(event.from) && ordinary(event.to) && event.from !== event.to, 'invalid transformation');
      for (const row of result) {
        for (let column = 0; column < columns; column++) {
          if (row[column] === event.from) row[column] = event.to;
        }
      }
      break;
    case 'kipas':
      requireValid(index(event.column, columns), 'invalid wild column');
      for (const row of result) {
        if (row[event.column] !== SCATTER) row[event.column] = WILD;
      }
      break;
    case 'naga': {
      const { row, column, remaining } = event;
      requireValid(index(row, height) && index(column, columns) &&
        Number.isInteger(remaining) && remaining >= 1 && remaining <= 3, 'invalid dragon state');
      if (result[row][column] !== SCATTER) result[row][column] = WILD;
      if (remaining > 1) carry = { row, column: (column + 1) % columns, remaining: remaining - 1 };
      break;
    }
    case 'phoenix': {
      const { replacements } = event;
      requireValid(Array.isArray(replacements) && replacements.length > 0 &&
        replacements.length <= columns * height, 'invalid replacements');
      const seen = new Set();
      for (const replacement of replacements) {
        const { row, column, symbol } = replacement || {};
        const position = row * columns + column;
        requireValid(index(row, height) && index(column, columns) && ordinary(symbol) &&
          ordinary(result[row][column]) && result[row][column] !== symbol && !seen.has(position), 'invalid rebirth cell');
        seen.add(position);
        result[row][column] = symbol;
      }
      break;
    }
  }
  return { grid: result, multiplier, carry };
}

module.exports = { applyBonus, WILD, SCATTER };
