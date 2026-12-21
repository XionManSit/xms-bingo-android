'use strict';

const { types: { isProxy } } = require('node:util');
const { dataRecord, identifier, natural, positive } = require('./validation.cjs');

const METERS = new WeakMap();
const GENERAL_THRESHOLDS = Object.freeze([50, 70, 80, 90, 100]);
const CONNECTION_THRESHOLDS = Object.freeze([50, 70, 80, 95]);

function deny(code) {
  return Object.freeze({ allowed: false, code });
}

// A synthetic meter models one resource window. It cannot fetch quota or bill.
// Keep its state private and bind it to only one admission guard.
function createSyntheticMeter(snapshot) {
  const initial = dataRecord(snapshot, [
    'project', 'resource', 'startsAt', 'endsAt', 'observedAt', 'usedUnits', 'spentRp',
    'freePlan', 'billingEnabled', 'overageEnabled',
  ]);
  const valid = initial && identifier(initial.project) && identifier(initial.resource) &&
    ['startsAt', 'endsAt', 'observedAt', 'usedUnits', 'spentRp'].every(key => natural(initial[key])) &&
    initial.startsAt <= initial.observedAt && initial.observedAt < initial.endsAt &&
    ['freePlan', 'billingEnabled', 'overageEnabled'].every(key => typeof initial[key] === 'boolean');
  const handle = Object.freeze(Object.create(null));
  METERS.set(handle, valid ? initial : null);
  return handle;
}

function parseOperations(raw) {
  if (!raw || isProxy(raw) || !Array.isArray(raw) || raw.length === 0) {
    throw new TypeError('INVALID_OPERATIONS');
  }
  const operations = new Map();
  for (let i = 0; i < raw.length; i += 1) {
    const item = Object.getOwnPropertyDescriptor(raw, i);
    const entry = item && Object.hasOwn(item, 'value') &&
      dataRecord(item.value, ['action', 'units', 'estimatedCostRp']);
    if (!entry || !identifier(entry.action) || !positive(entry.units) || !natural(entry.estimatedCostRp) ||
        operations.has(entry.action)) throw new TypeError('INVALID_OPERATIONS');
    operations.set(entry.action, entry);
  }
  return operations;
}

function usageStage(used, limit, thresholds) {
  for (let i = thresholds.length - 1; i >= 0; i -= 1) {
    const threshold = thresholds[i];
    if (BigInt(used) * 100n >= BigInt(limit) * BigInt(threshold)) return threshold;
  }
  return 0;
}

function createBudgetGuard(raw) {
  const policy = dataRecord(raw, [
    'project', 'resource', 'thresholdProfile', 'quotaLimit', 'reservedUnits', 'meterMaxAgeSeconds',
    'requestsPerPlayer', 'rateWindowSeconds', 'maxPlayersPerWindow', 'operations', 'meter',
  ]);
  if (!policy || !identifier(policy.project) || !identifier(policy.resource) ||
      !['general', 'rtdb-connections'].includes(policy.thresholdProfile) ||
      !['quotaLimit', 'rateWindowSeconds', 'requestsPerPlayer', 'maxPlayersPerWindow'].every(key => positive(policy[key])) ||
      !natural(policy.reservedUnits) || policy.reservedUnits > policy.quotaLimit ||
      !natural(policy.meterMaxAgeSeconds)) throw new TypeError('INVALID_POLICY');
  const operations = parseOperations(policy.operations);
  const thresholds = policy.thresholdProfile === 'general' ? GENERAL_THRESHOLDS : CONNECTION_THRESHOLDS;
  const meter = METERS.get(policy.meter);
  if (meter && meter.project === policy.project && meter.resource === policy.resource) {
    if (meter.bound) throw new TypeError('METER_ALREADY_BOUND');
    meter.bound = true;
  }
  const rateCounts = new Map();
  let rateWindow = -1;
  let lastNow = -1;

  function admit(rawRequest, now) {
    // The caller must already have authenticated this player/project.
    const request = dataRecord(rawRequest, ['project', 'playerId', 'action']);
    if (!request || request.project !== policy.project || !identifier(request.playerId) ||
        !identifier(request.action) || !operations.has(request.action)) return deny('REQUEST_DENIED');

    if (!natural(now) || now < lastNow) return deny('METER_INVALID');
    lastNow = now;
    if (!meter || meter.project !== policy.project || meter.resource !== policy.resource ||
        now < meter.observedAt || now >= meter.endsAt ||
        now - meter.observedAt > policy.meterMaxAgeSeconds) return deny('METER_INVALID');

    const operation = operations.get(request.action);
    if (meter.freePlan !== true || meter.billingEnabled !== false || meter.overageEnabled !== false ||
        meter.spentRp !== 0 || operation.estimatedCostRp !== 0) return deny('COST_DENIED');

    const spendable = policy.quotaLimit - policy.reservedUnits;
    if (operation.units > spendable - meter.usedUnits) return deny('QUOTA_EXHAUSTED');

    const window = Math.floor((now - meter.startsAt) / policy.rateWindowSeconds);
    if (window !== rateWindow) {
      rateCounts.clear();
      rateWindow = window;
    }
    const count = rateCounts.get(request.playerId);
    if (count === undefined && rateCounts.size >= policy.maxPlayersPerWindow) return deny('RATE_CAPACITY');
    if (count !== undefined && count >= policy.requestsPerPlayer) return deny('RATE_LIMITED');

    // All checks precede the only debit. Quota is shared by all players and
    // rate usage is shared across this player's allowed actions.
    meter.usedUnits += operation.units;
    rateCounts.set(request.playerId, (count ?? 0) + 1);
    return Object.freeze({
      allowed: true,
      remainingUnits: spendable - meter.usedUnits,
      quotaStage: usageStage(meter.usedUnits, policy.quotaLimit, thresholds),
    });
  }

  return Object.freeze({ admit });
}

module.exports = { createBudgetGuard, createSyntheticMeter };
