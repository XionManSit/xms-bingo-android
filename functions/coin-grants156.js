'use strict';

const { createHash } = require('node:crypto');
const { verifySession } = require('./session156');
const { assertCoinWritable } = require('./coin-restrictions156');

const MAX_BALANCE = 1_000_000_000;
const LIMIT = 12;
const TTL = 300_000;
const uid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value) && !/^__.*__$/.test(value);

function requireValid(condition, rule) {
  if (!condition) throw new Error(rule);
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function batchKey(actor, requestId) {
  requireValid(typeof requestId === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId), 'invalid request');
  return digest([actor, requestId]);
}

function normalize(entries) {
  requireValid(Array.isArray(entries) && entries.length > 0 && entries.length <= LIMIT, 'invalid batch size');
  const seen = new Set();
  return entries.map(row => {
    requireValid(row && Object.keys(row).length === 2 && typeof row.username === 'string' &&
      Number.isSafeInteger(row.amount) && row.amount > 0 && row.amount <= MAX_BALANCE, 'invalid entry');
    const username = row.username.trim().toLowerCase();
    requireValid(/^[a-z0-9_-]{3,40}$/.test(username) && !seen.has(username), 'invalid or duplicate username');
    seen.add(username);
    return { username, amount: row.amount };
  }).sort((a, b) => a.username.localeCompare(b.username, 'en'));
}

async function resolveRecipients({ auth, config }, rows, actor, now) {
  const seen = new Set();
  const resolved = await Promise.all(rows.map(async row => {
    const [user, host, block] = await Promise.all([
      config.read('users/' + row.username), config.read('hosts/' + row.username),
      config.read('blokir/' + row.username),
    ]);
    const records = [user, host].filter(profile => profile != null);
    requireValid(records.length > 0, 'recipient missing');
    const recipient = records[0].authUid;
    requireValid(uid(recipient) && recipient !== actor, 'invalid recipient');
    const current = await auth.getUser(recipient);
    requireValid(current.uid === recipient && !current.disabled && current.emailVerified === true &&
      typeof current.email === 'string' && records.every(profile => profile.authUid === recipient &&
        !profile.nonaktif && typeof profile.email === 'string' &&
        profile.email.toLowerCase() === current.email.toLowerCase()) &&
      !(Number.isFinite(block?.sampai) && block.sampai > now), 'recipient unavailable');
    return { ...row, uid: recipient };
  }));
  for (const row of resolved) {
    requireValid(!seen.has(row.uid), 'duplicate recipient UID');
    seen.add(row.uid);
  }
  return resolved;
}

function balance(snapshot) {
  const wallet = snapshot.exists ? snapshot.data() : { units: 0, seq: 0 };
  requireValid(Number.isSafeInteger(wallet.units) && wallet.units >= 0 && wallet.units <= MAX_BALANCE &&
    Number.isSafeInteger(wallet.seq) && wallet.seq >= 0 && wallet.seq < Number.MAX_SAFE_INTEGER, 'invalid wallet');
  return wallet;
}

function walletRefs(db, rows) {
  return rows.map(row => db.collection('coins156').doc(row.uid));
}

function planView(plan) {
  return { state: plan.state, expiresAt: plan.expiresAt,
    entries: plan.rows.map(({ username, amount, before, after }) => ({ username, amount, before, after })) };
}

async function previewGrant(services, token, requestId, entries, now = Date.now()) {
  const { uid: actor } = await verifySession(services, token, 'admin', now);
  const { db } = services;
  const key = batchKey(actor, requestId);
  const normalized = normalize(entries);
  const fingerprint = digest(normalized);
  const draft = db.collection('coinGrantBatches156').doc(key);
  const old = await draft.get();
  if (old.exists) {
    const plan = old.data();
    requireValid(plan.actor === actor && plan.fingerprint === fingerprint, 'request ID conflict');
    return planView(plan);
  }
  const recipients = await resolveRecipients(services, normalized, actor, now);
  return db.runTransaction(async tx => {
    const current = await tx.get(draft);
    if (current.exists) {
      const plan = current.data();
      requireValid(plan.actor === actor && plan.fingerprint === fingerprint, 'request ID conflict');
      return planView(plan);
    }
    await assertCoinWritable(tx, db, recipients.map(row => row.uid));
    const found = await tx.getAll(...walletRefs(db, recipients));
    const rows = recipients.map((row, i) => {
      const { units, seq } = balance(found[i]);
      requireValid(units + row.amount <= MAX_BALANCE, 'balance limit');
      return { ...row, before: units, after: units + row.amount, seq: seq + 1 };
    });
    const plan = { actor, fingerprint, expiresAt: now + TTL, rows, state: 'preview' };
    tx.create(draft, plan);
    return planView(plan);
  });
}

