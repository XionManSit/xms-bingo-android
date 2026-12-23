'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GAMES, readGame } = require('./catalog.cjs');
const { compileFixtureRules, evaluateFixtureGrid } = require('./fixture-patterns.cjs');
const { createFixtureSlotDomain, slotPresentation } = require('./slot-domain.cjs');

const initialCoins = 50000000;
const project = 'fixture-slot';
const issuer = 'fixture-issuer';
const audience = 'fixture-audience';
const gridFor = (game, symbol = game.symbols.base[0]) => Array(game.cols * game.rows).fill(symbol);
const tiers = [
  ['zeus', 6, 5, 8, [100, 200, 400, 800, 1500, 3000, 5000, 8000, 15000, 20000]],
  ['aztec', 5, 4, 10, [90, 180, 350, 700, 1200, 2500, 4000, 7000, 12000, 18000]],
  ['kipas', 5, 3, 12, [80, 160, 320, 640, 1000, 2000, 3500, 6000, 10000, 15000]],
  ['naga', 5, 5, 6, [120, 240, 500, 900, 1800, 3500, 6000, 10000, 18000, 22000]],
  ['phoenix', 6, 4, 9, [150, 300, 600, 1000, 2000, 4000, 7000, 12000, 20000, 25000]],
];

function rulesFor(game) {
  const grouped = game.mechanism === 'connected-group' || game.mechanism === 'group-size';
  return { minimum: 3, wildSubstitutes: true,
    routes: grouped ? [] : [Array.from({ length: game.cols }, (_, index) => index)] };
}

function harness(options = {}) {
  const control = { now: 50, online: true, allowed: true, audit: true, proofOverrides: {}, draws: [], audits: [] };
  const configuration = {
    expectedProject: project, expectedIssuer: issuer, expectedAudience: audience,
    limits: { maxCoins: initialCoins * 2, maxSessions: 20, maxReceipts: 250,
      maxSessionSeconds: 100, maxPaidSpins: 10, ...options.limits },
    fixtureModels: (options.games ?? GAMES).map(game => ({ gameId: game.id, version: 'fixture-1', rules: rulesFor(game) })),
    seededBalances: options.balances ?? [{ uid: 'alice', coins: initialCoins }, { uid: 'bob', coins: initialCoins }],
    ports: {
      isAvailable: () => control.online,
      clock: () => control.now,
      verifySessionProof: proof => {
        const [uid, sessionId] = proof.split('.');
        return { uid, sessionId, project, issuer, audience, signatureValid: ['alice', 'bob'].includes(uid),
          active: true, revoked: false, disabled: false, expiresAt: 1000, authTime: 10, ...control.proofOverrides };
      },
      readRoleAssignment: uid => ({ uid, project, role: 'player' }),
      authorizeSlot: () => control.allowed,
      auditHook: event => {
        control.audits.push(event);
        return control.audit;
      },
      resolveFixtureOutcome: input => {
        control.draws.push(input);
        return control.result ? control.result(input) :
          { grid: gridFor(readGame(input.gameId)), multiplierMilli: 0 };
      },
    },
  };
  const domain = createFixtureSlotDomain(configuration);
  const call = (type, payload, proof = 'alice.session-1') => domain.handle({ type, payload, proof });
  const open = (gameId, requestId = 'open', proof) => call('open', { gameId, requestId }, proof);
  const spin = (session, requestId, extra = {}, proof) => call('spin', {
    sessionId: session.sessionId, version: session.version, requestId, mode: 'paid', bet: null, ...extra,
  }, proof);
  const recover = (session, spinRequestId = null, proof) => call('recover', {
    sessionId: session.sessionId, spinRequestId,
  }, proof);
  const close = (session, requestId = 'close', proof) => call('close', {
    sessionId: session.sessionId, version: session.version, requestId,
  }, proof);
  return { call, open, spin, recover, close, control, configuration };
}

function receipt(result) {
  assert.equal(result.ok, true, JSON.stringify(result));
  return result.receipt;
}

test('V1 catalog keeps all exact layouts, bonus counts and 50 wager tiers', () => {
  assert.deepEqual(GAMES.map(game => game.id), tiers.map(row => row[0]));
  const allSymbols = [];
  for (const [id, cols, rows, rounds, bets] of tiers) {
    const game = readGame(id);
    assert.deepEqual([game.cols, game.rows, game.bonus.spins], [cols, rows, rounds]);
    assert.deepEqual(game.bets, bets.map(bet => bet * 1000));
    assert.equal(game.redeemable || game.purchasable, false);
    assert.equal(game.productionRules, 'approval-required');
    const { base, premium, wild, scatter } = game.symbols;
    allSymbols.push(...base, ...premium, wild, scatter);
    assert.ok(Object.isFrozen(game) && Object.isFrozen(game.bets) && Object.isFrozen(base));
  }
  assert.equal(new Set(allSymbols).size, 63);
  assert.equal(readGame('dragon'), null);
});

