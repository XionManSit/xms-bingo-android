'use strict';

const { types: { isProxy } } = require('node:util');
const { record } = require('../gateway/gateway-ports.cjs');

function readArray(value, limit, valid) {
  if (isProxy(value) || !Array.isArray(value) || value.length > limit) return null;
  const copy = [];
  for (let index = 0; index < value.length; index += 1) {
    const field = Object.getOwnPropertyDescriptor(value, index);
    if (!field || !Object.hasOwn(field, 'value') || !valid(field.value)) return null;
    copy.push(field.value);
  }
  return copy;
}

function adjacent(a, b, cols) {
  return Math.abs(a % cols - b % cols) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) === 1;
}

function compileFixtureRules(game, raw) {
  const input = record(raw, ['minimum', 'wildSubstitutes', 'routes'], true);
  const cells = game.cols * game.rows;
  const grouped = game.mechanism === 'connected-group' || game.mechanism === 'group-size';
  if (!input || !Number.isSafeInteger(input.minimum) || input.minimum < 2 || input.minimum > cells ||
      typeof input.wildSubstitutes !== 'boolean') throw new TypeError('INVALID_FIXTURE_RULES');
  const routes = readArray(input.routes, cells, () => true);
  if (!routes || grouped !== (routes.length === 0)) throw new TypeError('INVALID_FIXTURE_RULES');
  const canonical = routes.map(value => {
    const route = readArray(value, cells, cell => Number.isSafeInteger(cell) && cell >= 0 && cell < cells);
    if (!route || route.length < input.minimum || new Set(route).size !== route.length ||
        (game.mechanism === 'payline' &&
          (route.length !== game.cols || route.some((cell, index) => cell % game.cols !== index))) ||
        (game.mechanism === 'symbol-path' &&
          route.some((cell, index) => index > 0 && !adjacent(route[index - 1], cell, game.cols))) ||
        (game.mechanism === 'symbol-sequence' &&
          route.some((cell, index) => index > 0 && route[index - 1] + 1 !== cell))) {
      throw new TypeError('INVALID_FIXTURE_RULES');
    }
    return Object.freeze(route);
  });
  if (new Set(canonical.map(route => route.join(','))).size !== canonical.length) {
    throw new TypeError('INVALID_FIXTURE_RULES');
  }
  return Object.freeze({ minimum: input.minimum, wildSubstitutes: input.wildSubstitutes,
    routes: Object.freeze(canonical) });
}

function evaluateFixtureGrid(game, rules, raw) {
  const symbols = [...game.symbols.base, ...game.symbols.premium];
  const allowed = new Set([...symbols, game.symbols.wild, game.symbols.scatter]);
  const cellCount = game.cols * game.rows;
  const grid = readArray(raw, cellCount, cell => allowed.has(cell));
  if (!grid || grid.length !== cellCount) return null;
  const matches = [];
  const register = (symbol, cells) => {
    if (cells.length >= rules.minimum && cells.some(index => grid[index] === symbol)) {
      matches.push(Object.freeze({ symbol, cells: Object.freeze(cells) }));
    }
  };
  for (const symbol of symbols) {
    const eligible = index => grid[index] === symbol || (rules.wildSubstitutes && grid[index] === game.symbols.wild);
    if (rules.routes.length === 0) {
      const visited = new Set();
      for (let index = 0; index < grid.length; index += 1) {
        if (visited.has(index) || !eligible(index)) continue;
        const group = [index];
        visited.add(index);
        for (const member of group) {
          for (let cell = 0; cell < grid.length; cell += 1) {
            if (!visited.has(cell) && eligible(cell) && adjacent(member, cell, game.cols)) {
              visited.add(cell);
              group.push(cell);
            }
          }
        }
        register(symbol, group);
      }
    } else {
      for (const route of rules.routes) {
        let run = [];
        for (const cell of route) {
          if (eligible(cell)) {
            run.push(cell);
          } else {
            if (game.mechanism === 'payline') break;
            register(symbol, run);
            run = [];
          }
        }
        register(symbol, run);
      }
    }
  }
  return Object.freeze({
    grid: Object.freeze(grid),
    matches: Object.freeze(matches),
    scatterCount: grid.filter(symbol => symbol === game.symbols.scatter).length,
  });
}

module.exports = { compileFixtureRules, evaluateFixtureGrid, readArray };
