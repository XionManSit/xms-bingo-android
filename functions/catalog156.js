'use strict';

// Stable category and title identifiers for API contracts. Historical IDs stay
// in their existing storage and are not remapped to the five new slot themes.
const groups = {
  bingo: [['bingo75', 'Bingo 75'], ['multi', 'Bingo Multiplayer']],
  board: [['ular', 'Ular Tangga'], ['ludo', 'Ludo'], ['gaple', 'Domino Gaple'],
    ['kapal', 'Perang Kapal'], ['kotak', 'Sambung Kotak'], ['catur', 'Catur']],
  slot: [['zeus', 'Zeus'], ['aztec', 'Aztec'], ['kipas', 'Kipas'], ['naga', 'Naga'], ['phoenix', 'Phoenix']],
};

const catalog = Object.freeze(Object.entries(groups).flatMap(([category, rows]) =>
  rows.map(([id, title]) => Object.freeze({ id, title, category, sessionRequired: true }))));
const byId = new Map(catalog.map(game => [game.id, game]));
const cpuLevels = Object.freeze(['easy', 'normal', 'hard', 'extreme']);

function permitsMode(id, mode, difficulty) {
  const game = byId.get(id);
  if (!game) return false;
  if (mode === 'ai') return game.category === 'board' && cpuLevels.includes(difficulty);
  if (difficulty !== undefined) return false;
  if (mode === 'multi') return game.category === 'board' || game.category === 'bingo';
  return mode === 'slot' && game.category === 'slot';
}

module.exports = { catalog, cpuLevels, permitsMode };
