'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { BASELINE, FOUNDATION } = require('./foundation-matrix.cjs');
const { MATRIX_DIGEST, evaluateGate, planRecovery, sha256, summarizeTap, validateMatrix, verifyEvidenceLogs } =
  require('./qa-governance.cjs');

const head = 'a'.repeat(40);

function tap(count) {
  return `TAP version 13\n1..${count}\n# tests ${count}\n# suites 0\n# pass ${count}\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n# duration_ms 1.5\n`;
}

function evidence() {
  const raw = new Map(FOUNDATION.map(row => [row.id, tap(row.expected)]));
  return {
    read: id => raw.get(id),
    receipt: {
      scope: 'LOCAL_SYNTHETIC', baseline: BASELINE, sha: head, matrixDigest: MATRIX_DIGEST, node: 'v24.22.3',
      suites: FOUNDATION.map(row => ({
        id: row.id, suite: row.suite, integratedSha: row.integratedSha, exitCode: 0,
        tapSha256: sha256(raw.get(row.id)), counts: summarizeTap(raw.get(row.id)),
      })),
    },
  };
}

test('M13-A matrix accounts for all 98 foundation cases without duplicate entries', () => {
  assert.deepEqual(validateMatrix(FOUNDATION), []);
  assert.equal(FOUNDATION.reduce((sum, row) => sum + row.expected, 0), 98);
  assert.equal(FOUNDATION.filter(row => row.id.startsWith('M')).length, 5);
});

test('M13-A rejects malformed module IDs, provenance SHA, empty suites and path traversal', () => {
  for (const replacement of [
    { id: 'M00' }, { integratedSha: 'abc' }, { integratedSha: '0'.repeat(40) },
    { dependsOn: Array(1) }, { owns: [] }, { expected: 0 },
    { suite: 'tools/v1/domain/../../../outside.test.cjs' },
  ]) {
    const rows = structuredClone(FOUNDATION);
    Object.assign(rows.at(-1), replacement);
    assert.ok(validateMatrix(rows).includes('INVALID_MODULE'));
  }
});

test('M13-A reports duplicate module identifiers, suite ownership and feature capabilities', () => {
  const rows = structuredClone(FOUNDATION);
  rows.push({ ...rows[0] });
  const issues = validateMatrix(rows);
  for (const issue of ['DUPLICATE_MODULE', 'DUPLICATE_SUITE', 'DUPLICATE_CAPABILITY']) {
    assert.ok(issues.includes(issue));
  }
});

test('M13-A rejects unknown, duplicate and cyclic dependencies', () => {
  const rows = structuredClone(FOUNDATION);
  rows[0].dependsOn = [rows[1].id, rows[1].id, 'M99-A'];
  const issues = validateMatrix(rows);
  for (const issue of ['MISSING_DEPENDENCY', 'DUPLICATE_DEPENDENCY', 'DEPENDENCY_CYCLE']) {
    assert.ok(issues.includes(issue));
  }
});

test('M13-A distinguishes no test evidence from invalid or stale evidence', () => {
  const { receipt } = evidence();
  assert.equal(evaluateGate(null, head).local, 'NOT RUN');
  assert.equal(evaluateGate(receipt, 'b'.repeat(40)).local, 'BLOCKED');
  assert.equal(evaluateGate(receipt, '0'.repeat(40)).local, 'BLOCKED');
  assert.equal(evaluateGate({ ...receipt, baseline: head }, head).local, 'BLOCKED');
  assert.equal(evaluateGate({ ...receipt, matrixDigest: sha256('other') }, head).local, 'BLOCKED');
});

test('M13-A rejects missing, repeated, relabeled or wrongly attributed suites', () => {
  for (const mutate of [
    result => { result.suites.pop(); },
    result => { result.suites[0] = result.suites[1]; },
    result => { result.suites[0].suite = result.suites[1].suite; },
    result => { result.suites[0].integratedSha = BASELINE; },
    result => { result.suites.at(-1).counts.tests = 98; },
    result => { result.suites[0].tapSha256 = 'unverified'; },
  ]) {
    const { receipt } = evidence();
    mutate(receipt);
    assert.equal(evaluateGate(receipt, head).local, 'BLOCKED');
  }
});

