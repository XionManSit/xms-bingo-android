'use strict';

const { types: { isPromise, isProxy } } = require('node:util');
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const PROOF = /^[A-Za-z0-9._~-]{1,4096}$/;

class GatewayError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function plain(value) {
  if (!value || typeof value !== 'object' || isProxy(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function record(value, keys, exact = false) {
  if (!plain(value) || 'then' in value) return null;
  if (exact && Reflect.ownKeys(value).length !== keys.length) return null;
  const copy = {};
  for (const key of keys) {
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (exact && !property) return null;
    if (property && !Object.hasOwn(property, 'value')) return null;
    copy[key] = property?.value;
  }
  return copy;
}

function identifier(value) {
  return typeof value === 'string' && ID.test(value);
}

function validProof(value) {
  return typeof value === 'string' && PROOF.test(value);
}

// Scope port failure to one request because domain adapters mask exceptions.
function createGatewayRequest(ports) {
  let failure;
  function fail(code = 'GATEWAY_UNAVAILABLE') {
    failure = code;
    return new GatewayError(code);
  }

  function call(name, args, code = 'GATEWAY_UNAVAILABLE') {
    try {
      const result = Reflect.apply(ports[name], undefined, args);
      if (!isPromise(result)) return result;
      Promise.prototype.then.call(result, undefined, () => {});
    } catch {
      throw fail(code);
    }
    throw fail(code);
  }

  function requireAvailable() {
    if (call('isAvailable', []) !== true) throw fail();
  }

  function audit(event) {
    if (call('auditHook', [Object.freeze(event)], 'AUDIT_FAILED') !== true) throw fail('AUDIT_FAILED');
    return true;
  }

  return Object.freeze({ call, requireAvailable, audit, fail, get failure() { return failure; } });
}

module.exports = { GatewayError, createGatewayRequest, identifier, record, validProof };
