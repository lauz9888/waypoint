'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../src/server');
const { createStore } = require('../src/store');
const { PaymentDeclinedError, PaymentUnavailableError } = require('../src/payments');

const CLASSES = [{ id: 'yoga', title: 'Yoga', startsAt: '2026-01-05T07:00:00Z', capacity: 1, priceCents: 1500 }];

/** Starts the real server on a free port with a fake payment provider; returns a request helper. */
async function start(t, payments = { charge: async () => ({ chargeId: 'ch_1' }) }) {
  const server = createServer({ store: createStore({ classes: CLASSES }), payments });
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  return async (method, path, body) => {
    const res = await fetch(base + path, { method, body: typeof body === 'string' ? body : body && JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : undefined };
  };
}

// purpose: #31:REQ-001
test('books a place and charges the class price', async (t) => {
  const charges = [];
  const request = await start(t, { charge: async (c, amount) => { charges.push([c, amount]); return { chargeId: 'ch_9' }; } });
  const res = await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' });
  assert.strictEqual(res.status, 201);
  assert.deepStrictEqual(charges, [['cus_1', 1500]]);
  assert.strictEqual(res.body.status, 'active');
  assert.strictEqual(res.body.amountCents, 1500);
  assert.strictEqual(res.body.chargeId, 'ch_9');
});

// purpose: #31:REQ-001
test('a declined card or an unreachable provider books nothing', async (t) => {
  const declined = await start(t, { charge: async () => { throw new PaymentDeclinedError('no'); } });
  assert.strictEqual((await declined('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' })).status, 402);
  const down = await start(t, { charge: async () => { throw new PaymentUnavailableError('down'); } });
  assert.strictEqual((await down('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' })).status, 503);
  assert.strictEqual((await down('GET', '/bookings/1')).status, 404);
});

// purpose: #31:REQ-001
test('an unknown class or a malformed request books nothing', async (t) => {
  const request = await start(t);
  assert.strictEqual((await request('POST', '/bookings', { classId: 'spin', customerId: 'cus_1' })).status, 404);
  assert.strictEqual((await request('POST', '/bookings')).status, 404);
  assert.strictEqual((await request('POST', '/bookings', '{"classId":')).status, 400);
  assert.strictEqual((await request('PUT', '/bookings')).status, 404);
  assert.strictEqual((await request('DELETE', '/bookings')).status, 404);
});

// purpose: #31:REQ-001
test('an unexpected payment error is a 500 and books nothing', async (t) => {
  const request = await start(t, { charge: async () => { throw new TypeError('bad response'); } });
  assert.strictEqual((await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' })).status, 500);
  assert.strictEqual((await request('GET', '/bookings/1')).status, 404);
});

// purpose: #31:REQ-002
test('a full class cannot be booked', async (t) => {
  const charges = [];
  const request = await start(t, { charge: async (c) => { charges.push(c); return { chargeId: 'ch_1' }; } });
  await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' });
  assert.strictEqual((await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_2' })).status, 409);
  assert.deepStrictEqual(charges, ['cus_1']);
});

// purpose: #31:REQ-003
test('reads a booking back', async (t) => {
  const request = await start(t);
  const { body } = await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' });
  assert.strictEqual((await request('GET', `/bookings/${body.id}`)).body.customerId, 'cus_1');
  assert.strictEqual((await request('GET', '/bookings/999')).status, 404);
});

// purpose: #31:REQ-004
test('cancelling frees the place, once', async (t) => {
  const request = await start(t);
  const { body } = await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_1' });
  assert.strictEqual((await request('DELETE', `/bookings/${body.id}`)).status, 204);
  assert.strictEqual((await request('GET', `/bookings/${body.id}`)).body.status, 'cancelled');
  assert.strictEqual((await request('DELETE', `/bookings/${body.id}`)).status, 409);
  assert.strictEqual((await request('DELETE', '/bookings/999')).status, 404);
  assert.strictEqual((await request('POST', '/bookings', { classId: 'yoga', customerId: 'cus_2' })).status, 201);
});
