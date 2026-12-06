'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { applyDiscount } = require('../src/pricing');
const { roundHalfUp } = require('../vendor/acme-money');

// purpose: #12:REQ-001
test('applies the member discount', () => {
  assert.strictEqual(applyDiscount(100, { member: true }), 90);
});

// purpose: #12:REQ-002
test('non-members pay the list price', () => {
  assert.strictEqual(applyDiscount(100, { member: false }), 100);
  assert.strictEqual(applyDiscount(100, undefined), 100);
});

// purpose: #13:REQ-003
test('rounds member prices half-up to the cent', () => {
  assert.strictEqual(applyDiscount(19.95, { member: true }), 17.96);
});

// purpose: #13:REQ-004
test('member prices agree with the till', () => {
  for (const price of [6.63, 12.34, 99.99]) {
    assert.strictEqual(applyDiscount(price, { member: true }), roundHalfUp(price * 0.9));
  }
});