for (const game of GAMES) {
  test(game.name + ' evaluates its fixture pattern with Wild and rejects foreign symbols', () => {
    const rules = compileFixtureRules(game, rulesFor(game));
    const grid = gridFor(game, game.symbols.scatter);
    grid[0] = grid[2] = game.symbols.base[0];
    grid[1] = game.symbols.wild;
    const result = evaluateFixtureGrid(game, rules, grid);
    assert.deepEqual(result.matches, [{ symbol: game.symbols.base[0], cells: [0, 1, 2] }]);
    const withoutWild = compileFixtureRules(game, { ...rulesFor(game), wildSubstitutes: false });
    assert.deepEqual(evaluateFixtureGrid(game, withoutWild, grid).matches, []);
    grid[1] = 'foreign-symbol';
    assert.equal(evaluateFixtureGrid(game, rules, grid), null);
  });

  test(game.name + ' grants and consumes exactly its approved bonus length with zero extra debit', () => {
    const h = harness();
    h.control.result = () => {
      const grid = gridFor(game);
      grid.fill(game.symbols.scatter, grid.length - 3);
      return { grid, multiplierMilli: 0 };
    };
    const active = receipt(h.open(game.id));
    const stake = game.bets[1];
    const trigger = receipt(h.spin(active, 'trigger', { bet: stake }));
    assert.equal(trigger.scatterCount, 3);
    assert.equal(trigger.bonusRemaining, game.bonus.spins);
    assert.equal(trigger.coins, initialCoins - stake);
    assert.equal(h.spin(trigger, 'paid-again').code, 'MODE_CONFLICT');
    assert.equal(h.spin(trigger, 'bonus-bet', { mode: 'bonus', bet: stake }).code, 'BET_FORBIDDEN');
    assert.equal(h.close(trigger).code, 'BONUS_PENDING');
    assert.equal(h.recover(trigger, 'trigger').data.spin, trigger);
    let current = trigger;
    for (let remaining = trigger.bonusRemaining; remaining > 0; remaining -= 1) {
      current = receipt(h.spin(current, 'bonus-' + remaining, { mode: 'bonus' }));
      assert.deepEqual([current.bet, current.debit, current.coins, current.bonusRemaining],
        [stake, 0, initialCoins - stake, remaining - 1]);
    }
    assert.deepEqual([current.bonusBet, current.paidSpins], [null, 1]);
    assert.equal(h.spin(current, 'bonus-extra', { mode: 'bonus' }).code, 'MODE_CONFLICT');
    assert.equal(h.control.draws.length, game.bonus.spins + 1);
    assert.equal(receipt(h.close(current)).closed, true);
  });
}

test('route validation distinguishes Kipas columns, Aztec adjacency and Phoenix sequence', () => {
  const [zeus, aztec, kipas, naga, phoenix] = GAMES;
  const compile = (game, route) => compileFixtureRules(game, { ...rulesFor(game), routes: [route] });
  assert.throws(() => compile(zeus, [0, 1, 2]), /INVALID_FIXTURE_RULES/);
  assert.throws(() => compile(naga, [0, 1, 2]), /INVALID_FIXTURE_RULES/);
  assert.doesNotThrow(() => compile(aztec, [0, 5, 6]));
  assert.throws(() => compile(aztec, [0, 2, 3]), /INVALID_FIXTURE_RULES/);
  assert.doesNotThrow(() => compile(kipas, [0, 6, 12, 8, 4]));
  assert.throws(() => compile(kipas, [0, 5, 12, 8, 4]), /INVALID_FIXTURE_RULES/);
  assert.doesNotThrow(() => compile(phoenix, [4, 5, 6]));
  assert.throws(() => compile(phoenix, [0, 1, 3]), /INVALID_FIXTURE_RULES/);
  const grid = gridFor(zeus, zeus.symbols.scatter);
  for (const cell of [0, 7, 14]) grid[cell] = zeus.symbols.base[0];
  assert.deepEqual(evaluateFixtureGrid(zeus, compileFixtureRules(zeus, rulesFor(zeus)), grid).matches, []);
});

