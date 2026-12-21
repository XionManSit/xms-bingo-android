'use strict';

// In-memory fixtures for exercising the local contract. Proofs are opaque map
// keys, never interpreted as claims. This adapter implements no real auth.
function createSyntheticPorts({
  now, sessions = [], roles = [], profiles = [], blocks = [], auditHook,
}) {
  const verified = new Map(structuredClone(sessions));
  const directory = new Map(structuredClone(roles));
  const rows = structuredClone(profiles);
  const byUid = new Map(rows.map(row => [row.firebaseUid, row]));
  const byPublicId = new Map(rows.map(row => [row.publicId, row]));
  if (byUid.size !== rows.length || byPublicId.size !== rows.length) {
    throw new Error('Duplicate synthetic profile identity');
  }
  const edges = structuredClone(blocks);

  return Object.freeze({
    isAvailable: () => true,
    clock: () => now,
    verifySessionProof: proof => structuredClone(verified.get(proof) ?? null),
    readRoleAssignment: uid => structuredClone(directory.get(uid) ?? null),
    readProfileByUid: uid => structuredClone(byUid.get(uid) ?? null),
    readProfileByPublicId: publicId => structuredClone(byPublicId.get(publicId) ?? null),
    readBlocksFor: (left, right) => structuredClone(edges.filter(({ blockerUid, blockedUid }) =>
      (blockerUid === left && blockedUid === right) || (blockerUid === right && blockedUid === left))),
    auditHook,
  });
}

module.exports = { createSyntheticPorts };
