'use strict';

function game(id, name, cols, rows, mechanism, base, premium, wild, scatter, bonus, spins, multiplier, bets) {
  return Object.freeze({
    id, name, cols, rows, mechanism,
    symbols: Object.freeze({
      base: Object.freeze(base), premium: Object.freeze(premium), wild, scatter,
    }),
    bonus: Object.freeze({ name: bonus, spins, multiplier }),
    bets: Object.freeze(bets),
    currency: 'virtual-coin',
    redeemable: false,
    purchasable: false,
    productionRules: 'approval-required',
  });
}

const GAMES = Object.freeze([
  game('zeus', 'Zeus', 6, 5, 'connected-group',
    ['helm', 'perisai', 'kendi', 'cincin', 'koin', 'gulungan'],
    ['elang', 'trisula', 'mahkota', 'kristal', 'pedang-olympus'],
    'petir-emas', 'scatter-zeus', 'Olympus Lightning', 8, 'Lightning Multiplier',
    [100000, 200000, 400000, 800000, 1500000, 3000000, 5000000, 8000000, 15000000, 20000000]),
  game('aztec', 'Aztec', 5, 4, 'symbol-path',
    ['batu-giok', 'gerabah', 'jagung', 'gelang', 'topeng-batu', 'obsidian'],
    ['jaguar', 'kalender-emas', 'patung', 'piramida-emas'],
    'matahari-aztec', 'gerbang-kuil', 'Golden Temple', 10, 'Treasure Multiplier',
    [90000, 180000, 350000, 700000, 1200000, 2500000, 4000000, 7000000, 12000000, 18000000]),
  game('kipas', 'Kipas', 5, 3, 'payline',
    ['lentera', 'teratai', 'mutiara', 'porselen', 'payung'],
    ['kipas-sutra', 'kipas-giok', 'kipas-kristal', 'kipas-kerajaan'],
    'kipas-berlian', 'kipas-emas', 'Royal Fortune', 12, 'Royal Multiplier',
    [80000, 160000, 320000, 640000, 1000000, 2000000, 3500000, 6000000, 10000000, 15000000]),
  game('naga', 'Naga', 5, 5, 'group-size',
    ['sisik', 'bambu', 'segel', 'lonceng', 'giok-merah', 'gulungan-kerajaan'],
    ['cakar-naga', 'tanduk-naga', 'telur-naga', 'bola-naga', 'takhta-naga'],
    'naga-merah', 'naga-emas', 'Dragon Emperor', 6, 'Dragon Multiplier',
    [120000, 240000, 500000, 900000, 1800000, 3500000, 6000000, 10000000, 18000000, 22000000]),
  game('phoenix', 'Phoenix', 6, 4, 'symbol-sequence',
    ['bara', 'batu-lava', 'bulu', 'obor', 'cincin-api', 'batu-matahari', 'abu-kristal'],
    ['sayap-api', 'telur-phoenix', 'rubi', 'tongkat-api', 'mahkota-api'],
    'phoenix-merah', 'phoenix-emas', 'Eternal Flame', 9, 'Eternal Flame Multiplier',
    [150000, 300000, 600000, 1000000, 2000000, 4000000, 7000000, 12000000, 20000000, 25000000]),
]);

const specs = new Map(GAMES.map(item => [item.id, item]));

function readGame(id) {
  return specs.get(id) ?? null;
}

module.exports = { GAMES, readGame };
