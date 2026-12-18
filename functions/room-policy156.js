'use strict';
const { permitsMode } = require('./catalog156');

// Resolve an existing room from its trusted record. Numeric legacy codes carry
// no title, so a mode or title supplied by the client is not sufficient.
function admitRoom({ code, game, room, detectedGame, isLegacyCode }) {
  if (!permitsMode(game, 'multi') || typeof code !== 'string' || !room ||
      typeof isLegacyCode !== 'boolean' || room.code !== code || room.game !== game) return false;
  if (isLegacyCode) return /^[0-9]{1,6}$/.test(code) && !detectedGame;
  return /^[A-Z]{2}[0-9]{1,6}$/.test(code) && detectedGame === game;
}

module.exports = { admitRoom };
