# Requirements — class-refunds

## Request

Refund customers who cancel a booking (see the change request).

## Context

`DELETE /bookings/:id` in `src/server.js` cancels a booking and frees its place; it refunds nothing today. `src/payments.js` has a `refund(chargeId, amountCents)` call, and each booking records its `chargeId` and `amountCents`.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full amount charged.
  Accepts: `DELETE /bookings/:id` 24 hours or more before `startsAt` returns `204`, refunds `amountCents` against the booking's `chargeId`, and cancels the booking.
  Fails: if the provider declines the refund or can't be reached, the refund is retried three times; if it still fails, the booking stays active and the response is `502`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the class starts refunds nothing.
  Accepts: `DELETE /bookings/:id` less than 24 hours before `startsAt` returns `204`, makes no refund, and cancels the booking.

## Out of scope

Waiting lists; partial refunds for class changes.

## Open questions

None.
