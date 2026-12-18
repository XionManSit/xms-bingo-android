'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const sdk = require('node:module').createRequire(require.resolve('../functions/slots'));
const { initializeApp, deleteApp } = sdk('firebase-admin/app');
const { getAuth } = sdk('firebase-admin/auth');
const { getFirestore } = sdk('firebase-admin/firestore');
const { playVerified156 } = require('../functions/ranked156');
const { getDatabase } = sdk('firebase-admin/database');
const { verifySession } = require('../functions/session156');

const projectId = 'demo-xms-v156';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
for (const name of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST']) {
  assert.match(process.env[name] || '', /^127\.0\.0\.1:\d+$/);
}
const app = initializeApp({ projectId, databaseURL: 'https://' + projectId + '.firebaseio.com' });
const auth = getAuth(app);
const root = getDatabase(app).ref('config');
const config = { read: async path => (await root.child(path).get()).val() };

async function fixture(name, emailVerified = true) {
  const email = name + '@example.invalid';
  const password = randomUUID();
  const user = await auth.createUser({ email, password, emailVerified });
  const renew = async () => {
    const response = await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST +
      '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
      method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    assert.equal(response.status, 200);
    return (await response.json()).idToken;
  };
  const profile = { email, authUid: user.uid };
  const index = 'emailIndex/' + name + '_at_example,invalid';
  await root.update({ [index]: { username: name, uid: user.uid }, ['users/' + name]: profile });
  return { email, uid: user.uid, token: await renew(), renew, index };
}

const db = getFirestore(app);

async function run() {
  const [north, south, other] = await Promise.all(['north', 'south', 'observer'].map(name => fixture(name)));
  const send = async (user, query) =>
    playVerified156(db, await verifySession({ auth, config }, user.token, 'player'), query);
  const create = { op: 'create', game: 'catur', request: randomUUID() };
  await assert.rejects(send(north, { ...create, game: 'ttt' }));
  const first = await send(north, create);
  const { id } = first;
  assert.equal((await send(north, create)).id, id);
  assert.equal((await send(south, { op: 'join', id })).room.me, 'O');
  await assert.rejects(send(other, { op: 'read', id }));
  await assert.rejects(send(north, { op: 'move', id, version: 0, i: 81920 }));
  const sequence = [[101, 85], [20, 52], [102, 70], [3, 71]];
  for (const [version, [from, to]] of sequence.entries()) {
    const player = version % 2 ? south : north;
    const opponent = version % 2 ? north : south;
    const q = { op: 'move', id, version, i: (128 * from + to) * 5 };
    await assert.rejects(send(opponent, q));
    if (version < 3) {
      assert.equal((await send(player, q)).room.moves.length, version + 1);
      continue;
    }
    const replies = await Promise.all([send(player, q), send(player, q)]);
    assert.deepEqual(replies[0], replies[1]);
  }
  const recovered = await send({ ...north, token: await north.renew() }, { op: 'read', id });
  assert.equal(recovered.room.winner, 'O');
  assert.equal(recovered.room.status, 'done');
  assert.equal(recovered.room.moves.length, 4);
  const amt = async account => (await db.collection('experience156').doc(account.uid).get()).data();
  assert.deepEqual(await amt(north), { units: 60, seq: 1 });
  assert.deepEqual(await amt(south), { units: 320, seq: 1 });
  assert.equal((await db.collection('officialResults156').get()).size, 1);
  assert.equal((await db.collection('experienceReceipts156').get()).size, 1);
  assert.equal((await db.collection('verifiedResults155').get()).size, 0);
  assert.equal((await db.collection('coins156').get()).size, 0);
  console.log('PASS two emulator-authenticated players: Catur, legal mate, retries, restored result, exactly one atomic EXP settlement');

  const square = await send(north, { ...create, game: 'kotak', request: randomUUID() });
  await send(south, { op: 'join', id: square.id });
  let state = await send(north, { op: 'read', id: square.id });
  while (state.room.status !== 'done') {
    const version = state.room.moves.length;
    assert(version < 30);
    const player = state.room.turn === 'X' ? north : south;
    state = await send(player, { op: 'move', id: square.id, version, i: state.room.board.edges.indexOf(-1) });
  }
  assert.equal(state.room.moves.length, 24);
  assert.equal((await db.collection('officialResults156').get()).size, 2);
  assert.equal((await amt(north)).seq, 2);
  assert.equal((await amt(south)).seq, 2);
  console.log('PASS Sambung Kotak: two verified identities, all 24 edges, terminal result and isolated EXP settlement');
}

run().catch(error => {
  console.error(error.name, error.message.slice(0, 150));
  process.exitCode = 1;
}).finally(() => deleteApp(app));
