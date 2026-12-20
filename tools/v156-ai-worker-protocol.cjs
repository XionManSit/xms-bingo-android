'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const engine = require('../xms-game132.js');

const root = path.resolve(__dirname, '..');
const workerPath = path.join(root, 'xms-extreme155.js');
const imports = "if(!node)importScripts('xms-game132.js','xms-bot135.js');";
const workerSource = fs.readFileSync(workerPath, 'utf8');

function makeEmbeddedSource() {
  assert(workerSource.includes(imports), 'Worker bootstrap marker missing');
  return "'use strict';\n/* XMS embedded AI dependencies */\n" +
    ['xms-game132.js', 'xms-bot135.js'].map(file =>
      fs.readFileSync(path.join(root, file), 'utf8'))
      .concat(workerSource.replace(imports, ''))
      .join('\n;\n');
}

function startWorker(source, allowImports = true) {
  const output = [];
  const imported = [];
  const context = vm.createContext({
    console,
    performance,
    postMessage: message => output.push(JSON.parse(JSON.stringify(message))),
  });
  context.self = context;
  context.importScripts = (...files) => {
    if (!allowImports) throw Error('Embedded Worker unexpectedly called importScripts');
    for (const file of files) {
      imported.push(file);
      vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
    }
  };
  vm.runInContext(source, context, { filename: 'xms-extreme155.js', timeout: 5000 });
  assert.equal(typeof context.onmessage, 'function');
  return {
    imported,
    send(data) {
      output.length = 0;
      context.onmessage({ data });
      return output.slice();
    },
  };
}

function userMove(state) {
  const move = engine.chLegal(state.chess)[0];
  assert(move, 'Expected a legal player move');
  return engine.move('catur', state, 0, 2, { type: 'chess', ...move });
}

function exerciseWorker(source, allowImports) {
  const worker = startWorker(source, allowImports);
  const sessionId = 'test-session';
  const beforeInit = worker.send({ type: 'move', sessionId, requestId: 1, g: 'catur' });
  assert.equal(beforeInit[0]?.type, 'error');

  const ready = worker.send({ type: 'init', sessionId });
  assert.deepEqual(ready, [{ type: 'ready', sessionId }]);
  assert.deepEqual(worker.send({ type: 'init', sessionId }), [{ type: 'ready', sessionId }]);

  const wrongSession = worker.send({ type: 'move', sessionId: 'stale-session', requestId: 1, g: 'catur' });
  assert.equal(wrongSession[0]?.type, 'error');
  assert.equal(wrongSession[0]?.requestId, 1);

  let state = engine.init('catur', ['Kamu', 'Bot']);
  const responses = [];
  for (let requestId = 1; requestId <= 8; requestId++) {
    state = userMove(state);
    const response = worker.send({ type: 'move', sessionId, requestId, g: 'catur', state,
      budget: 200, difficulty: 'extreme' })[0];
    assert.equal(response?.type, 'result', response?.error?.message);
    assert.equal(response.sessionId, sessionId);
    assert.equal(response.requestId, requestId);
    const legal = engine.chLegal(state.chess).some(move => move.f === response.result.action.f &&
      move.t === response.result.action.t && (move.p || '') === (response.result.action.p || ''));
    assert(legal, 'Worker returned an illegal Catur move');
    responses.push(response);
    state = engine.move('catur', state, 1, 2, response.result.action);
    if (state.winner !== undefined) state = engine.init('catur', ['Kamu', 'Bot']);
  }

  const duplicate = worker.send({ type: 'move', sessionId, requestId: 8, g: 'catur', state,
    budget: 200, difficulty: 'extreme' });
  assert.equal(duplicate[0]?.type, 'error');
  assert.match(duplicate[0]?.error?.message || '', /Duplicate|stale/);

  const invalid = worker.send({ type: 'move', sessionId, requestId: 9, g: 'unsupported', state,
    budget: 200, difficulty: 'extreme' });
  assert.equal(invalid[0]?.type, 'error');
  assert.equal(invalid[0]?.requestId, 9);
  assert.match(invalid[0]?.error?.message || '', /Unsupported/);
  return { imported: worker.imported, replies: responses.length };
}

const sourceRun = exerciseWorker(workerSource, true);
assert.deepEqual(sourceRun.imported, ['xms-game132.js', 'xms-bot135.js']);
const embeddedSource = makeEmbeddedSource();
assert(!embeddedSource.includes(imports), 'Embedded Worker still contains dependency import');
assert(embeddedSource.includes('/* XMS embedded AI dependencies */'));
const embeddedRun = exerciseWorker(embeddedSource, false);
assert.deepEqual(embeddedRun.imported, []);
console.log(JSON.stringify({ sourceReplies: sourceRun.replies, embeddedReplies: embeddedRun.replies,
  sourceImports: sourceRun.imported, embeddedImports: embeddedRun.imported }));
console.log('PASS Worker handshake, request correlation, sequential Catur turns, errors and embedded bundle');
