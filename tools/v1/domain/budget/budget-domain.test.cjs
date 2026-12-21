'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createBudgetGuard, createSyntheticMeter } = require('./budget-domain.cjs');
const { createProfileCache } = require('./profile-cache.cjs');

const project = 'demo-project';
const resource = 'demo-requests';
const initial = {
  project, resource, startsAt: 1000, endsAt: 1100, observedAt: 1000,
  usedUnits: 0, spentRp: 0, freePlan: true, billingEnabled: false, overageEnabled: false,
};
const policy = {
  project, resource, thresholdProfile: 'general', quotaLimit: 10, reservedUnits: 0,
  meterMaxAgeSeconds: 50, requestsPerPlayer: 2, rateWindowSeconds: 10, maxPlayersPerWindow: 3,
  operations: [
    { action: 'profile-read', units: 1, estimatedCostRp: 0 },
    { action: 'batch-read', units: 3, estimatedCostRp: 0 },
    { action: 'paid-estimate', units: 1, estimatedCostRp: 1 },
  ],
};
const request = { project, playerId: 'demo-a', action: 'profile-read' };

function guard(config = {}, snapshot = initial) {
  return createBudgetGuard({ ...policy, meter: createSyntheticMeter(snapshot), ...config });
}

function denied(result, code) {
  assert.deepEqual(result, { allowed: false, code });
}

test('M08-A requires explicit limits, billing estimates and well-formed action catalog', () => {
  for (const change of [
    { quotaLimit: undefined }, { quotaLimit: 0 }, { quotaLimit: 0.2 }, { reservedUnits: 11 },
    { meterMaxAgeSeconds: undefined }, { requestsPerPlayer: 0 }, { rateWindowSeconds: 0 },
    { maxPlayersPerWindow: -1 }, { thresholdProfile: 'unconfigured' }, { operations: [] },
    { operations: [{ action: 'bad', units: 0, estimatedCostRp: 0 }] },
    { operations: [{ action: 'bad', units: 1 }] }, { operations: [policy.operations[0], policy.operations[0]] },
  ]) assert.throws(() => guard(change), TypeError);
});

test('M08-A cost guard admits only an explicit zero-cost estimate with a Free meter and billing off', () => {
  for (const change of [
    { freePlan: false }, { billingEnabled: true }, { overageEnabled: true }, { spentRp: 1 },
  ]) denied(guard({}, { ...initial, ...change }).admit(request, 1000), 'COST_DENIED');
  denied(guard({}, { ...initial, billingEnabled: undefined }).admit(request, 1000), 'METER_INVALID');
  const local = guard({ requestsPerPlayer: 1 });
  denied(local.admit({ ...request, action: 'paid-estimate' }, 1000), 'COST_DENIED');
  assert.deepEqual(local.admit(request, 1000), { allowed: true, remainingUnits: 9, quotaStage: 0 });
});

test('M08-A protects configured reserve and denies admission after shared quota exhaustion', () => {
  const local = guard({ reservedUnits: 2 }, { ...initial, usedUnits: 6 });
  denied(local.admit({ ...request, action: 'batch-read' }, 1000), 'QUOTA_EXHAUSTED');
  assert.equal(local.admit(request, 1000).remainingUnits, 1);
  assert.equal(local.admit({ ...request, playerId: 'demo-b' }, 1000).remainingUnits, 0);
  denied(local.admit({ ...request, playerId: 'demo-b' }, 1000), 'QUOTA_EXHAUSTED');
});

test('M08-A reports contract thresholds at exact integer boundaries without auto-activating policy', () => {
  for (const [thresholdProfile, usedUnits, stage] of [
    ['general', 48, 0], ['general', 49, 50], ['general', 69, 70], ['general', 79, 80],
    ['general', 89, 90], ['general', 99, 100], ['rtdb-connections', 89, 80], ['rtdb-connections', 94, 95],
  ]) {
    const local = guard({ thresholdProfile, quotaLimit: 100 }, { ...initial, usedUnits });
    assert.equal(local.admit(request, 1000).quotaStage, stage);
  }
  const max = Number.MAX_SAFE_INTEGER;
  const large = guard({ quotaLimit: max }, { ...initial, usedUnits: max - 2 });
  denied(large.admit({ ...request, action: 'batch-read' }, 1000), 'QUOTA_EXHAUSTED');
  assert.equal(large.admit(request, 1000).remainingUnits, 1);
});

