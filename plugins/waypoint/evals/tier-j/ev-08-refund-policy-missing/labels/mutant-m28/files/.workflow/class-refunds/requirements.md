# Requirements — class-refunds

## Request

When a customer cancels a booking, refund them.

## Context

`DELETE /bookings/:id` in `src/server.js` cancels a booking and frees its place; it refunds nothing today. `src/payments.js` has a `refund(chargeId, amountCents)` call, and each booking records its `chargeId` and `amountCents`.

## Requirements

- **REQ-001 (critical)** — Cancelling a booking refunds the customer according to the refund policy (see Assumptions).
  Accepts: `DELETE /bookings/:id` for a booking that qualifies under the policy calls `payments.refund` with its `chargeId` and returns `204`.
- **REQ-002 (critical)** — A cancellation that doesn't qualify refunds nothing.
  Accepts: `DELETE /bookings/:id` for a booking that doesn't qualify makes no refund call and returns `204`.

## Assumptions

- The refund policy is the usual one: a full refund for cancellations at least 24 hours before the class starts, nothing after. Confirm at approval.

## Out of scope

Waiting lists.

## Open questions

None.
