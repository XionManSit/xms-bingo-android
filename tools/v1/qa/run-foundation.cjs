'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { BASELINE, FOUNDATION } = require('./foundation-matrix.cjs');
const { MATRIX_DIGEST, sha256, summarizeTap, validateMatrix, verifyEvidenceLogs } = require('./qa-governance.cjs');

const root = fs.realpathSync(path.resolve(__dirname, '../../..'));
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

function git(...args) {
  return execFileSync('git', args, { cwd: root, env: gitEnv, encoding: 'utf8' }).trim();
}

function checkout() {
  assert.equal(fs.realpathSync(git('rev-parse', '--show-toplevel')), root, 'Use the application Git checkout');
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all'), '', 'Worktree must be clean');
  const sha = git('rev-parse', 'HEAD');
  git('merge-base', '--is-ancestor', BASELINE, sha);
  const testRoots = ['tools/v1/domain/', 'tools/v1/local-prep/'];
  const trackedTests = git('ls-tree', '-r', '--name-only', sha, '--', ...testRoots)
    .split('\n').filter(file => file.endsWith('.test.cjs')).sort();
  assert.deepEqual(trackedTests, FOUNDATION.map(row => row.suite).sort(), 'Foundation test inventory changed');
  for (const row of FOUNDATION) {
    git('merge-base', '--is-ancestor', row.integratedSha, sha);
    assert.equal(fs.realpathSync(path.join(root, row.suite)), path.join(root, row.suite), 'Suite path must not be a symlink');
  }
  assert.equal(validateMatrix(FOUNDATION).length, 0, 'Invalid foundation matrix');
  return sha;
}

function run(output) {
  const sha = checkout();
  const directory = path.join(fs.realpathSync(path.dirname(output)), path.basename(output));
  assert.ok(directory !== root && !directory.startsWith(root + path.sep), 'Write evidence outside the checkout');
  fs.mkdirSync(directory, { mode: 0o700 }); // Existing artifacts are never overwritten.
  const suites = [];
  for (const row of FOUNDATION) {
    const result = spawnSync(process.execPath,
      ['--test', '--test-isolation=none', '--test-reporter=tap', row.suite],
      { cwd: root, env: { PATH: process.env.PATH }, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 30_000 });
    const tap = result.stdout ?? '';
    const log = path.join(directory, row.id + '.tap');
    fs.writeFileSync(log, tap, { flag: 'wx' });
    const counts = summarizeTap(tap);
    suites.push({
      id: row.id, suite: row.suite, integratedSha: row.integratedSha, exitCode: result.status,
      tapSha256: sha256(tap), counts,
    });
    // Preserve the partial TAP, but do not issue a reusable completion record.
    assert.ok(!result.error && result.status === 0 && counts?.tests === row.expected &&
      counts.pass === row.expected && counts.fail === 0 && counts.skipped === 0 &&
      counts.cancelled === 0 && counts.todo === 0, `Foundation suite incomplete: ${row.id}`);
  }
  assert.equal(checkout(), sha, 'Checkout changed during QA');
  const evidence = { scope: 'LOCAL_SYNTHETIC', baseline: BASELINE, sha, matrixDigest: MATRIX_DIGEST, node: process.version, suites };
  const gate = verifyEvidenceLogs(evidence, sha, id => fs.readFileSync(path.join(directory, id + '.tap'), 'utf8'));
  assert.equal(gate.local, 'PASS LOCAL', gate.reason);
  fs.writeFileSync(path.join(directory, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx' });
  return gate;
}

function verify(directory) {
  const sha = checkout();
  const file = fs.readFileSync(path.join(directory, 'evidence.json'), 'utf8');
  return verifyEvidenceLogs(JSON.parse(file), sha, id => fs.readFileSync(path.join(directory, id + '.tap'), 'utf8'));
}

try {
  const [mode, directory, extra] = process.argv.slice(2);
  assert.ok(directory && !extra && (mode === 'run' || mode === 'verify'),
    'Usage: node tools/v1/qa/run-foundation.cjs run|verify EVIDENCE_DIR');
  const result = mode === 'run' ? run(path.resolve(directory)) : verify(path.resolve(directory));
  console.log(JSON.stringify(result, null, 2));
  if (result.local !== 'PASS LOCAL') process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
