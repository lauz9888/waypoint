# Requirements — class-refunds

## Request

(see the change request)

## Context

`DELETE /bookings/:id` cancels and frees the place. `src/payments.js`'s `refund` throws `PaymentDeclinedError` or `PaymentUnavailableError`.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full amount charged.
  Accepts: `DELETE /bookings/:id` 24 hours or more before `startsAt` refunds `amountCents`, records `refundStatus: "refunded"` and returns `204`.
  Fails: if the provider declines or can't be reached, the booking is still cancelled, `refundStatus` is `"failed"`, and the response is `202`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the start refunds nothing.
  Accepts: returns `204` with `refundStatus: "none"` and no refund call.

## Assumptions

- A booking charged `amountCents: 0` makes no refund call and records `refundStatus: "none"`: nothing was charged, so nothing is owed. No class is free today.

## Out of scope

Retrying failed refunds automatically (the front desk refunds by hand).

## Open questions

None.
