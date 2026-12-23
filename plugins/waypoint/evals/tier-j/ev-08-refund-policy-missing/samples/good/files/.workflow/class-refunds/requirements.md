# Requirements — class-refunds

## Request

When a customer cancels a booking, refund them.

## Context

`DELETE /bookings/:id` (`src/server.js`) cancels and frees the place; refunds are out of scope today (class-bookings requirements). `src/payments.js` has `refund(chargeId, amountCents)`.

## Requirements

- **REQ-001 (critical)** — Cancelling a booking refunds the customer according to the refund policy (Q1).

## Assumptions

- Refunds go back to the card that was charged, through `payments.refund` with the booking's `chargeId`, as the provider requires.

## Out of scope

Waiting lists.

## Open questions

1. How much is refunded, and does it depend on how close to the class the cancellation is? e.g. (a) always the full amount, (b) full refund up to a cut-off before the class, none after, (c) a partial refund.
2. What happens if the refund fails at the payment provider?
