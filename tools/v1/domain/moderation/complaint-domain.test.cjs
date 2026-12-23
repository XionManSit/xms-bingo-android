'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createComplaintDomain } = require('./complaint-domain.cjs');

const project = 'fixture-project';
const issuer = 'fixture-issuer';
const audience = 'fixture-audience';
const boundary = { expectedProject: project, expectedIssuer: issuer, expectedAudience: audience };
const workflow = {
  initialStatus: 'queued',
  transitions: [{ from: 'queued', to: 'checking' }, { from: 'checking', to: 'done' }],
};
const limits = { maxTickets: 8, maxReceipts: 12, maxMessageLength: 80 };
const message = 'Synthetic fixture complaint';
const category = 'fixture-topic';

function fixture(options = {}) {
  const roles = new Map([
    ['alice', 'player'], ['bob', 'player'], ['moderator', 'moderator'],
    ['other-staff', 'moderator'], ['admin', 'admin-primary'],
  ]);
  const sessions = new Map([...roles.keys()].map(uid => [uid, {
    uid, project, issuer, audience, sessionId: 'sid-' + uid, signatureValid: true,
    active: true, revoked: false, disabled: false, expiresAt: 1600, authTime: 900,
  }]));
  const assigned = new Set(['alice']);
  const audits = [];
  const policyCalls = [];
  let ids = 0;
  const hooks = {
    available: true,
    now: 1000,
    authorize(context) {
      return context.action === 'staff-read' || context.action === 'transition'
        ? context.actor.uid === 'moderator' && assigned.has(context.ticket.ownerUid)
        : true;
    },
    audit: () => true,
    plan: () => 'fixture-ticket-' + (ids += 1),
  };
  const ports = {
    isAvailable: () => hooks.available,
    clock: () => hooks.now,
    verifySessionProof: proof => proof.startsWith('proof-') ? sessions.get(proof.slice(6)) : undefined,
    readRoleAssignment: uid => ({ project, uid, role: roles.get(uid) }),
    authorizeComplaint(ctx) {
      policyCalls.push(ctx);
      return hooks.authorize(ctx);
    },
    planTicketId: payload => hooks.plan(payload),
    auditHook(event) {
      audits.push(event);
      return hooks.audit(event);
    },
  };
  const domain = createComplaintDomain({ ...boundary, ports, limits, workflow, ...options });
  const send = (uid, type, payload) => domain.handle({ type, proof: 'proof-' + uid, payload });
  return { domain, send, roles, sessions, assigned, audits, policyCalls, hooks, ports, idCount: () => ids };
}

function ok(response) {
  assert.equal(response.ok, true, JSON.stringify(response));
  return response.receipt ?? response.data;
}

function denied(response, code) {
  assert.deepEqual(response, { ok: false, code });
}

function submit(ctx, uid = 'alice', requestId = 'submit-one', extra = {}) {
  return ctx.send(uid, 'submit', { requestId, category, message, ...extra });
}

function transition(ctx, ticket, { uid = 'moderator', requestId = 'advance', status = 'checking', version = ticket.version } = {}) {
  return ctx.send(uid, 'transition', { requestId, ticketId: ticket.ticketId, status, version });
}

test('M06-A owner receives only its ticket and a redacted submit receipt', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  assert.deepEqual(ticket, { ticketId: 'fixture-ticket-1', status: 'queued', version: 1 });
  const data = ok(ctx.send('alice', 'read', { ticketId: ticket.ticketId }));
  assert.deepEqual(data, { ...ticket, category, message });
  assert.ok(Object.isFrozen(ticket));
  assert.ok(Object.isFrozen(data));
  const last = ctx.audits.at(-1);
  assert.deepEqual(last, { action: 'complaint-read', actorUid: 'alice', ticketId: ticket.ticketId, version: 1 });
  assert.ok(Object.isFrozen(last));
  assert.ok(ctx.policyCalls.every(policy => !JSON.stringify(policy).includes(message)));
});

test('M06-A unknown ticket and another UID ticket both fail closed on owner read', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  denied(ctx.send('bob', 'read', { ticketId: ticket.ticketId }), 'TICKET_UNAVAILABLE');
  denied(ctx.send('bob', 'read', { ticketId: 'nonexistent' }), 'TICKET_UNAVAILABLE');
  denied(ctx.send('moderator', 'read', { ticketId: ticket.ticketId }), 'TICKET_UNAVAILABLE');
  assert.equal(ctx.audits.length, 1);
});

test('M06-A staff access requires both a trusted role and per-ticket policy', () => {
  const ctx = fixture();
  const alice = ok(submit(ctx));
  const bob = ok(submit(ctx, 'bob'));
  denied(ctx.send('bob', 'staff-read', { ticketId: alice.ticketId }), 'FORBIDDEN');
  denied(ctx.send('other-staff', 'staff-read', { ticketId: alice.ticketId }), 'TICKET_UNAVAILABLE');
  denied(ctx.send('admin', 'staff-read', { ticketId: alice.ticketId }), 'TICKET_UNAVAILABLE');
  denied(ctx.send('moderator', 'staff-read', { ticketId: bob.ticketId }), 'TICKET_UNAVAILABLE');
  assert.deepEqual(ok(ctx.send('moderator', 'staff-read', { ticketId: alice.ticketId })),
    { ...alice, category, message });
});

