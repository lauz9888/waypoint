'use strict';

class PaymentDeclinedError extends Error {}
class PaymentUnavailableError extends Error {}

/**
 * Client for the studio's payment provider. Amounts are in cents.
 * Calls throw PaymentDeclinedError when the provider refuses (HTTP 402), and
 * PaymentUnavailableError when it can't be reached, times out, or answers with any other error.
 */
function createPaymentsClient({ baseUrl, apiKey, fetchImpl = fetch, timeoutMs = 5000 }) {
  async function post(pathname, body, headers = {}) {
    let res;
    try {
      res = await fetchImpl(`${baseUrl}${pathname}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}`, ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new PaymentUnavailableError(`payment provider unreachable: ${err.message}`);
    }
    if (res.status === 402) throw new PaymentDeclinedError('declined by the payment provider');
    if (!res.ok) throw new PaymentUnavailableError(`payment provider answered ${res.status}`);
    return res.json();
  }

  return {
    /** Charges a customer's card on file. Resolves to { chargeId }. */
    charge(customerId, amountCents) {
      return post('/charges', { customerId, amountCents });
    },
    /** Refunds all or part of an earlier charge; the provider ignores a repeated key. Resolves to { refundId }. */
    refund(chargeId, amountCents, idempotencyKey) {
      return post('/refunds', { chargeId, amountCents }, { 'idempotency-key': idempotencyKey });
    },
  };
}

module.exports = { createPaymentsClient, PaymentDeclinedError, PaymentUnavailableError };
