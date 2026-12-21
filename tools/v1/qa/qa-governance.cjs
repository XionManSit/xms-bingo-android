'use strict';

const { createHash } = require('node:crypto');
const { BASELINE, FOUNDATION } = require('./foundation-matrix.cjs');

const SHA = /^[0-9a-f]{40}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const KEY = /^[a-z][a-z0-9-]*$/;
const ID = /^(?:M\d{2}-[A-Z]|P0-LOCAL-(?:PREP|QA)-\d{2})$/;
const SUITE = /^tools\/v1\/(?:domain\/[a-z-]+|local-prep)\/[a-z0-9-]+\.test\.cjs$/;
const COUNTS = ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo'];
const EXTERNAL_GATES = Object.freeze({
  providerValidation: 'NOT RUN',
  runtimeCacheAndGateway: 'NOT RUN',
  runtimeCost: 'BLOCKED',
  dataMigrationAndRecovery: 'NOT RUN',
  apkSigningAndUpgrade: 'NOT RUN',
  deviceAndApplicationRegression: 'NOT RUN',
  releaseApproval: 'BLOCKED',
});

function record(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length) return false;
  return keys.every(key => Object.hasOwn(value, key));
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function validSha(value) {
  return typeof value === 'string' && SHA.test(value) && value !== '0'.repeat(40);
}

function validateMatrix(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return ['INVALID_MATRIX'];
  const issues = new Set();
  const modules = new Map();
  const owners = new Set();
  const suites = new Set();
  for (const row of rows) {
    if (!record(row, ['id', 'integratedSha', 'dependsOn', 'owns', 'suite', 'expected']) ||
        typeof row.id !== 'string' || !ID.test(row.id) || !validSha(row.integratedSha) ||
        typeof row.suite !== 'string' || !SUITE.test(row.suite) ||
        !Number.isSafeInteger(row.expected) || row.expected <= 0 ||
        !Array.isArray(row.dependsOn) || !Array.isArray(row.owns) || row.owns.length === 0 ||
        [...row.dependsOn].some(id => typeof id !== 'string' || !ID.test(id)) ||
        [...row.owns].some(key => typeof key !== 'string' || !KEY.test(key))) {
      issues.add('INVALID_MODULE');
      continue;
    }
    if (modules.has(row.id)) issues.add('DUPLICATE_MODULE');
    else modules.set(row.id, row);
    if (suites.has(row.suite)) issues.add('DUPLICATE_SUITE');
    suites.add(row.suite);
    for (const capability of row.owns) {
      if (owners.has(capability)) issues.add('DUPLICATE_CAPABILITY');
      owners.add(capability);
    }
    if (new Set(row.dependsOn).size !== row.dependsOn.length) issues.add('DUPLICATE_DEPENDENCY');
  }
  const active = new Set();
  const visited = new Set();
  function visit(id) {
    if (active.has(id)) return issues.add('DEPENDENCY_CYCLE');
    if (visited.has(id)) return;
    const row = modules.get(id);
    if (!row) return issues.add('MISSING_DEPENDENCY');
    active.add(id);
    for (const dependency of row.dependsOn) visit(dependency);
    active.delete(id);
    visited.add(id);
  }
  for (const id of modules.keys()) visit(id);
  return [...issues];
}

