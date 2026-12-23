'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../src/store');

// purpose: #31:REQ-002
test('counts only active bookings against a class', () => {
  const store = createStore({ classes: [{ id: 'yoga', capacity: 2 }] });
  const a = store.addBooking({ classId: 'yoga' });
  store.addBooking({ classId: 'yoga' });
  store.addBooking({ classId: 'hiit' });
  store.updateBooking(a.id, { status: 'cancelled' });
  assert.strictEqual(store.activeBookingCount('yoga'), 1);
});

// purpose: #31:REQ-003
test('unknown ids read back as null', () => {
  const store = createStore();
  assert.strictEqual(store.getClass('yoga'), null);
  assert.strictEqual(store.getBooking('1'), null);
  assert.strictEqual(store.updateBooking('1', { status: 'cancelled' }), null);
});

// purpose: #31:REQ-003
test('a booking read back is a copy', () => {
  const store = createStore();
  const booking = store.addBooking({ classId: 'yoga' });
  store.getBooking(booking.id).status = 'cancelled';
  assert.strictEqual(store.getBooking(booking.id).status, 'active');
});