test('M13-A blocks zero tests, failures, skips, cancellations, TODO and nonzero or missing exit status', () => {
  for (const change of [
    { exitCode: 1 }, { exitCode: null }, { counts: { fail: 1 } }, { counts: { skipped: 1 } },
    { counts: { cancelled: 1 } }, { counts: { todo: 1 } }, { counts: { tests: 0, pass: 0 } },
  ]) {
    const { receipt } = evidence();
    if (change.counts) Object.assign(receipt.suites[0].counts, change.counts);
    else Object.assign(receipt.suites[0], change);
    assert.equal(evaluateGate(receipt, head).local, 'BLOCKED');
  }
});

test('M13-A TAP validation rejects truncation, duplicate counters and inconsistent totals', () => {
  for (const raw of [
    '', tap(2).split('# cancelled')[0], tap(2).replace('# pass 2', '# pass 1'),
    tap(2).replace('1..2', '1..3'), tap(2).replace('# fail 0', '# pass 2\n# fail 0'),
  ]) assert.equal(summarizeTap(raw), null);
});

test('M13-A evidence verification binds suite logs to digest and counters', () => {
  const { receipt, read } = evidence();
  assert.equal(verifyEvidenceLogs(receipt, head, read).local, 'PASS LOCAL');
  assert.equal(verifyEvidenceLogs(receipt, head, () => { throw new Error('missing'); }).local, 'BLOCKED');
  assert.equal(verifyEvidenceLogs(receipt, head, id => read(id) + '# changed\n').local, 'BLOCKED');
  receipt.suites[0].tapSha256 = sha256(tap(1));
  assert.equal(verifyEvidenceLogs(receipt, head, id => id === FOUNDATION[0].id ? tap(1) : read(id)).local, 'BLOCKED');
});

test('M13-A local PASS cannot authorize release or assert provider and cost validation', () => {
  const { receipt, read } = evidence();
  const gate = verifyEvidenceLogs(receipt, head, read);
  assert.equal(gate.local, 'PASS LOCAL');
  assert.equal(gate.release, 'BLOCKED');
  assert.equal(gate.external.providerValidation, 'NOT RUN');
  assert.equal(gate.external.runtimeCost, 'BLOCKED');
  assert.equal(gate.external.apkSigningAndUpgrade, 'NOT RUN');
  assert.equal(evaluateGate({ ...receipt, release: 'PASS' }, head).local, 'BLOCKED');
});

const checkpoint = {
  task: 'M13-A', branch: 'v1-m13a-codex-1', baseline: BASELINE,
  head, specBlob: 'c'.repeat(40), phase: 'TESTING',
};
const { phase: unusedPhase, ...identity } = checkpoint;
const observed = { ...identity, remoteHead: BASELINE, clean: true, runActive: false };

test('M13-A recovery stops on changed local, remote, branch, task or SPEC identity', () => {
  for (const drift of [
    { head: 'd'.repeat(40) }, { remoteHead: head }, { branch: 'main' },
    { task: 'M08-A' }, { baseline: head }, { specBlob: 'd'.repeat(40) },
  ]) assert.equal(planRecovery(checkpoint, { ...observed, ...drift }), 'STOP_CONFLICT');
});

test('M13-A recovery preserves dirty work and waits for an active run instead of duplicating it', () => {
  const { receipt, read } = evidence();
  assert.equal(planRecovery(checkpoint, { ...observed, clean: false }, receipt, read), 'PRESERVE_WIP');
  assert.equal(planRecovery(checkpoint, { ...observed, runActive: true }, receipt, read), 'WAIT_ACTIVE_RUN');
  assert.equal(planRecovery({ ...checkpoint, phase: 'BLOCKED' }, observed, receipt, read), 'STOP_UNRESOLVED');
  assert.equal(planRecovery({ ...checkpoint, phase: 'RUNNING' }, observed), 'RESUME_UNIT');
});

test('M13-A recovery cannot turn interrupted, missing or stale evidence into PASS', () => {
  const { receipt, read } = evidence();
  assert.equal(planRecovery(checkpoint, observed), 'RERUN_LOCAL_QA');
  assert.equal(planRecovery({ ...checkpoint, phase: 'PASS LOCAL' }, observed, receipt, () => null), 'RERUN_LOCAL_QA');
  assert.equal(planRecovery(checkpoint, observed, { ...receipt, sha: BASELINE }, read), 'RERUN_LOCAL_QA');
  assert.equal(planRecovery(checkpoint, observed, receipt, read), 'WAIT_REVIEW');
});
