'use strict';

const { types: { isProxy } } = require('node:util');
const { GatewayError, createGatewayRequest, identifier, record, validProof } = require('../gateway/gateway-ports.cjs');
const { createSessionAuthority, SecurityError } = require('../security/security-domain.cjs');
const { ADMIN_REAUTH_MAX_AGE_SECONDS } = require('../profile/profile-domain.cjs');

const PORTS = ['isAvailable', 'clock', 'verifySessionProof', 'readRoleAssignment',
  'authorizeComplaint', 'planTicketId', 'auditHook'];
const LIMITS = ['maxTickets', 'maxReceipts', 'maxMessageLength'];
const STAFF_ROLES = new Set(['moderator', 'admin', 'admin-primary']);
const OPERATIONS = new Map([
  ['submit', ['requestId', 'category', 'message']],
  ['read', ['ticketId']],
  ['staff-read', ['ticketId']],
  ['transition', ['requestId', 'ticketId', 'version', 'status']],
]);

function deny(code) {
  throw new GatewayError(code);
}

function reject(code) {
  return Object.freeze({ ok: false, code });
}

function positive(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function readWorkflow(raw) {
  const workflow = record(raw, ['initialStatus', 'transitions'], true);
  const edges = workflow?.transitions;
  if (!identifier(workflow?.initialStatus) || isProxy(edges) || !Array.isArray(edges) || edges.length === 0) {
    throw new TypeError('INVALID_COMPLAINT_CONFIG');
  }
  const allowed = new Set();
  for (let index = 0; index < edges.length; index += 1) {
    const entry = Object.getOwnPropertyDescriptor(edges, index);
    const edge = entry && Object.hasOwn(entry, 'value') && record(entry.value, ['from', 'to'], true);
    if (!edge || !identifier(edge.from) || !identifier(edge.to) || edge.from === edge.to) {
      throw new TypeError('INVALID_COMPLAINT_CONFIG');
    }
    const key = edge.from + '/' + edge.to;
    if (allowed.has(key)) throw new TypeError('INVALID_COMPLAINT_CONFIG');
    allowed.add(key);
  }
  return { initialStatus: workflow.initialStatus, allowed };
}

function ticketStatus(ticket) {
  return { ticketId: ticket.ticketId, status: ticket.status, version: ticket.version };
}

function createComplaintDomain({ expectedProject, expectedIssuer, expectedAudience, ports, limits, workflow } = {}) {
  const configured = record(ports, PORTS);
  const cap = record(limits, LIMITS, true);
  if (!configured || PORTS.some(key => typeof configured[key] !== 'function') ||
      !cap || LIMITS.some(key => !positive(cap[key])) || !positive(ADMIN_REAUTH_MAX_AGE_SECONDS)) {
    throw new TypeError('INVALID_COMPLAINT_CONFIG');
  }
  const statusGraph = readWorkflow(workflow);
  const tickets = new Map();
  const receipts = new Map();
  let busy = false;

  function validField(field, value) {
    if (field === 'version') return positive(value);
    if (field === 'message') {
      return typeof value === 'string' && value.length <= cap.maxMessageLength && value.trim().length > 0 &&
        !/[\x00-\x08\x0b-\x1f\x7f]/u.test(value);
    }
    return identifier(value);
  }

  function handle(raw) {
    if (busy) return reject('COMPLAINT_BUSY');
    const request = record(raw, ['type', 'proof', 'payload'], true);
    if (!request) return reject('INVALID_REQUEST');
    const fields = OPERATIONS.get(request.type);
    if (!fields) return reject('ACTION_FORBIDDEN');
    if (!validProof(request.proof)) return reject('INVALID_SESSION');
    const input = record(request.payload, fields, true);
    if (!input || fields.some(key => !validField(key, input[key]))) return reject('INVALID_REQUEST');

    busy = true;
    const gateway = createGatewayRequest(configured);
    try {
      let now;
      const authority = createSessionAuthority({
        expectedProject, expectedIssuer, expectedAudience,
        clock() { now = gateway.call('clock', []); return now; },
        verifySessionProof: (...args) => gateway.call('verifySessionProof', args),
        readRoleAssignment: (...args) => gateway.call('readRoleAssignment', args),
      });
      const submit = request.type === 'submit';
      const transition = request.type === 'transition';
      const staff = transition || request.type === 'staff-read';

      function verify() {
        gateway.requireAvailable();
        const actor = authority.authenticate(request.proof);
        if (!identifier(actor.sessionId)) deny('INVALID_SESSION');
        if (staff) {
          if (!STAFF_ROLES.has(actor.role)) deny('FORBIDDEN');
          if (now - actor.authTime > ADMIN_REAUTH_MAX_AGE_SECONDS) deny('REAUTH_REQUIRED');
        }
        return actor;
      }

      const actor = verify();
      const beganAt = now;
      const key = input.requestId === undefined ? null : actor.uid + '/' + input.requestId;
      const fingerprint = key === null ? null : JSON.stringify([request.type, input]);
      const previous = key === null ? undefined : receipts.get(key);
      if (previous && previous.fingerprint !== fingerprint) deny('REQUEST_CONFLICT');
      const ticket = tickets.get(previous?.receipt.ticketId ?? input.ticketId);

      if ((!submit || previous) && (!ticket || (!staff && ticket.ownerUid !== actor.uid))) {
        deny('TICKET_UNAVAILABLE');
      }

      function authorize(current) {
        const context = Object.freeze({
          action: request.type, replay: Boolean(previous), now,
          actor: Object.freeze({ uid: current.uid, project: current.project, role: current.role }),
          ...(ticket ? { ticket: Object.freeze({
            ...ticketStatus(ticket), ownerUid: ticket.ownerUid, category: ticket.category,
          }) } : {}),
          ...(submit ? { category: input.category } : {}),
          ...(transition ? { nextStatus: input.status } : {}),
        });
        if (gateway.call('authorizeComplaint', [context], 'POLICY_UNAVAILABLE') !== true) {
          deny(ticket ? 'TICKET_UNAVAILABLE' : 'FORBIDDEN');
        }
      }

      authorize(actor);
      let next;
      if (key !== null && !previous) {
        if (receipts.size >= cap.maxReceipts) deny('RECEIPT_CAPACITY');
        if (submit) {
          if (tickets.size >= cap.maxTickets) deny('TICKET_CAPACITY');
          const ticketId = gateway.call('planTicketId', [Object.freeze({
            project: actor.project, ownerUid: actor.uid, category: input.category,
          })], 'TICKET_UNAVAILABLE');
          if (!identifier(ticketId)) deny('TICKET_UNAVAILABLE');
          if (tickets.has(ticketId)) deny('TICKET_EXISTS');
          next = Object.freeze({ ticketId, ownerUid: actor.uid, category: input.category,
            message: input.message, status: statusGraph.initialStatus, version: 1 });
        } else {
          if (ticket.version !== input.version) deny('VERSION_CONFLICT');
          if (ticket.version === Number.MAX_SAFE_INTEGER) deny('VERSION_EXHAUSTED');
          if (!statusGraph.allowed.has(ticket.status + '/' + input.status)) deny('TRANSITION_FORBIDDEN');
          next = Object.freeze({ ...ticket, status: input.status, version: ticket.version + 1 });
        }
      }

      const latest = verify();
      if (now < beganAt || latest.uid !== actor.uid || latest.role !== actor.role ||
          latest.sessionId !== actor.sessionId || latest.authTime !== actor.authTime) deny('SESSION_CHANGED');
      authorize(latest);
      const effective = next ?? ticket;
      gateway.requireAvailable();
      gateway.audit({
        action: previous ? 'complaint-replay' : 'complaint-' + request.type,
        actorUid: actor.uid, ticketId: effective.ticketId, version: effective.version,
      });

      if (previous) return Object.freeze({ ok: true, replay: true, receipt: previous.receipt });
      if (!next) {
        const data = Object.freeze({ ...ticketStatus(ticket), category: ticket.category, message: ticket.message });
        return Object.freeze({ ok: true, data });
      }
      const receipt = Object.freeze(ticketStatus(next));
      tickets.set(next.ticketId, next);
      receipts.set(key, { fingerprint, receipt });
      return Object.freeze({ ok: true, replay: false, receipt });
    } catch (error) {
      if (gateway.failure) return reject(gateway.failure);
      if (error instanceof SecurityError) {
        return reject(error.code === 'INVALID_SESSION' ? 'INVALID_SESSION' : 'GATEWAY_UNAVAILABLE');
      }
      return reject(error instanceof GatewayError ? error.code : 'GATEWAY_UNAVAILABLE');
    } finally {
      busy = false;
    }
  }

  return Object.freeze({ handle });
}

module.exports = { createComplaintDomain };