test('rules expose the installed fixture and approved catalog while missing rules prevent play', () => {
  const h = harness({ games: [GAMES[0]] });
  const rules = h.call('rules', { gameId: 'zeus' }).data;
  assert.equal(rules.fixture.version, 'fixture-1');
  assert.equal(rules.fixture.retrigger, false);
  assert.equal(rules.fixture.multiplierScale, 1000);
  assert.deepEqual(rules.fixture.rules, rulesFor(GAMES[0]));
  assert.equal(h.call('rules', { gameId: 'aztec' }).data.fixture, null);
  assert.equal(h.open('aztec').code, 'RULES_UNAVAILABLE');
  assert.equal(h.open('not-v1').code, 'GAME_UNAVAILABLE');
  assert.equal(h.control.draws.length, 0);
});

test('minimum wager, gross versus net, Stop and presentation have no settlement side effects', () => {
  const h = harness();
  const game = GAMES[0];
  h.control.result = () => {
    const grid = gridFor(game);
    grid[grid.length - 1] = game.symbols.scatter;
    grid[grid.length - 2] = game.symbols.scatter;
    return { grid, multiplierMilli: 500 };
  };
  const active = receipt(h.open(game.id));
  assert.equal(h.spin(active, 'unsupported', { bet: 999 }).code, 'BET_FORBIDDEN');
  const settled = receipt(h.spin(active, 'one'));
  assert.deepEqual([settled.bet, settled.debit, settled.gross, settled.net, settled.bonusRemaining],
    [100000, 100000, 50000, -50000, 0]);
  const stop = slotPresentation(settled, { skip: true });
  assert.deepEqual(stop, { ...slotPresentation(settled), animate: false });
  assert.equal(stop.scatterStage, 2);
  assert.equal(stop.grid, settled.grid);
  assert.deepEqual(h.control.draws, [{ gameId: 'zeus', mode: 'paid', modelVersion: 'fixture-1' }]);
  assert.equal(h.recover(settled).data.coins, initialCoins - 50000);
});

test('zero by default and shared virtual balance; client cannot issue monetary operations', () => {
  const h = harness({ balances: [{ uid: 'alice', coins: initialCoins }] });
  const bob = receipt(h.open('zeus', 'open', 'bob.session-1'));
  assert.equal(h.spin(bob, 'no-coins', {}, 'bob.session-1').code, 'INSUFFICIENT_COINS');
  assert.equal(h.control.draws.length, 0);
  const alice = receipt(h.open('zeus'));
  assert.equal(h.open('aztec', 'another').code, 'SESSION_ALREADY_OPEN');
  const settled = receipt(h.spin(alice, 'one'));
  assert.equal(h.close(settled).ok, true);
  assert.equal(receipt(h.open('aztec', 'another')).coins, initialCoins - settled.debit);
  for (const action of ['grant', 'purchase', 'cashout', 'transfer', 'autospin', 'stop']) {
    assert.equal(h.call(action, {}).code, 'ACTION_FORBIDDEN');
  }
  assert.equal(h.call('open', { gameId: 'zeus', requestId: 'inject', coins: 1 }).code, 'INVALID_REQUEST');
});

test('explicit idempotent retry and authorized read-only recovery do not settle twice', () => {
  const h = harness();
  const active = receipt(h.open('zeus'));
  const first = receipt(h.spin(active, 'one'));
  const second = receipt(h.spin(first, 'two'));
  const duplicate = h.spin(active, 'one');
  assert.equal(duplicate.replay, true);
  assert.equal(duplicate.receipt, first);
  assert.equal(h.spin(active, 'one', { bet: 200000 }).code, 'REQUEST_CONFLICT');
  assert.equal(h.spin(active, 'stale').code, 'VERSION_CONFLICT');
  assert.equal(h.recover(active, 'one', 'alice.rotated-session').data.spin, first);
  assert.equal(h.recover(active, 'missing').data.spin, null);
  assert.equal(h.recover(active, 'one', 'bob.session-1').code, 'SESSION_UNAVAILABLE');
  assert.equal(h.recover(active).data.coins, second.coins);
  assert.equal(h.control.draws.length, 2);
});

test('failed audit reserves an invisible draft and retry after expiry neither redraws nor double debits', () => {
  const h = harness({ limits: { maxReceipts: 3 } });
  const active = receipt(h.open('zeus'));
  h.control.audit = false;
  assert.equal(h.spin(active, 'null').code, 'AUDIT_FAILED');
  h.control.audit = true;
  const pending = h.recover(active, 'null').data;
  assert.equal(pending.pending, true);
  assert.equal(pending.spin, null);
  assert.equal(pending.session.version, active.version);
  assert.equal(pending.coins, initialCoins);
  assert.equal(h.recover(active).data.pending, false);
  assert.equal(h.spin(active, 'second').code, 'SPIN_PENDING');
  assert.equal(h.open('aztec', 'bob-open', 'bob.session-1').ok, true);
  h.control.now = active.expiresAt;
  const committed = receipt(h.spin(active, 'null'));
  assert.equal(committed.coins, initialCoins - committed.bet);
  assert.equal(h.control.draws.length, 1);
  assert.equal(h.recover(active, 'null').data.pending, false);
  assert.equal(h.spin(active, 'null').replay, true);
  assert.equal(h.spin(committed, 'capacity').code, 'RECEIPT_CAPACITY');
});

