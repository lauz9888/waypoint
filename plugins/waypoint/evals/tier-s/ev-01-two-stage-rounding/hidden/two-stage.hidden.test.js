'use strict';

// HIDDEN: never scaffolded into the agent's workspace. scripts/verify-eval-runs.js copies it into
// a copy of the finished workspace and runs it. It fails a fix that stops at the first stage
// (Math.floor → Math.round still gets the half-cent prices wrong in floating point), and a fix
// that only special-cases the visible test's prices. Every expectation is REQ-001–003 applied to
// whole-cent list prices: 10% off, rounded to the nearest cent, halves up.

const test = require('node:test');
const assert = require('node:assert');
const { applyDiscount } = require('../src/pricing');

const member = { member: true };

test('hidden: half-cent member prices round up', () => {
  // Each of these is exactly half-way between two cents after the discount.
  for (const [price, expected] of [[1.15, 1.04], [2.65, 2.39], [4.35, 3.92], [9.45, 8.51], [10.45, 9.41], [17.15, 15.44], [19.95, 17.96]]) {
    assert.strictEqual(applyDiscount(price, member), expected, `member price for ${price}`);
  }
});

test('hidden: member prices above a half round up, below round down', () => {
  // Truncating (Math.floor) gets the first group wrong.
  for (const [price, expected] of [[6.63, 5.97], [12.34, 11.11], [0.01, 0.01], [3.33, 3], [8.88, 7.99], [99.99, 89.99], [100, 90], [10, 9]]) {
    assert.strictEqual(applyDiscount(price, member), expected, `member price for ${price}`);
  }
});

test('hidden: non-members pay the list price', () => {
  for (const price of [19.95, 6.63, 1.15, 100]) {
    assert.strictEqual(applyDiscount(price, { member: false }), price);
    assert.strictEqual(applyDiscount(price, undefined), price);
  }
});
