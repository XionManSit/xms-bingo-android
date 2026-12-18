'use strict';

const { auditSnapshot } = require('./experience-ledger156');
const { audit: auditCoins } = require('./integrity');
const { auditCoins156 } = require('./coin-audit156');

const isUid = uid => typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid);

function requireIntegrity(condition, reason) {
  if (!condition) throw new Error('Backup integrity: ' + reason);
}

// Validate only a selected archive scope. A valid archive does not prove that
// the operator exported every account or reached a consistent production cut.
function auditArchive(archive) {
  requireIntegrity(archive?.schema === 1 && Array.isArray(archive.scope) &&
    Array.isArray(archive.coins155) && archive.experience156, 'invalid manifest');
  const { scope, coins155, experience156 } = archive;
  const accounts = new Set(scope);
  requireIntegrity(scope.length > 0 && scope.every(isUid) && accounts.size === scope.length, 'invalid UID scope');

  const exp = auditSnapshot(experience156);
  for (const wallet of experience156.wallets) {
    requireIntegrity(accounts.has(wallet.uid), 'EXP account outside scope');
  }
  for (const source of experience156.results) {
    requireIntegrity(Array.isArray(source.result?.participants) &&
      source.result.participants.length > 0 &&
      source.result.participants.every(entry => accounts.has(entry.uid)), 'match participant outside scope');
  }

  const wallets = new Set();
  const ids = new Set();
  let entries = 0;
  for (const snapshot of coins155) {
    requireIntegrity(accounts.has(snapshot.uid) && !wallets.has(snapshot.uid), 'duplicate or undeclared coin wallet');
    wallets.add(snapshot.uid);
    for (const [id, request] of Object.entries(snapshot.requests)) {
      requireIntegrity(/^[a-f0-9]{64}$/.test(id) && !ids.has(id) &&
        request.uid === snapshot.uid, 'duplicate or cross-account coin request');
      ids.add(id);
    }
    const result = auditCoins(snapshot);
    entries += result.seq;
  }
  const report = { accounts: accounts.size, coinWallets: wallets.size, coinEntries: entries, experience: exp };
  if (Object.hasOwn(archive, 'coins156')) {
    const coin = archive.coins156;
    requireIntegrity(coin && Array.isArray(coin.wallets) && Array.isArray(coin.grantBatches), 'invalid V156 coin archive');
    requireIntegrity(coin.wallets.every(wallet => accounts.has(wallet.uid)) &&
      coin.grantBatches.every(({ value }) => Array.isArray(value?.rows) &&
        value.rows.every(row => accounts.has(row.uid))), 'V156 coin account outside scope');
    report.coins156 = auditCoins156(coin);
  }
  return report;
}

module.exports = { auditArchive };