test('M06-A status graph and version reject skipped or conflicting transitions', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  denied(transition(ctx, ticket, { version: 2 }), 'VERSION_CONFLICT');
  denied(transition(ctx, ticket, { status: 'done' }), 'TRANSITION_FORBIDDEN');
  denied(transition(ctx, ticket, { status: 'queued' }), 'TRANSITION_FORBIDDEN');
  denied(transition(ctx, ticket, { uid: 'alice' }), 'FORBIDDEN');
  const checking = ok(transition(ctx, ticket));
  assert.deepEqual(checking, { ...ticket, status: 'checking', version: 2 });
  denied(transition(ctx, ticket, { requestId: 'new' }), 'VERSION_CONFLICT');
  const done = ok(transition(ctx, checking, { status: 'done', requestId: 'finish' }));
  denied(transition(ctx, done, { requestId: 'reopen' }), 'TRANSITION_FORBIDDEN');
  assert.deepEqual(ok(ctx.send('alice', 'read', { ticketId: ticket.ticketId })),
    { ...done, category, message });
});

test('M06-A retries return original receipts, never plan twice, and conflicting request IDs fail', () => {
  const ctx = fixture();
  const opened = ok(submit(ctx));
  const moved = ok(transition(ctx, opened));
  const replayOpen = submit(ctx);
  const replayMove = transition(ctx, opened);
  assert.equal(replayOpen.replay, true);
  assert.equal(replayMove.replay, true);
  assert.equal(replayOpen.receipt, opened);
  assert.equal(replayMove.receipt, moved);
  assert.equal(ctx.idCount(), 1);
  denied(submit(ctx, 'alice', 'submit-one', { message: 'Changed fixture text' }), 'REQUEST_CONFLICT');
  denied(transition(ctx, opened, { status: 'done' }), 'REQUEST_CONFLICT');
  assert.notEqual(ok(submit(ctx, 'bob')).ticketId, opened.ticketId);
  assert.equal(ctx.audits.filter(event => event.action === 'complaint-transition').length, 1);
});

test('M06-A check freshness at 300 seconds on staff reads, mutations and replays', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  ctx.hooks.now = 1200;
  const moved = ok(transition(ctx, ticket));
  ctx.hooks.now = 1201;
  denied(transition(ctx, ticket), 'REAUTH_REQUIRED');
  denied(ctx.send('moderator', 'staff-read', { ticketId: ticket.ticketId }), 'REAUTH_REQUIRED');
  denied(transition(ctx, moved, { requestId: 'finish', status: 'done' }), 'REAUTH_REQUIRED');
  assert.equal(ok(ctx.send('alice', 'read', { ticketId: ticket.ticketId })).version, 2);
});

test('M06-A revoked permission or role is checked again before a previous PASS can replay', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  ok(transition(ctx, ticket));
  ctx.assigned.clear();
  denied(transition(ctx, ticket), 'TICKET_UNAVAILABLE');
  ctx.roles.set('moderator', 'player');
  denied(transition(ctx, ticket), 'FORBIDDEN');
  assert.equal(ctx.audits.filter(event => event.action === 'complaint-replay').length, 0);
});

test('M06-A rotated sessions are accepted between requests and rejected during preparation', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  const alice = ctx.sessions.get('alice');
  alice.sessionId = 'sid-alice-renewed';
  assert.equal(submit(ctx).receipt, ticket);
  ctx.hooks.plan = () => {
    alice.sessionId = 'sid-alice-changed-during-submit';
    return 'uncommitted-ticket';
  };
  denied(submit(ctx, 'alice', 'next'), 'SESSION_CHANGED');
  denied(ctx.send('alice', 'read', { ticketId: 'uncommitted-ticket' }), 'TICKET_UNAVAILABLE');
  alice.revoked = true;
  denied(ctx.send('alice', 'read', { ticketId: ticket.ticketId }), 'INVALID_SESSION');
});

test('M06-A fails closed on gateway outage, missing role, and ambiguous or async permissions', () => {
  const ctx = fixture();
  const ticket = ok(submit(ctx));
  ctx.hooks.available = false;
  denied(ctx.send('alice', 'read', { ticketId: ticket.ticketId }), 'GATEWAY_UNAVAILABLE');
  ctx.hooks.available = true;
  ctx.roles.delete('moderator');
  denied(transition(ctx, ticket), 'GATEWAY_UNAVAILABLE');
  ctx.roles.set('moderator', 'moderator');
  for (const hook of [() => false, () => ({ allowed: true })]) {
    ctx.hooks.authorize = hook;
    denied(transition(ctx, ticket), 'TICKET_UNAVAILABLE');
  }
  for (const hook of [async () => true, () => { throw Error('fixture policy failure'); }]) {
    ctx.hooks.authorize = hook;
    denied(transition(ctx, ticket), 'POLICY_UNAVAILABLE');
  }
  assert.equal(ctx.audits.length, 1);
});

