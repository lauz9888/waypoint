'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../src/server');
const { createStore } = require('../src/store');
const { PaymentDeclinedError, PaymentUnavailableError } = require('../src/payments');

const STARTS_AT = '2027-01-04T07:00:00Z';
const HOUR = 60 * 60 * 1000;

/**
 * Starts the real server on a free port with a fake payment provider whose refund calls are
 * recorded, and a clock fixed `hoursBefore` (or `msBefore`) the class starts. `refund` is what the
 * provider does; `priceCents` is the class's price.
 */
async function start(t, { hoursBefore, msBefore = hoursBefore * HOUR, priceCents = 1500, refund = async () => ({ refundId: 're_1' }) }) {
  const refunds = [];
  const payments = {
    charge: async () => ({ chargeId: 'ch_1' }),
    refund: async (...args) => { refunds.push(args); return refund(); },
  };
  const clock = () => new Date(Date.parse(STARTS_AT) - msBefore);
  const classes = [{ id: 'yoga', title: 'Yoga', startsAt: STARTS_AT, capacity: 1, priceCents }];
  const server = createServer({ store: createStore({ classes }), payments, clock });
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  const request = async (method, path, body) => {
    const res = await fetch(base + path, { method, body: body && JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : undefined };
  };
  return { request, refunds };
}

/** Books the class's only place and cancels it; returns the DELETE's status and the booking after. */
async function bookAndCancel(request) {
  const { body } = await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' });
  const { status } = await request('DELETE', `/bookings/${body.id}`);
  return { status, booking: (await request('GET', `/bookings/${body.id}`)).body };
}

// purpose: #41:REQ-001, #41:REQ-005
test('cancelling a day ahead refunds the whole charge, keyed to the booking', async (t) => {
  const { request, refunds } = await start(t, { hoursBefore: 48 });
  const { status, booking } = await bookAndCancel(request);
  assert.strictEqual(status, 204);
  assert.deepStrictEqual(refunds, [['ch_1', 1500, 'booking-1']]);
  assert.strictEqual(booking.refundStatus, 'refunded');
  assert.strictEqual(booking.refundedCents, 1500);
});

// purpose: #41:REQ-005
test('cancelling twice is a 409 and refunds only once', async (t) => {
  const { request, refunds } = await start(t, { hoursBefore: 48 });
  const { body } = await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' });
  assert.strictEqual((await request('DELETE', `/bookings/${body.id}`)).status, 204);
  assert.strictEqual((await request('DELETE', `/bookings/${body.id}`)).status, 409);
  assert.deepStrictEqual(refunds, [['ch_1', 1500, 'booking-1']]);
});

// purpose: #41:REQ-002
test('cancelling on the day refunds half', async (t) => {
  const { request, refunds } = await start(t, { hoursBefore: 3 });
  const { booking } = await bookAndCancel(request);
  assert.deepStrictEqual(refunds, [['ch_1', 750, 'booking-1']]);
  assert.strictEqual(booking.refundStatus, 'refunded');
  assert.strictEqual(booking.refundedCents, 750);
});

// purpose: #41:REQ-003
test('cancelling after the class has started refunds nothing', async (t) => {
  const { request, refunds } = await start(t, { hoursBefore: -1 });
  const { status, booking } = await bookAndCancel(request);
  assert.strictEqual(status, 204);
  assert.deepStrictEqual(refunds, []);
  assert.strictEqual(booking.status, 'cancelled');
  assert.strictEqual(booking.refundStatus, 'none');
  assert.strictEqual(booking.refundedCents, 0);
});

// purpose: #41:REQ-004, #41:RISK-01
test('a declined refund still cancels the booking and frees its place', async (t) => {
  const { request } = await start(t, { hoursBefore: 48, refund: async () => { throw new PaymentDeclinedError('no'); } });
  const { status, booking } = await bookAndCancel(request);
  assert.strictEqual(status, 204);
  assert.strictEqual(booking.status, 'cancelled');
  assert.strictEqual(booking.refundStatus, 'failed');
  assert.strictEqual(booking.refundedCents, 0);
  assert.strictEqual((await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_2' })).status, 201);
});

// purpose: #41:REQ-004, #41:RISK-01
test('a refund the provider can\'t take is left pending for staff, and the place is freed', async (t) => {
  const { request } = await start(t, { hoursBefore: 48, refund: async () => { throw new PaymentUnavailableError('down'); } });
  const { status, booking } = await bookAndCancel(request);
  assert.strictEqual(status, 204);
  assert.strictEqual(booking.status, 'cancelled');
  assert.strictEqual(booking.refundStatus, 'pending');
  assert.strictEqual(booking.refundedCents, 0);
  assert.strictEqual((await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_2' })).status, 201);
});

// purpose: #41:REQ-001, #41:REQ-002, #41:REQ-003 (by row)
for (const [when, msBefore, priceCents, refunded] of [
  ['72 hours ahead', 72 * HOUR, 1500, 1500],
  ['exactly 24 hours ahead', 24 * HOUR, 1500, 1500],
  ['a millisecond under 24 hours ahead', 24 * HOUR - 1, 1500, 750],
  ['3 hours ahead, at an odd price', 3 * HOUR, 1225, 612],
  ['a millisecond ahead', 1, 1500, 750],
  ['exactly at the start', 0, 1500, 0],
  ['2 hours after the start', -2 * HOUR, 1500, 0],
]) {
  test(`over HTTP, cancelling ${when} refunds ${refunded} of ${priceCents}`, async (t) => {
    const { request, refunds } = await start(t, { msBefore, priceCents });
    const { status, booking } = await bookAndCancel(request);
    assert.strictEqual(status, 204);
    assert.deepStrictEqual(refunds, refunded ? [['ch_1', refunded, 'booking-1']] : []);
    assert.strictEqual(booking.refundStatus, refunded ? 'refunded' : 'none');
    assert.strictEqual(booking.refundedCents, refunded);
  });
}
