'use strict';

const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { verifySession } = require('../../functions/session156');
const { settleSlot156, findSlot156 } = require('../../functions/slot-settle156');

const projectId = 'demo-xms-v156';
const maxBytes = 2048;
const maxInFlightSpins = 128;
const invalidSlot = new Set(['Invalid slot command', 'Invalid slot request']);
const unavailableSlot = new Set(['Slot request conflict', 'Unavailable slot balance', 'Slot wallet limit',
  'coin operations restricted']);

class RequestError extends Error {
  constructor(status) {
    super('Request rejected');
    this.status = status;
  }
}

async function readObject(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415);
  }
  if (Number(req.headers['content-length']) > maxBytes) throw new RequestError(413);
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) throw new RequestError(413);
    chunks.push(chunk);
  }
  let object;
  try { object = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new RequestError(400); }
  if (!object || Object.getPrototypeOf(object) !== Object.prototype) throw new RequestError(400);
  return object;
}

function reply(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store', 'Connection': 'close' });
  res.end(body);
}

async function serve(services, spin, req, res) {
  try {
    if (!['/slot/spin', '/slot/reconcile'].includes(req.url)) throw new RequestError(404);
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      throw new RequestError(405);
    }
    const auth = /^Bearer ([\w.-]{1,8192})$/.exec(req.headers.authorization || '');
    if (!auth) throw new RequestError(401);
    const body = await readObject(req);
    if (req.url === '/slot/spin') {
      reply(res, 200, await spin(auth[1], body));
      return;
    }
    if (Object.keys(body).length !== 1 || !Object.hasOwn(body, 'requestId')) throw new RequestError(400);
    const receipt = await findSlot156(services, auth[1], body.requestId);
    reply(res, 200, { receipt });
  } catch (error) {
    if (res.destroyed || res.headersSent) return;
    let status = 503;
    if (error instanceof RequestError) status = error.status;
    else if (invalidSlot.has(error.message)) status = 400;
    else if (unavailableSlot.has(error.message)) status = 409;
    else if (['profile-required', 'blocked', 'account-changed', 'unverified-email'].includes(error.code)) status = 403;
    else if (['invalid-token', 'auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired',
      'auth/id-token-revoked', 'auth/user-disabled', 'auth/user-not-found'].includes(error.code)) status = 401;
    req.resume();
    reply(res, status, { error: status === 503 ? 'Layanan tidak tersedia.' : 'Permintaan ditolak.' });
  }
}

// This adapter is for the demo emulators only. It owns the clients and bind address.
async function startDemoSlot() {
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  for (const key of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST']) {
    assert.match(process.env[key] || '', /^127\.0\.0\.1:\d+$/);
  }
  const sdk = require('node:module').createRequire(require.resolve('../../functions/slots'));
  const { initializeApp, deleteApp } = sdk('firebase-admin/app');
  const { getAuth } = sdk('firebase-admin/auth');
  const { getDatabase } = sdk('firebase-admin/database');
  const { getFirestore } = sdk('firebase-admin/firestore');
  const app = initializeApp({ projectId, databaseURL: 'https://' + projectId + '-default-rtdb.firebaseio.com' });
  const configRoot = getDatabase(app).ref('config');
  const services = { auth: getAuth(app), db: getFirestore(app),
    config: { read: async key => (await configRoot.child(key).get()).val() } };
  const inFlight = new Map();
  let coalescedSpins = 0;
  async function spin(token, body) {
    // Share only requests in progress from the exact same session and body.
    // Firestore retains authority over outcomes and replays across processes.
    const key = JSON.stringify([token, body]);
    const ongoing = inFlight.get(key);
    if (ongoing) {
      await verifySession(services, token, 'player');
      coalescedSpins++;
      return ongoing;
    }
    if (inFlight.size >= maxInFlightSpins) return settleSlot156(services, token, body);
    const operation = settleSlot156(services, token, body);
    inFlight.set(key, operation);
    try {
      return await operation;
    } finally {
      inFlight.delete(key);
    }
  }
  const server = createServer({ requestTimeout: 10000 }, (req, res) => void serve(services, spin, req, res));
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
  } catch (error) {
    await deleteApp(app);
    throw error;
  }
  return { base: 'http://127.0.0.1:' + server.address().port, services, configRoot,
    diagnostics: () => ({ coalescedSpins, pendingSpins: inFlight.size }),
    close: async () => {
      await new Promise(resolve => server.close(resolve));
      await deleteApp(app);
    } };
}

module.exports = { startDemoSlot };
