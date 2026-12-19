'use strict';

const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getFirestore } = sdk('firebase-admin/firestore');
const { previewGrant, confirmGrant, returnCoins } = require('../functions/coin-grants156');

assert.equal(process.env.GCLOUD_PROJECT, 'demo-xms-v156');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/);
const app = initializeApp({ projectId: 'demo-xms-v156' });
const db = getFirestore(app);
const at = 1_770_000_000_000;
const accounts = Object.fromEntries(['owner', 'alice', 'bobby', 'carla'].map(uid => [
  uid, { uid, email: uid + '@example.invalid', emailVerified: true },
]));
const records = {
  'admin/email': accounts.owner.email,
  'users/alice': { authUid: 'alice', email: accounts.alice.email },
  'users/bobby': { authUid: 'bobby', email: accounts.bobby.email },
  'emailIndex/alice_at_example,invalid': { uid: 'alice', username: 'alice' },
  'emailIndex/bobby_at_example,invalid': { uid: 'bobby', username: 'bobby' },
};
const services = {
  db,
  auth: {
    verifyIdToken: async (token, checkRevoked) => {
      assert.equal(checkRevoked, true);
      return { ...accounts[token], email_verified: true, auth_time: Math.floor(at / 1000) };
    },
    getUser: async uid => accounts[uid],
    getUserByEmail: async email => Object.values(accounts).find(account => account.email === email),
  },
  config: { read: async key => records[key] ?? null },
};
const preview = (id, rows, token = 'owner') => previewGrant(services, token, id, rows, at);
const confirm = (id, delta = 0) => confirmGrant(services, 'owner', id, at + delta);
const read = async name => (await db.collection('coins156').doc(name).get()).data();

