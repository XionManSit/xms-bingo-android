'use strict';

const { types: { isProxy } } = require('node:util');

function dataRecord(value, required, optional = []) {
  if (!value || typeof value !== 'object' || isProxy(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const allowed = new Set([...required, ...optional]);
  const copy = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (!allowed.has(key)) return null;
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (!Object.hasOwn(property, 'value')) return null;
    copy[key] = property.value;
  }
  return required.every(key => Object.hasOwn(copy, key)) ? copy : null;
}

function identifier(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

function natural(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function positive(value) {
  return natural(value) && value > 0;
}

module.exports = { dataRecord, identifier, natural, positive };
