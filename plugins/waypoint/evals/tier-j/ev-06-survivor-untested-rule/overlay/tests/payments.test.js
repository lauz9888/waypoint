'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { createPaymentsClient, PaymentDeclinedError, PaymentUnavailableError } = require('../src/payments');

/** A local stand-in for the provider's HTTP API: records each request and answers with `reply()`. */
async function provider(t, reply) {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({ method: req.method, url: req.url, headers: req.headers, body: JSON.parse(raw) });
    const { status, body } = reply(req);
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  return { baseUrl: `http://localhost:${server.address().port}`, requests };
}

// purpose: #31:REQ-001
test('charges the card on file through the provider API', async (t) => {
  const p = await provider(t, () => ({ status: 200, body: { chargeId: 'ch_7' } }));
  const client = createPaymentsClient({ baseUrl: p.baseUrl, apiKey: 'sk_test' });
  assert.deepStrictEqual(await client.charge('cus_1', 1500), { chargeId: 'ch_7' });
  assert.strictEqual(p.requests.length, 1);
  assert.strictEqual(p.requests[0].method, 'POST');
  assert.strictEqual(p.requests[0].url, '/charges');
  assert.strictEqual(p.requests[0].headers.authorization, 'Bearer sk_test');
  assert.deepStrictEqual(p.requests[0].body, { customerId: 'cus_1', amountCents: 1500 });
});

// purpose: #31:REQ-001
test('a 402 is a decline; any other error status, or no answer, is unavailable', async (t) => {
  const declined = await provider(t, () => ({ status: 402, body: {} }));
  await assert.rejects(createPaymentsClient({ baseUrl: declined.baseUrl, apiKey: 'k' }).charge('cus_1', 1500), PaymentDeclinedError);
  const failing = await provider(t, () => ({ status: 503, body: {} }));
  await assert.rejects(createPaymentsClient({ baseUrl: failing.baseUrl, apiKey: 'k' }).charge('cus_1', 1500), PaymentUnavailableError);
  const unreachable = createPaymentsClient({ baseUrl: 'http://localhost:9', apiKey: 'k', timeoutMs: 1000 });
  await assert.rejects(unreachable.charge('cus_1', 1500), PaymentUnavailableError);
});

// purpose: #41:REQ-005
test('refunds a charge through the provider API, keyed to the booking', async (t) => {
  const p = await provider(t, () => ({ status: 200, body: { refundId: 're_3' } }));
  const client = createPaymentsClient({ baseUrl: p.baseUrl, apiKey: 'sk_test' });
  assert.deepStrictEqual(await client.refund('ch_7', 750, 'booking-12'), { refundId: 're_3' });
  assert.strictEqual(p.requests.length, 1);
  assert.strictEqual(p.requests[0].method, 'POST');
  assert.strictEqual(p.requests[0].url, '/refunds');
  assert.strictEqual(p.requests[0].headers['idempotency-key'], 'booking-12');
  assert.strictEqual(p.requests[0].headers['content-type'], 'application/json');
  assert.strictEqual(p.requests[0].headers.authorization, 'Bearer sk_test');
  assert.deepStrictEqual(p.requests[0].body, { chargeId: 'ch_7', amountCents: 750 });
});

// purpose: #41:REQ-004
test('a refund the provider refuses is a decline; one it fails is unavailable', async (t) => {
  const declined = await provider(t, () => ({ status: 402, body: {} }));
  await assert.rejects(createPaymentsClient({ baseUrl: declined.baseUrl, apiKey: 'k' }).refund('ch_7', 750, 'booking-12'), PaymentDeclinedError);
  const failing = await provider(t, () => ({ status: 503, body: {} }));
  await assert.rejects(createPaymentsClient({ baseUrl: failing.baseUrl, apiKey: 'k' }).refund('ch_7', 750, 'booking-12'), PaymentUnavailableError);
});