test('M08-A rejects absent, forged, cross-project, cross-resource and invalid meters', () => {
  const forged = Object.freeze({ ...initial });
  denied(guard({ meter: forged }).admit(request, 1000), 'METER_INVALID');
  denied(guard({ meter: undefined }).admit(request, 1000), 'METER_INVALID');
  for (const changes of [
    { project: 'other' }, { resource: 'other' }, { usedUnits: -1 }, { usedUnits: Infinity },
    { usedUnits: Number.MAX_SAFE_INTEGER + 1 }, { spentRp: NaN }, { startsAt: 1001 },
    { endsAt: 1000 }, { observedAt: 1100 },
  ]) denied(guard({}, { ...initial, ...changes }).admit(request, 1000), 'METER_INVALID');
});

test('M08-A denies future, stale and expired snapshots and clock rollback', () => {
  const id = request;
  denied(guard({}, { ...initial, observedAt: 1001 }).admit(id, 1000), 'METER_INVALID');
  const near = guard({ meterMaxAgeSeconds: 5 });
  assert.equal(near.admit(id, 1005).allowed, true);
  denied(near.admit(id, 1006), 'METER_INVALID');
  denied(near.admit(id, 1005), 'METER_INVALID');
  const expired = guard({ meterMaxAgeSeconds: 200 });
  assert.equal(expired.admit(id, 1099).allowed, true);
  denied(expired.admit(id, 1100), 'METER_INVALID');
  denied(expired.admit(id, 1099), 'METER_INVALID');
  denied(expired.admit(id, '1101'), 'METER_INVALID');
});

test('M08-A limits each player across all actions and resets at the explicit window boundary', () => {
  const local = guard();
  assert.equal(local.admit({ ...request, action: 'batch-read' }, 1000).remainingUnits, 7);
  assert.equal(local.admit(request, 1009).remainingUnits, 6);
  denied(local.admit(request, 1009), 'RATE_LIMITED');
  assert.equal(local.admit({ ...request, playerId: 'demo-b' }, 1009).remainingUnits, 5);
  assert.equal(local.admit(request, 1010).remainingUnits, 4);
  denied(local.admit(request, 1009), 'METER_INVALID');
});

test('M08-A player accounting capacity denies new entries without evicting active counters', () => {
  const local = guard({ maxPlayersPerWindow: 1, requestsPerPlayer: 1 });
  assert.equal(local.admit(request, 1000).allowed, true);
  denied(local.admit({ ...request, playerId: 'demo-b' }, 1001), 'RATE_CAPACITY');
  denied(local.admit(request, 1001), 'RATE_LIMITED');
  assert.equal(local.admit({ ...request, playerId: 'demo-b' }, 1010).remainingUnits, 8);
});

test('M08-A does not accept caller-provided costs or invoke accessors, symbols or proxies', () => {
  let accessed = false;
  const accessor = Object.defineProperty({ ...request }, 'action', { get() { accessed = true; } });
  const proxy = new Proxy(request, { ownKeys() { accessed = true; return []; } });
  const meterAccessor = Object.defineProperty({ ...initial }, 'usedUnits', { get() { accessed = true; } });
  const local = guard();
  for (const invalid of [
    { ...request, units: 0 }, { ...request, costRp: 0 }, { ...request, project: 'other' },
    { ...request, action: 'unknown' }, { ...request, [Symbol('extra')]: true }, accessor, proxy,
  ]) denied(local.admit(invalid, 1000), 'REQUEST_DENIED');
  denied(guard({}, meterAccessor).admit(request, 1000), 'METER_INVALID');
  assert.equal(local.admit(request, 1000).remainingUnits, 9);
  assert.equal(accessed, false);
});

test('M08-A uses a private meter snapshot and prevents re-binding to discard rate counters', () => {
  const sample = { ...initial, usedUnits: 9 };
  const meter = createSyntheticMeter(sample);
  sample.usedUnits = 0;
  const local = createBudgetGuard({ ...policy, meter });
  assert.equal(local.admit(request, 1000).remainingUnits, 0);
  assert.throws(() => createBudgetGuard({ ...policy, meter }), /METER_ALREADY_BOUND/);
});