async function confirmGrant(services, token, requestId, now = Date.now()) {
  const { uid: actor } = await verifySession(services, token, 'admin', now);
  const { db } = services;
  const key = batchKey(actor, requestId);
  const draft = db.collection('coinGrantBatches156').doc(key);
  const plan = (await draft.get()).data();
  requireValid(plan?.actor === actor, 'preview required');
  if (plan.state === 'confirmed') return planView(plan);
  requireValid(plan.state === 'preview' && plan.expiresAt > now, 'preview expired');
  const recipients = await resolveRecipients(services, plan.rows, actor, now);
  requireValid(recipients.every((row, i) => row.uid === plan.rows[i].uid), 'recipient changed');

  return db.runTransaction(async tx => {
    const current = (await tx.get(draft)).data();
    requireValid(current?.actor === actor && current.fingerprint === plan.fingerprint, 'preview changed');
    if (current.state === 'confirmed') return planView(current);
    requireValid(current.state === 'preview' && current.expiresAt > now && digest(current.rows) === digest(plan.rows),
      'preview changed');
    await assertCoinWritable(tx, db, current.rows.map(row => row.uid));
    const refs = walletRefs(db, current.rows);
    const snapshots = await tx.getAll(...refs);
    current.rows.forEach((row, i) => {
      const wallet = balance(snapshots[i]);
      requireValid(wallet.units === row.before && wallet.seq + 1 === row.seq, 'wallet changed');
      tx.set(refs[i], { units: row.after, seq: row.seq }, { merge: true });
      tx.create(refs[i].collection('entries').doc(key), { ...row, actor, batch: key, kind: 'grant', time: now });
    });
    tx.update(draft, { state: 'confirmed', confirmedAt: now });
    tx.create(db.collection('coinGrantAudit156').doc(key), { actor, batch: key, time: now, count: current.rows.length });
    return planView({ ...current, state: 'confirmed' });
  });
}

// An ordinary player can return only their own coins. The operator is
// resolved by the server, and no spendable wallet is credited.
async function returnCoins(services, token, requestId, amount, now = Date.now()) {
  const { uid: actor } = await verifySession(services, token, 'player', now);
  requireValid(Number.isSafeInteger(amount) && amount > 0 && amount <= MAX_BALANCE, 'invalid amount');
  const { db, auth, config } = services;
  const key = digest(['return', batchKey(actor, requestId)]);
  const receipt = db.collection('coinReturnReceipts156').doc(key);

  function replay(snapshot) {
    const existing = snapshot.data();
    requireValid(existing?.actor === actor && existing.amount === amount, 'return request conflict');
    return existing;
  }

  const prior = await receipt.get();
  if (prior.exists) return replay(prior);

  const email = await config.read('admin/email');
  requireValid(typeof email === 'string' && email.length > 0, 'return operator unavailable');
  const operator = await auth.getUserByEmail(email);
  requireValid(uid(operator?.uid) && operator.uid !== actor && operator.email === email &&
    operator.emailVerified === true && !operator.disabled, 'return operator unavailable');

  return db.runTransaction(async tx => {
    const current = await tx.get(receipt);
    if (current.exists) return replay(current);

    await assertCoinWritable(tx, db, [actor]);
    const walletRef = db.collection('coins156').doc(actor);
    const wallet = balance(await tx.get(walletRef));
    requireValid(wallet.units >= amount, 'insufficient balance');
    const result = {
      uid: actor, actor, recipient: operator.uid, amount, id: key, kind: 'return', time: now,
      before: wallet.units, after: wallet.units - amount, seq: wallet.seq + 1,
    };
    tx.set(walletRef, { units: result.after, seq: result.seq }, { merge: true });
    tx.create(walletRef.collection('entries').doc(key), result);
    tx.create(receipt, result);
    tx.create(db.collection('coinReturnAudit156').doc(key), {
      actor, recipient: operator.uid, entry: key, amount, time: now,
    });
    return result;
  });
}

module.exports = { previewGrant, confirmGrant, returnCoins };
