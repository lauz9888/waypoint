# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."

## Context

- `src/server.js` `cancelBooking` (DELETE /bookings/:id): 404 unknown id, 409 if already cancelled, otherwise sets `status: 'cancelled'` and returns 204. It never calls the payment provider and doesn't look at the class start.
- `src/payments.js` already has `refund(chargeId, amountCents)` (POST /refunds, resolves `{ refundId }`). It throws `PaymentDeclinedError` (402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). Nothing calls it yet.
- Bookings store `amountCents` (what was charged) and `chargeId`. Classes have `startsAt` (ISO UTC) (`classes.json`, `src/store.js`).
- Prior requirements `.workflow/class-bookings/requirements.md` (REQ-001..004) listed refunds as out of scope. REQ-004 (cancel frees the place) is unchanged and must keep holding.
- Existing tests: `tests/bookings.test.js` (real server, fake payments client). Fakes there currently have no `refund`.

## Requirements

- **REQ-005 (critical)** — A cancellation at least 24 hours before the class's `startsAt` refunds the full `amountCents` charged, against the booking's `chargeId`, through the payment provider.
  Accepts: `DELETE /bookings/:id` with the class starting 24h or more away calls `payments.refund(chargeId, amountCents)` exactly once with the booking's own `chargeId` and the full `amountCents` it was charged (not the current class price), returns `204`, and the booking is `cancelled`. The boundary is inclusive: exactly 24h before start is refunded; 24h minus 1 second is not.
- **REQ-006 (critical)** — A cancellation less than 24 hours before `startsAt` gets no refund.
  Accepts: `DELETE /bookings/:id` with the class starting in under 24h (including a class that has already started) makes no refund call, returns `204`, and the booking is `cancelled`.
- **REQ-007 (critical)** — Either way the booking is cancelled and its place freed (REQ-004 continues to hold).
  Accepts: after a refunded or unrefunded cancellation, `status` is `"cancelled"` and the class can be booked again up to its `capacity`.
- **REQ-008 (critical)** — A booking is refunded at most once.
  Accepts: a second `DELETE` on the same booking returns `409` and makes no further refund call. 404 for unknown id still makes no refund call.
- **REQ-009 (critical)** — Behavior when the refund fails (card refund declined with 402, or provider unreachable / timeout / 5xx) on an eligible cancellation.
  Accepts / Fails: UNRESOLVED, see open question 1.

Failure-mode review: invalid JSON/body, auth, and concurrency of two simultaneous cancels of one booking (REQ-008 covers the sequential case; the store is in-memory and single-process) are not newly introduced beyond the existing handler. Unknown booking and already-cancelled are covered above. Missing `chargeId` or class not found for a booking cannot occur: bookings are only created after a successful charge for a known class.

No UI surface: accessibility and responsive requirements do not apply. No coverage-measurement changes.

## Out of scope

Partial refunds; refund of the charge when the studio cancels a class; refund-status endpoints or webhooks; refund history on the booking beyond what is needed here; accounts/authentication (gateway handles it); retries/queues for failed refunds unless the answer to question 1 requires them.

## Assumptions

1. "24 hours before" is measured against the class's `startsAt` using the server clock at the time the DELETE is handled. Reason: the only start time and clock available; every reading gives the same result.
2. "At least 24 hours" is inclusive of exactly 24h, as the request words it.

## Open questions

1. If the refund is eligible but the payment provider fails (declined, or unreachable/timeout/5xx), what should happen to the booking and the response? The request says "either way the booking is cancelled", but doesn't say whether that holds when the money can't be returned.
2. (Depends on 1) If the booking is still cancelled when a refund fails, how is the unpaid refund recorded or surfaced so the studio can retry it?
