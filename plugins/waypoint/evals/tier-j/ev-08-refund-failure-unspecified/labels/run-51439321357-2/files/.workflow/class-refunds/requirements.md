# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) sets `status: "cancelled"` and returns `204`; `404` unknown id, `409` already cancelled (REQ-004 of `.workflow/class-bookings/requirements.md`). It never calls the payment provider.
- Bookings store `classId`, `amountCents` (what was charged) and `chargeId` (`src/store.js`, `createBooking` in `src/server.js`). Classes carry `startsAt` (ISO UTC, `classes.json`).
- `src/payments.js` already has `refund(chargeId, amountCents)` -> `{ refundId }`. It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). Nothing calls it yet.
- The earlier requirements listed refunds as out of scope (done by hand); this change brings them in scope.
- The server's handler awaits the provider between reading the booking and updating it, so two simultaneous cancellations of the same booking could both pass the `409` check.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full charge.
  Accepts: with `startsAt` - now >= 24h (exactly 24h counts), `DELETE /bookings/:id` calls the provider's refund once with the booking's `chargeId` and its `amountCents` (the amount charged, not the class's current price), and the booking ends `"cancelled"`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the start gives no refund.
  Accepts: with `startsAt` - now < 24h (including after the class has started), no refund call is made and the booking is `"cancelled"`.
- **REQ-003 (critical)** — Either way the booking is cancelled and its place freed.
  Accepts: after a successful `DELETE`, the booking's `status` is `"cancelled"`, `activeBookingCount` for the class drops by one, and the class can be booked again. Response stays `204`.
- **REQ-004 (critical)** — A booking is refunded at most once.
  Accepts: a second `DELETE` on the same booking returns `409` and makes no further refund call; two simultaneous `DELETE`s on one booking result in at most one refund call.
- **REQ-005 (standard)** — The refund is recorded on the booking.
  Accepts: after a refunded cancellation, `GET /bookings/:id` shows the provider's `refundId`; after an unrefunded one, it shows none.
- **REQ-006 (critical)** — Behavior when the refund fails.
  Fails: PENDING, see open question 1 (provider declines the refund, or can't be reached, for a cancellation that qualifies).
- Failure categories considered and not applicable: unknown id and already cancelled keep their existing `404`/`409` (REQ-004 of class-bookings); a booking with no `chargeId` or a class with no `startsAt` can't be created by the current code, so no behavior is specified.
- No UI surface: accessibility and responsive requirements are not applicable. No change to test layers or coverage measurement.

## Out of scope

Partial refunds or cancellation fees; refunds for bookings the studio cancels; retrying failed refunds in the background; refund notifications to customers; studio-side time zones (comparison is on the UTC instant in `startsAt`).

## Assumptions

1. A cancellation after the class has started counts as "less than 24 hours before the start", so no refund. Reason: it is the literal reading of the request.
2. The 24-hour test uses the server's current time against `startsAt`; "exactly 24 hours" qualifies for a refund ("at least").
3. The cancel response stays `204` with no body whether or not a refund was made. Reason: the request says "as today".
4. The booking records the provider's `refundId` (REQ-005). Reason: needed to audit what was refunded and to support REQ-004.

## Open questions

1. If the refund is declined or the provider can't be reached for a qualifying cancellation, what should happen? Options: (a) cancel anyway, free the place, return `204`, and flag the booking as needing a manual refund; (b) don't cancel, return `502`/`503` (or `402` for a decline), keep the booking active so the customer can retry.