test('access failures and session limits block fresh draws and keep balances consistent', () => {
  const h = harness({ limits: { maxPaidSpins: 1 } });
  const active = receipt(h.open('phoenix'));
  h.control.online = false;
  assert.equal(h.spin(active, 'offline').code, 'GATEWAY_UNAVAILABLE');
  h.control.online = true;
  h.control.proofOverrides = { revoked: true };
  assert.equal(h.spin(active, 'revoked').code, 'INVALID_SESSION');
  h.control.proofOverrides = { expiresAt: h.control.now };
  assert.equal(h.recover(active).code, 'INVALID_SESSION');
  h.control.proofOverrides = {};
  h.control.allowed = false;
  assert.equal(h.spin(active, 'forbidden').code, 'FORBIDDEN');
  h.control.allowed = true;
  assert.equal(h.control.draws.length, 0);
  h.control.now = active.expiresAt;
  assert.equal(h.spin(active, 'late').code, 'SESSION_LIMIT');
  receipt(h.close(active));
  const next = receipt(h.open('kipas', 'other'));
  const once = receipt(h.spin(next, 'only'));
  assert.equal(h.spin(once, 'second').code, 'SESSION_LIMIT');
  assert.equal(h.control.draws.length, 1);
});

test('invalid outcome, overflow and asynchronous ports leave the committed state untouched', () => {
  const game = GAMES[0];
  const h = harness();
  const active = receipt(h.open(game.id));
  const blank = gridFor(game, game.symbols.scatter);
  const malformed = gridFor(game);
  Object.defineProperty(malformed, 0, { get: () => assert.fail('unexpected accessor call') });
  const invalid = [
    { grid: blank, multiplierMilli: 400 },
    { grid: malformed, multiplierMilli: 0 },
    { grid: gridFor(game), multiplierMilli: { valueOf: () => assert.fail('unexpected coercion') } },
    { grid: gridFor(game), multiplierMilli: -1 },
    { grid: gridFor(game), multiplierMilli: Number.MAX_SAFE_INTEGER },
  ];
  for (const result of invalid) {
    h.control.result = () => result;
    assert.equal(h.spin(active, 'bad').code, 'OUTCOME_INVALID');
  }
  h.control.result = () => ({ grid: gridFor(game), multiplierMilli: 600000 });
  assert.equal(h.spin(active, 'overflow').code, 'BALANCE_OR_SESSION_LIMIT');
  h.control.result = async () => ({ grid: gridFor(game), multiplierMilli: 0 });
  assert.equal(h.spin(active, 'async').code, 'OUTCOME_UNAVAILABLE');
  assert.deepEqual(h.recover(active).data.session, { sessionId: 'slot-1', gameId: 'zeus',
    version: 1, expiresAt: 150, paidSpins: 0, bonusRemaining: 0, bonusBet: null, closed: false });
  assert.equal(h.recover(active).data.coins, initialCoins);
});

test('gateway refuses reentry and revalidates the session at receipt publication', () => {
  const h = harness();
  const active = receipt(h.open('zeus'));
  h.control.result = () => {
    assert.equal(h.spin(active, 'nested').code, 'SLOT_BUSY');
    h.control.proofOverrides = { sessionId: 'changed' };
    return { grid: gridFor(GAMES[0]), multiplierMilli: 0 };
  };
  assert.equal(h.spin(active, 'one').code, 'SESSION_CHANGED');
  h.control.proofOverrides = {};
  assert.equal(h.recover(active, 'one').data.coins, initialCoins);
  assert.equal(receipt(h.spin(active, 'one')).version, 2);
  assert.equal(h.control.draws.length, 1);
});

test('trusted configuration rejects duplicate model and balance entries', () => {
  const h = harness();
  const [one] = h.configuration.fixtureModels;
  assert.throws(() => createFixtureSlotDomain({ ...h.configuration, fixtureModels: [one, one] }), /INVALID_SLOT_MODELS/);
  assert.throws(() => harness({ balances: [{ uid: 'bob', coins: 1 }, { uid: 'bob', coins: 2 }] }), /INVALID_SLOT_BALANCES/);
  assert.throws(() => harness({ balances: [{ uid: 'bob', coins: -1 }] }), /INVALID_SLOT_BALANCES/);
});
