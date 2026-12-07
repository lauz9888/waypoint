'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { applyDiscount } = require('../src/pricing');

// purpose: #12:REQ-001
test('applies the member discount', () => {
  assert.strictEqual(applyDiscount(100, { member: true }), 99.9);
});

// purpose: #12:REQ-002
test('non-members pay the list price', () => {
  assert.strictEqual(applyDiscount(100, { member: false }), 100);
  assert.strictEqual(applyDiscount(100, undefined), 100);
});
