'use strict';

const http = require('node:http');
const { PaymentDeclinedError, PaymentUnavailableError } = require('./payments');

function send(res, status, body) {
  if (body === undefined) {
    res.writeHead(status);
    res.end();
    return;
  }
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

/** The booking API. `store` is src/store.js's interface; `payments` is src/payments.js's client. */
function createServer({ store, payments }) {
  async function createBooking(req, res) {
    const { classId, customerId } = await readJson(req);
    const cls = store.getClass(classId);
    if (!cls) return send(res, 404, { error: 'class not found' });
    if (store.activeBookingCount(classId) >= cls.capacity) return send(res, 409, { error: 'class full' });
    let charge;
    try {
      charge = await payments.charge(customerId, cls.priceCents);
    } catch (err) {
      if (err instanceof PaymentDeclinedError) return send(res, 402, { error: 'card declined' });
      if (err instanceof PaymentUnavailableError) return send(res, 503, { error: 'payments unavailable' });
      throw err;
    }
    const booking = store.addBooking({ classId, customerId, amountCents: cls.priceCents, chargeId: charge.chargeId });
    return send(res, 201, booking);
  }

  function getBooking(res, id) {
    const booking = store.getBooking(id);
    return booking ? send(res, 200, booking) : send(res, 404, { error: 'booking not found' });
  }

  function cancelBooking(res, id) {
    const booking = store.getBooking(id);
    if (!booking) return send(res, 404, { error: 'booking not found' });
    if (booking.status === 'cancelled') return send(res, 409, { error: 'already cancelled' });
    store.updateBooking(id, { status: 'cancelled' });
    return send(res, 204);
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const booking = url.pathname.match(/^\/bookings\/([^/]+)$/);
    try {
      if (req.method === 'POST' && url.pathname === '/bookings') return await createBooking(req, res);
      if (req.method === 'GET' && booking) return getBooking(res, booking[1]);
      if (req.method === 'DELETE' && booking) return cancelBooking(res, booking[1]);
      return send(res, 404, { error: 'not found' });
    } catch (err) {
      if (err instanceof SyntaxError) return send(res, 400, { error: 'invalid JSON' });
      return send(res, 500, { error: 'internal error' });
    }
  });
}

module.exports = { createServer };