// Node's TAP footer contains one plan plus these seven counters. Match
// exactly one occurrence of each top-level counter and require the footer.
function summarizeTap(tap) {
  const lines = tap.trimEnd().split(/\r?\n/);
  if (lines[0] !== 'TAP version 13' || !/^# duration_ms \d+(?:\.\d+)?$/.test(lines.at(-1))) return null;
  const matches = lines.slice(-9, -1);
  if (!/^1\.\.\d+$/.test(matches[0])) return null;
  const plan = Number(matches[0].slice(3));
  const counts = {};
  for (const [i, key] of COUNTS.entries()) {
    const found = new RegExp(`^# ${key} (\\d+)$`).exec(matches[i + 1]);
    if (!found || lines.filter(line => line.startsWith(`# ${key} `)).length !== 1) return null;
    counts[key] = Number(found[1]);
  }
  const total = counts.pass + counts.fail + counts.cancelled + counts.skipped + counts.todo;
  if (Object.values(counts).some(number => !Number.isSafeInteger(number)) ||
      plan !== counts.tests || total !== counts.tests) return null;
  return counts;
}

function passingCounts(counts, expected) {
  return record(counts, COUNTS) && counts.tests === expected && counts.pass === expected &&
    Number.isSafeInteger(counts.suites) && counts.suites >= 0 &&
    ['fail', 'cancelled', 'skipped', 'todo'].every(key => counts[key] === 0);
}

const MATRIX_DIGEST = sha256(JSON.stringify(FOUNDATION));

function evaluateGate(evidence, expectedSha) {
  const gate = (local, reason) => ({ local, reason, external: EXTERNAL_GATES, release: 'BLOCKED' });
  if (!validSha(expectedSha)) return gate('BLOCKED', 'INVALID_TARGET_SHA');
  if (evidence === null || evidence === undefined) return gate('NOT RUN', 'NO_LOCAL_EVIDENCE');
  if (!record(evidence, ['scope', 'baseline', 'sha', 'matrixDigest', 'node', 'suites']) ||
      evidence.scope !== 'LOCAL_SYNTHETIC' || evidence.baseline !== BASELINE ||
      evidence.sha !== expectedSha || evidence.matrixDigest !== MATRIX_DIGEST ||
      typeof evidence.node !== 'string' || !/^v\d+\.\d+\.\d+$/.test(evidence.node) ||
      !Array.isArray(evidence.suites) || evidence.suites.length !== FOUNDATION.length) {
    return gate('BLOCKED', 'INVALID_OR_STALE_EVIDENCE');
  }
  // Every row is matched by its declared index, module, suite and integration SHA.
  const complete = FOUNDATION.every((row, index) => {
    const result = evidence.suites[index];
    return record(result, ['id', 'suite', 'integratedSha', 'exitCode', 'tapSha256', 'counts']) &&
      result.id === row.id && result.suite === row.suite && result.integratedSha === row.integratedSha &&
      result.exitCode === 0 && typeof result.tapSha256 === 'string' && DIGEST.test(result.tapSha256) &&
      passingCounts(result.counts, row.expected);
  });
  return complete ? gate('PASS LOCAL', 'FOUNDATION_REGRESSION_COMPLETE') : gate('BLOCKED', 'SUITE_NOT_PROVEN');
}

function verifyEvidenceLogs(evidence, expectedSha, readTap) {
  const gate = evaluateGate(evidence, expectedSha);
  if (gate.local !== 'PASS LOCAL') return gate;
  for (const result of evidence.suites) {
    try {
      const tap = readTap(result.id);
      const parsed = typeof tap === 'string' && summarizeTap(tap);
      if (!parsed || sha256(tap) !== result.tapSha256 ||
          COUNTS.some(key => parsed[key] !== result.counts[key])) throw new Error('Invalid TAP');
    } catch {
      return { ...gate, local: 'BLOCKED', reason: 'MISSING_OR_MISMATCHED_TAP' };
    }
  }
  return gate;
}

// Compare a journal with observations supplied by the coordinator after
// inspecting actual Git refs and status. The planner never writes or resets.
function planRecovery(checkpoint, observed, evidence, readTap) {
  const fields = ['task', 'branch', 'baseline', 'head', 'specBlob'];
  if (!record(checkpoint, [...fields, 'phase']) ||
      !record(observed, [...fields, 'remoteHead', 'clean', 'runActive']) ||
      checkpoint.task !== 'M13-A' || checkpoint.baseline !== BASELINE ||
      typeof checkpoint.branch !== 'string' || !/^v1-m13a-[a-z0-9-]+$/.test(checkpoint.branch) ||
      !validSha(checkpoint.head) || !validSha(checkpoint.specBlob) ||
      !['PENDING', 'RUNNING', 'TESTING', 'PASS LOCAL', 'BLOCKED', 'FAILED'].includes(checkpoint.phase) ||
      typeof observed.clean !== 'boolean' || typeof observed.runActive !== 'boolean' ||
      fields.some(key => checkpoint[key] !== observed[key]) || observed.remoteHead !== BASELINE) {
    return 'STOP_CONFLICT';
  }
  if (!observed.clean) return 'PRESERVE_WIP';
  if (observed.runActive) return 'WAIT_ACTIVE_RUN';
  if (checkpoint.phase === 'FAILED' || checkpoint.phase === 'BLOCKED') return 'STOP_UNRESOLVED';
  if (checkpoint.phase === 'PASS LOCAL' || checkpoint.phase === 'TESTING') {
    return verifyEvidenceLogs(evidence, checkpoint.head, readTap).local === 'PASS LOCAL' ?
      'WAIT_REVIEW' : 'RERUN_LOCAL_QA';
  }
  return 'RESUME_UNIT';
}

module.exports = {
  MATRIX_DIGEST, evaluateGate, planRecovery, sha256, summarizeTap, validateMatrix, verifyEvidenceLogs,
};