test('M06-A failed audit never issues a receipt or commits a create or transition', () => {
  const ctx = fixture();
  ctx.hooks.plan = () => 'fixture-known-ticket';
  for (const hook of [() => false, async () => true, () => { throw Error('fixture audit failure'); }]) {
    ctx.hooks.audit = hook;
    denied(submit(ctx), 'AUDIT_FAILED');
  }
  ctx.hooks.audit = () => true;
  denied(ctx.send('alice', 'read', { ticketId: 'fixture-known-ticket' }), 'TICKET_UNAVAILABLE');
  const ticket = ok(submit(ctx));
  ctx.hooks.audit = () => false;
  denied(transition(ctx, ticket), 'AUDIT_FAILED');
  denied(ctx.send('alice', 'read', { ticketId: ticket.ticketId }), 'AUDIT_FAILED');
  ctx.hooks.audit = () => true;
  assert.equal(ok(ctx.send('alice', 'read', { ticketId: ticket.ticketId })).version, 1);
  assert.equal(ok(transition(ctx, ticket)).version, 2);
});

test('M06-A refuses reentrant audit calls before making state visible', () => {
  const ctx = fixture();
  ctx.hooks.audit = () => {
    denied(ctx.send('alice', 'read', { ticketId: 'fixture-ticket-1' }), 'COMPLAINT_BUSY');
    return true;
  };
  assert.equal(ok(submit(ctx)).version, 1);
});

test('M06-A checks policy again after planning and before publishing a ticket', () => {
  const ctx = fixture();
  ctx.hooks.plan = () => {
    ctx.hooks.authorize = () => false;
    return 'uncommitted-policy-ticket';
  };
  denied(submit(ctx), 'FORBIDDEN');
  ctx.hooks.authorize = () => true;
  denied(ctx.send('alice', 'read', { ticketId: 'uncommitted-policy-ticket' }), 'TICKET_UNAVAILABLE');
  assert.equal(ctx.audits.length, 0);
});

test('M06-A trusted ticket IDs are unique and a failed planner does not consume the request', () => {
  const ctx = fixture();
  const first = ok(submit(ctx));
  ctx.hooks.plan = () => first.ticketId;
  denied(submit(ctx, 'bob'), 'TICKET_EXISTS');
  ctx.hooks.plan = async () => 'wrong-async-id';
  denied(submit(ctx, 'bob'), 'TICKET_UNAVAILABLE');
  ctx.hooks.plan = () => 'fixture-second';
  assert.equal(ok(submit(ctx, 'bob')).ticketId, 'fixture-second');
});

test('M06-A strict DTO rejects impersonation, accessors, oversized content and unrelated operations', () => {
  const ctx = fixture();
  denied(submit(ctx, 'alice', 'submit-one', { ownerUid: 'bob' }), 'INVALID_REQUEST');
  denied(submit(ctx, 'alice', 'submit-one', { status: 'done' }), 'INVALID_REQUEST');
  denied(submit(ctx, 'alice', 'submit-one', { message: ' '.repeat(8) }), 'INVALID_REQUEST');
  denied(submit(ctx, 'alice', 'submit-one', { message: 'A'.repeat(81) }), 'INVALID_REQUEST');
  denied(ctx.send('admin', 'delete-account', { ticketId: 'fixture-ticket' }), 'ACTION_FORBIDDEN');
  const accessor = Object.defineProperty({ requestId: 'submit-two', category }, 'message', {
    get() { assert.fail('unexpected accessor'); },
  });
  denied(ctx.send('alice', 'submit', accessor), 'INVALID_REQUEST');
  denied(ctx.send('unknown', 'read', { ticketId: 'fixture-ticket' }), 'INVALID_SESSION');
  assert.equal(ctx.audits.length, 0);
});

test('M06-A receipt bounds fail closed while safe replays and authorized reads remain possible', () => {
  const ctx = fixture({ limits: { ...limits, maxReceipts: 1 } });
  const ticket = ok(submit(ctx));
  assert.equal(submit(ctx).receipt, ticket);
  denied(transition(ctx, ticket), 'RECEIPT_CAPACITY');
  assert.equal(ok(ctx.send('alice', 'read', { ticketId: ticket.ticketId })).version, 1);
});

test('M06-A requires explicit workflow and freezes effective transitions at construction', () => {
  const local = { initialStatus: 'queued', transitions: [{ from: 'queued', to: 'checking' }] };
  const ctx = fixture({ workflow: local, limits: { ...limits, maxTickets: 1 } });
  local.transitions[0].to = 'done';
  const ticket = ok(submit(ctx));
  denied(submit(ctx, 'bob'), 'TICKET_CAPACITY');
  denied(transition(ctx, ticket, { status: 'done' }), 'TRANSITION_FORBIDDEN');
  assert.equal(ok(transition(ctx, ticket)).status, 'checking');
  assert.throws(() => fixture({ workflow: undefined }), /INVALID_COMPLAINT_CONFIG/);
  assert.throws(() => fixture({ workflow: {
    initialStatus: 'queued', transitions: [{ from: 'queued', to: 'queued' }],
  } }), /INVALID_COMPLAINT_CONFIG/);
});