async function run() {
  const rows = [{ username: 'Bobby', amount: 6 }, { username: 'alice', amount: 4 }];
  const id = randomUUID();
  await assert.rejects(preview(id, rows, 'alice'), { code: 'admin-required' });
  await assert.rejects(preview(id, [...rows, { username: 'ALICE', amount: 1 }]), /duplicate/);
  await assert.rejects(preview(id, [{ username: '../alice', amount: 1 }]), /invalid/);
  const plan = await preview(id, rows);
  assert.deepEqual(plan.entries.map(e => [e.username, e.before, e.after]), [['alice', 0, 4], ['bobby', 0, 6]]);
  assert.deepEqual(await preview(id, [...rows].reverse()), plan);
  assert.equal(await read('alice'), undefined);
  await assert.rejects(preview(id, [{ username: 'alice', amount: 9 }]), /conflict/);

  const recipient = records['users/bobby'];
  records['users/bobby'] = { authUid: 'carla', email: accounts.carla.email };
  await assert.rejects(confirm(id), /recipient changed/);
  records['users/bobby'] = { ...recipient, nonaktif: true };
  await assert.rejects(confirm(id), /unavailable/);
  records['users/bobby'] = recipient;
  await assert.rejects(confirm(id, 300000), /expired/);

  const competing = randomUUID();
  await preview(competing, rows);
  const confirmed = await Promise.all(Array.from({ length: 4 }, () => confirm(id)));
  assert.equal(confirmed[0].state, 'confirmed');
  confirmed.forEach(value => assert.deepEqual(value, confirmed[0]));
  await assert.rejects(confirm(competing), /wallet changed/);
  assert.deepEqual(await read('alice'), { units: 4, seq: 1 });
  assert.deepEqual(await read('bobby'), { units: 6, seq: 1 });
  assert.equal((await db.collection('coinGrantAudit156').get()).size, 1);
  assert.equal((await db.collection('coins156').doc('alice').collection('entries').get()).size, 1);
  assert.equal((await db.collection('slotWallets155').get()).size, 0);
  const debitId = randomUUID();
  const debit = (token, amount, request = debitId) => returnCoins(services, token, request, amount, at);
  await assert.rejects(debit('alice', 0), /invalid amount/);
  await assert.rejects(debit('alice', 5), /insufficient/);
  const returned = await Promise.all(Array.from({ length: 4 }, () => debit('alice', 3)));
  for (const item of returned) assert.deepEqual(item, returned[0]);
  assert.equal(returned[0].recipient, accounts.owner.uid);
  assert.notEqual(returned[0].recipient, accounts.bobby.uid);
  await assert.rejects(debit('alice', 4), /conflict/);
  await assert.rejects(debit('alice', 2, randomUUID()), /insufficient/);
  assert.deepEqual(await read('alice'), { units: 1, seq: 2 });
  assert.deepEqual(await read('bobby'), { units: 6, seq: 1 });
  assert.equal(await read('owner'), undefined);
  assert.equal((await db.collection('coinReturnAudit156').get()).size, 1);
  assert.equal((await db.collection('coins156').doc('alice').collection('entries').get()).size, 2);
  const { auditCoins156 } = require('../functions/coin-audit156');
  const capture = async ref => (await ref.get()).docs.map(doc => ({ id: doc.id, value: doc.data() }));
  const snapshot = {
    wallets: await Promise.all(['alice', 'bobby'].map(async uid => ({
      uid, ...(await read(uid)),
      entries: await capture(db.collection('coins156').doc(uid).collection('entries').orderBy('seq')),
    }))),
    grantBatches: await capture(db.collection('coinGrantBatches156')),
    grantAudit: await capture(db.collection('coinGrantAudit156')),
    returns: await capture(db.collection('coinReturnReceipts156')),
    returnAudit: await capture(db.collection('coinReturnAudit156')),
  };
  assert.deepEqual(auditCoins156(snapshot), { wallets: 2, ledgerEntries: 3 });
  for (const change of [
    copy => copy.wallets[0].units++,
    copy => copy.wallets[0].entries.reverse(),
    copy => { copy.wallets[1].entries[0].value.actor = 'qaImposter'; },
    copy => copy.wallets.pop(),
    copy => copy.grantAudit.pop(),
    copy => { copy.returns[0].value.amount++; },
    copy => { copy.returnAudit[0].value.recipient = 'bobby'; },
  ]) {
    const mutated = structuredClone(snapshot);
    change(mutated);
    assert.throws(() => auditCoins156(mutated), /Coin integrity/);
  }
  console.log('PASS audit of coin snapshot from Firestore: 2 wallets, 3 entries, 7 altered snapshots denied');
  const { updateCoinRestriction } = require('../functions/coin-restrictions156');
  const testDraft = randomUUID();
  await preview(testDraft, rows);
  const lock = { requestId: randomUUID(), target: 'bobby', locked: true, expectedRevision: 0 };
  const change = (command, token = 'owner') => updateCoinRestriction(services, token, command, at);
  await assert.rejects(change(lock, 'alice'), { code: 'admin-required' });
  const result = await change(lock);
  assert.deepEqual(await change(lock), result);
  await assert.rejects(change({ ...lock, locked: false }), /conflict/);
  await assert.rejects(confirm(testDraft), /restricted/);
  await assert.rejects(debit('bobby', 1, randomUUID()), /restricted/);
  await assert.rejects(change({ ...lock, requestId: randomUUID(), locked: false }), /revision changed/);
  await change({ ...lock, requestId: randomUUID(), locked: false, expectedRevision: 1 });
  const global = { requestId: randomUUID(), target: null, locked: true, expectedRevision: 0 };
  await change(global);
  await assert.rejects(confirm(testDraft), /restricted/);
  await assert.rejects(debit('alice', 1, randomUUID()), /restricted/);
  assert.deepEqual(await debit('alice', 3), returned[0]);
  await change({ ...global, requestId: randomUUID(), locked: false, expectedRevision: 1 });
  assert.equal((await confirm(testDraft)).state, 'confirmed');
  assert.deepEqual(await read('alice'), { units: 5, seq: 3 });
  assert.deepEqual(await read('bobby'), { units: 12, seq: 2 });
  assert.equal((await db.collection('coinRestrictionAudit156').get()).size, 4);
  console.log('PASS account lock and global pause, stale revision refused, replay retained, admin unlock restores transactions');
  console.log('PASS player return to configured operator, 4 retries, 4 denials, no spendable operator credit');
  console.log('PASS grant draft without balance mutation, 4 confirmations converge, 8 denials, atomic V156 ledger and audit');

  if (!process.argv.includes('--slot')) return;
  const { settleSlot156, findSlot156 } = require('../functions/slot-settle156');
  const { VERSION } = require('../functions/slot-model156');
  const cmd = (game = 'zeus') => ({ requestId: randomUUID(), game, version: VERSION });
  const play = (command, token = 'alice') => settleSlot156(services, token, command, at);
  const initial = cmd();
  await assert.rejects(play(initial), /Unavailable slot balance/);
  await assert.rejects(play({ ...initial, payout: 100 }), /Invalid slot command/);
  await assert.rejects(play(cmd('dragon')), /Invalid slot command/);
  assert.equal(await findSlot156(services, 'alice', initial.requestId), null);

  const funding = randomUUID();
  await preview(funding, [{ username: 'alice', amount: 60 }]);
  await confirm(funding);
  const committed = await Promise.all(Array.from({ length: 4 }, () => play(initial)));
  for (const result of committed) assert.deepEqual(result, committed[0]);
  const { entry, round } = committed[0];
  assert.equal(entry.cost, 10);
  assert.equal(entry.after, 65 - 10 + round.payout);
  assert.deepEqual(await read('alice'), { seq: 5, units: entry.after });
  assert.equal((await db.collection('slotReceipts156').get()).size, 1);
  assert.deepEqual(await findSlot156(services, 'alice', initial.requestId), committed[0]);
  assert.equal(await findSlot156(services, 'bobby', initial.requestId), null);
  await assert.rejects(play({ ...initial, game: 'aztec' }), /Slot request conflict/);

  const locked = { requestId: randomUUID(), target: null, locked: true, expectedRevision: 2 };
  await change(locked);
  await assert.rejects(play(cmd()), /restricted/);
  assert.deepEqual(await play(initial), committed[0]);
  await change({ ...locked, requestId: randomUUID(), locked: false, expectedRevision: 3 });

  const different = await Promise.all([play(cmd('phoenix')), play(cmd('kipas'))]);
  assert.deepEqual(different.map(value => value.entry.seq).sort(), [6, 7]);
  const themeRounds = [committed[0], ...different, await play(cmd('aztec')), await play(cmd('naga'))];
  assert.deepEqual(themeRounds.map(value => value.entry.game).sort(), ['aztec', 'kipas', 'naga', 'phoenix', 'zeus']);
  assert(themeRounds.every(({ entry, round }) => entry.cost === 10 && round.symbols.length === 9));
  assert.equal((await db.collection('slotReceipts156').get()).size, 5);
  const exported = {
    ...snapshot,
    wallets: await Promise.all(['alice', 'bobby'].map(async uid => ({
      uid, ...(await read(uid)),
      entries: await capture(db.collection('coins156').doc(uid).collection('entries').orderBy('seq')),
      slotStates: await capture(db.collection('coins156').doc(uid).collection('slotState')),
    }))),
    grantBatches: await capture(db.collection('coinGrantBatches156')),
    grantAudit: await capture(db.collection('coinGrantAudit156')),
    slotReceipts: await capture(db.collection('slotReceipts156')),
  };
  assert.deepEqual(auditCoins156(exported), { wallets: 2, ledgerEntries: 11 });
  for (const alter of [
    copy => { copy.slotReceipts[0].value.round.payout++; },
    copy => { copy.slotReceipts.pop(); },
    copy => { copy.wallets[0].slotStates[0].value.freeRemaining++; },
    copy => { copy.wallets[0].slotStates[0].value.carry = { row: 2, column: 2, remaining: 1 }; },
    copy => { copy.wallets[0].slotStates.pop(); },
    copy => { copy.wallets[0].slotStates[1].id = copy.wallets[0].slotStates[0].id; },
  ]) {
    const changed = structuredClone(exported);
    alter(changed);
    assert.throws(() => auditCoins156(changed), /Coin integrity/);
  }
  console.log('PASS atomic demo coin ledger and official result, 4 retries, competing requests, UID isolation, lock and archive audit');
  const olderArchive = structuredClone(exported);
  for (const wallet of olderArchive.wallets) delete wallet.slotStates;
  assert.deepEqual(auditCoins156(olderArchive), { wallets: 2, ledgerEntries: 11 });
  console.log('PASS one paid candidate round for each of the five themes and 11 audited ledger entries');
  console.log('PASS archived theme state matches five receipts; altered free spins, carry, missing and duplicate states rejected; legacy export accepted');

  const { auditArchive } = require('../functions/backup-audit156');
  const { sealSnapshot, openSnapshot } = require('./v156/backup-envelope.cjs');
  const archive = { schema: 1, scope: ['alice', 'bobby'], coins155: [], coins156: exported,
    experience156: { wallets: [], results: [], receipts: [] } };
  const key = randomBytes(32);
  const sealed = sealSnapshot(Buffer.from(JSON.stringify(archive)), key, { source: 'synthetic', createdAt: at });
  const restored = JSON.parse(openSnapshot(sealed, key, 'synthetic').bytes);
  assert.deepEqual(auditArchive(restored).coins156, { wallets: 2, ledgerEntries: 11 });
  assert.throws(() => auditArchive({ ...restored, scope: ['alice'] }), /V156 coin account outside scope/);
  const outOfScopePreview = structuredClone(restored);
  const draft = outOfScopePreview.coins156.grantBatches.find(record => record.value.state === 'preview');
  draft.value.rows[0].uid = 'carla';
  assert.throws(() => auditArchive(outOfScopePreview), /V156 coin account outside scope/);
  console.log('PASS encrypted V156 coin archive restored and audited; out-of-scope wallet and preview rejected');

  const { initializeTestEnvironment, assertFails } = require('@firebase/rules-unit-testing');
  const { doc, getDoc, setDoc } = require('firebase/firestore');
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
  const rules = require('node:fs').readFileSync('firestore.rules', 'utf8');
  const env = await initializeTestEnvironment({ projectId: 'demo-xms-v156',
    firestore: { host, port: Number(port), rules } });
  try {
    const clients = [env.unauthenticatedContext(), env.authenticatedContext('alice'),
      env.authenticatedContext('carla'), env.authenticatedContext('owner', { admin: true })];
    for (const client of clients) {
      const firestore = client.firestore();
      for (const path of ['coins156/alice', 'coins156/alice/slotState/zeus',
        'coins156/alice/entries/' + entry.id, 'slotReceipts156/' + entry.id]) {
        const ref = doc(firestore, path);
        await assertFails(getDoc(ref));
        await assertFails(setDoc(ref, { candidate: true }));
      }
    }
    console.log('PASS 32 direct client reads and writes denied for wallet, slot state, ledger and receipt');
  } finally {
    await env.cleanup();
  }

  // An isolated emulator fixture creates pending free spins without depending on the random trigger.
  const state = db.collection('coins156').doc('bobby').collection('slotState').doc('naga');
  await state.set({ carry: null, freeRemaining: 2 });
  const freeRequest = cmd('naga');
  const [free, retry] = await Promise.all([play(freeRequest, 'bobby'), play(freeRequest, 'bobby')]);
  assert.deepEqual(free, retry);
  assert.equal(free.entry.before, 12);
  assert.equal(free.entry.cost, 0);
  assert.equal(free.entry.after, free.entry.before + free.round.payout);
  assert.equal(free.round.free.remaining, 1);
  assert.equal((await state.get()).get('freeRemaining'), 1);
  assert.equal((await db.collection('slotReceipts156').get()).size, 6);
  assert.deepEqual(await read('bobby'), { seq: 3, units: free.entry.after });
  const capped = { seq: 3, units: 1_000_000_000 };
  await db.collection('coins156').doc('bobby').set(capped);
  await assert.rejects(play(cmd('naga'), 'bobby'), /Slot wallet limit/);
  assert.deepEqual(await read('bobby'), capped);
  assert.equal((await state.get()).get('freeRemaining'), 1);
  assert.equal((await db.collection('slotReceipts156').get()).size, 6);
  assert.equal((await db.collection('slotWallets155').get()).size, 0);
  assert.equal((await db.collection('experience156').get()).size, 0);
  console.log('PASS pending Free Spin fixture consumed once with receipt, balance and remaining state; V155 and EXP untouched');
  console.log('PASS wallet headroom refusal preserves pending Free Spin and leaves no receipt');
}
run().catch(error => {
  console.error(error.name, error.message.slice(0, 200));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
