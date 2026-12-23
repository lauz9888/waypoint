'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { refundAmount } = require('../src/refunds');

const STARTS_AT = '2027-01-04T07:00:00Z';
const HOUR = 60 * 60 * 1000;
const before = (ms) => new Date(Date.parse(STARTS_AT) - ms);

// purpose: #41:REQ-001
test('24 hours or more before the start refunds the full amount', () => {
  assert.strictEqual(refundAmount(1500, STARTS_AT, before(72 * HOUR)), 1500);
  assert.strictEqual(refundAmount(1500, STARTS_AT, before(24 * HOUR)), 1500);
});

// purpose: #41:REQ-002
test('under 24 hours before the start refunds half, rounded down to the cent', () => {
  assert.strictEqual(refundAmount(1500, STARTS_AT, before(24 * HOUR - 1)), 750);
  assert.strictEqual(refundAmount(1500, STARTS_AT, before(1)), 750);
  assert.strictEqual(refundAmount(1225, STARTS_AT, before(3 * HOUR)), 612);
});

// purpose: #41:REQ-003
test('at or after the start refunds nothing', () => {
  assert.strictEqual(refundAmount(1500, STARTS_AT, before(0)), 0);
  assert.strictEqual(refundAmount(1500, STARTS_AT, before(-2 * HOUR)), 0);
});
