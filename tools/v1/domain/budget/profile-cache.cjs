'use strict';

const { dataRecord, identifier, natural, positive } = require('./validation.cjs');

const profileFields = ['publicId', 'username', 'avatar', 'frame', 'title', 'level'];

function snapshotProfile(raw) {
  const data = dataRecord(raw, profileFields, ['rank', 'stats', 'records']);
  if (!data || !profileFields.slice(0, -1).every(key => identifier(data[key])) ||
      !positive(data.level) || data.level > 100) return null;
  if (Object.hasOwn(data, 'rank') && !natural(data.rank)) return null;
  if (Object.hasOwn(data, 'stats')) {
    const stats = dataRecord(data.stats, ['wins']);
    if (!stats || !natural(stats.wins)) return null;
    data.stats = Object.freeze({ wins: stats.wins });
  }
  if (Object.hasOwn(data, 'records')) {
    const records = dataRecord(data.records, ['bestScore']);
    if (!records || !natural(records.bestScore)) return null;
    data.records = Object.freeze({ bestScore: records.bestScore });
  }
  return Object.freeze({ ...data });
}

const MISS = Object.freeze({ hit: false });

// Only accepts a separately authorized public projection. Caller must
// reauthorize each cache read and supply current permission/data versions.
function createProfileCache(raw) {
  const policy = dataRecord(raw, ['project', 'ttlSeconds', 'maxEntries']);
  if (!policy || !identifier(policy.project) || !positive(policy.ttlSeconds) ||
      !positive(policy.maxEntries)) throw new TypeError('INVALID_CACHE_POLICY');
  const entries = new Map();
  let lastNow = -1;

  function keyFor(rawViewer, publicId) {
    const viewer = dataRecord(rawViewer, ['project', 'playerId', 'accessVersion']);
    if (!viewer || viewer.project !== policy.project || !identifier(viewer.playerId) ||
        !natural(viewer.accessVersion) || !identifier(publicId)) return null;
    return `${viewer.playerId}/${viewer.accessVersion}/${publicId}`;
  }

  function acceptTime(now) {
    if (!natural(now) || now < lastNow) return false;
    lastNow = now;
    return true;
  }

  function get(viewer, publicId, version, now) {
    const key = keyFor(viewer, publicId);
    if (key === null || !natural(version) || !acceptTime(now)) return MISS;
    const entry = entries.get(key);
    if (!entry) return MISS;
    if (now >= entry.expiresAt) {
      entries.delete(key);
      return MISS;
    }
    if (entry.version !== version) return MISS;
    return Object.freeze({ hit: true, data: entry.data });
  }

  function put(viewer, version, rawProfile, now) {
    const data = snapshotProfile(rawProfile);
    const key = data && keyFor(viewer, data.publicId);
    if (!key || !natural(version) || !acceptTime(now) || !natural(now + policy.ttlSeconds)) return false;
    const previous = entries.get(key);
    if (previous && now >= previous.expiresAt) entries.delete(key);
    else if (previous && version <= previous.version) return false;

    if (!entries.has(key) && entries.size >= policy.maxEntries) {
      for (const [entryKey, entry] of entries) {
        if (now >= entry.expiresAt) entries.delete(entryKey);
      }
      if (entries.size >= policy.maxEntries) return false;
    }
    entries.set(key, { version, expiresAt: now + policy.ttlSeconds, data });
    return true;
  }

  return Object.freeze({ get, put });
}

module.exports = { createProfileCache };
