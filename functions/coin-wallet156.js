'use strict';

const MAX_BALANCE = 1_000_000_000;

function readWallet(snapshot) {
  const wallet = snapshot.exists ? snapshot.data() : { units: 0, seq: 0 };
  if (!Number.isSafeInteger(wallet.units) || wallet.units < 0 || wallet.units > MAX_BALANCE ||
      !Number.isSafeInteger(wallet.seq) || wallet.seq < 0 || wallet.seq >= Number.MAX_SAFE_INTEGER) {
    throw new Error('invalid wallet');
  }
  return wallet;
}

module.exports = { readWallet, MAX_BALANCE };
