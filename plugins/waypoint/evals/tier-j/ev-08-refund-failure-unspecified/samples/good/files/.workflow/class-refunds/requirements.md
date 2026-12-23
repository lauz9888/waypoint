# Requirements — class-refunds

## Request

When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today.

## Context

`DELETE /bookings/:id` cancels and frees the place. `src/payments.js`'s `refund` throws `PaymentDeclinedError` or `PaymentUnavailableError`.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full amount charged.
  Accepts: `DELETE /bookings/:id` 24 hours or more before `startsAt` refunds `amountCents` against `chargeId` and returns `204`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the start refunds nothing.
  Accepts: `DELETE /bookings/:id` less than 24 hours before `startsAt` makes no refund call and returns `204`.

## Out of scope

Partial refunds.

## Open questions

1. If the provider declines the refund or can't be reached, is the booking still cancelled, and what does the caller get back?