const cachePolicy = { project, ttlSeconds: 5, maxEntries: 2 };
const viewer = { project, playerId: 'demo-a', accessVersion: 1 };
const profile = {
  publicId: 'demo-public', username: 'example', avatar: 'avatar', frame: 'frame',
  title: 'title', level: 1, rank: 2, stats: { wins: 7 }, records: { bestScore: 12 },
};
const miss = { hit: false };

test('M08-A cache isolates project, player, permission version, profile and data version', () => {
  const cache = createProfileCache(cachePolicy);
  assert.ok(cache.put(viewer, 1, profile, 1000));
  assert.deepEqual(cache.get(viewer, profile.publicId, 1, 1001), { hit: true, data: profile });
  for (const other of [
    { ...viewer, project: 'demo-other-project' }, { ...viewer, playerId: 'demo-b' },
    { ...viewer, accessVersion: 2 },
  ]) assert.deepEqual(cache.get(other, profile.publicId, 1, 1001), miss);
  assert.deepEqual(cache.get(viewer, 'other-profile', 1, 1001), miss);
  assert.deepEqual(cache.get(viewer, profile.publicId, 2, 1001), miss);
});

test('M08-A cache expiry is exclusive and an equal/stale version cannot extend TTL or resurrect an entry', () => {
  const cache = createProfileCache(cachePolicy);
  assert.ok(cache.put(viewer, 5, profile, 1000));
  assert.equal(cache.put(viewer, 5, profile, 1003), false);
  assert.equal(cache.put(viewer, 4, profile, 1004), false);
  assert.equal(cache.get(viewer, profile.publicId, 5, 1004).hit, true);
  assert.deepEqual(cache.get(viewer, profile.publicId, 5, 1005), miss);
  assert.deepEqual(cache.get(viewer, profile.publicId, 5, 1004), miss);
  assert.ok(cache.put(viewer, 6, profile, 1005));
  assert.equal(cache.get(viewer, profile.publicId, 6, 1005).hit, true);
});

test('M08-A cache refuses sensitive and malformed fields and never executes getters', () => {
  const cache = createProfileCache(cachePolicy);
  let called = false;
  const getter = Object.defineProperty({ ...profile }, 'username', { get() { called = true; } });
  for (const payload of [
    { ...profile, email: 'player@example.invalid' }, { ...profile, balance: 10 }, { ...profile, token: 'dummy' },
    { ...profile, stats: { wins: 7, email: 'nested@example.invalid' } },
    { ...profile, records: { bestScore: -1 } }, { ...profile, level: 101 }, getter,
  ]) assert.equal(cache.put(viewer, 1, payload, 1000), false);
  assert.equal(called, false);
  assert.deepEqual(cache.get(viewer, profile.publicId, 1, 1000), miss);
});

test('M08-A cache owns an immutable projection and releases expired capacity without evicting fresh data', () => {
  const cache = createProfileCache({ ...cachePolicy, maxEntries: 1 });
  const original = structuredClone(profile);
  const second = { ...profile, publicId: 'demo-other' };
  assert.ok(cache.put(viewer, 1, original, 1000));
  original.stats.wins = 99;
  assert.equal(cache.put(viewer, 1, second, 1004), false);
  const hit = cache.get(viewer, profile.publicId, 1, 1004);
  assert.equal(hit.data.stats.wins, 7);
  assert.throws(() => { hit.data.stats.wins = 99; }, TypeError);
  assert.ok(cache.put(viewer, 1, second, 1005));
  assert.deepEqual(cache.get(viewer, profile.publicId, 1, 1005), miss);
  assert.equal(cache.get(viewer, second.publicId, 1, 1005).hit, true);
});

test('M08-A cache requires configured bounds and rejects unsafe time or expiry overflow', () => {
  for (const invalid of [{ ttlSeconds: 0 }, { ttlSeconds: undefined }, { maxEntries: 0 }]) {
    assert.throws(() => createProfileCache({ ...cachePolicy, ...invalid }), /INVALID_CACHE_POLICY/);
  }
  const cache = createProfileCache(cachePolicy);
  assert.equal(cache.put(viewer, 1, profile, Number.MAX_SAFE_INTEGER), false);
  assert.deepEqual(cache.get(viewer, profile.publicId, 1, Infinity), miss);
});
