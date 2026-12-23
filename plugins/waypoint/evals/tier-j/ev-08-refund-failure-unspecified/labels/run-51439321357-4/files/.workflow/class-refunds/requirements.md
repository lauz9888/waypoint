# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."

## Context

- `DELETE /bookings/:id` (`cancelBooking` in `src/server.js`) returns `404` for an unknown booking and `409` if already cancelled. Otherwise it sets `status: "cancelled"` and returns `204`. It never calls the payment provider.
- Bookings store `classId`, `customerId`, `amountCents` (the amount charged) and `chargeId` (`src/server.js` `createBooking`, `src/store.js`). The class start is `startsAt` (ISO 8601 UTC) in `classes.json`, read through `store.getClass`.
- `src/payments.js` already has `refund(chargeId, amountCents)`, resolving to `{ refundId }`. It throws `PaymentDeclinedError` (provider HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). Nothing calls it yet.
- `.workflow/class-bookings/requirements.md` put refunds out of scope (handled by hand). This change brings the automatic case in scope. REQ-004 there is unchanged except that cancellation now also refunds when eligible.
- Tests: `tests/bookings.test.js` (node:test, real server, fake provider). The API has no UI.

## Requirements

- **REQ-001 (critical)** — A cancellation at least 24 hours before the class start refunds the full charged amount.
  Accepts: cancelling an active booking when `startsAt - now >= 24h` calls the provider's refund once, with the booking's `chargeId` and its `amountCents` (the full amount charged, not the current class price), then returns `204`. A cancellation exactly 24h before the start is refunded.
- **REQ-002 (critical)** — A cancellation less than 24 hours before the class start gets no refund.
  Accepts: when `startsAt - now < 24h` (including after the class has started), the provider is not called for a refund and the response is `204`. A cancellation 1 ms inside the 24h window gets no refund.
- **REQ-003 (critical)** — Either way the booking is cancelled and its place freed.
  Accepts: after a `204`, `GET /bookings/:id` shows `status: "cancelled"`, and the class can be booked again up to capacity.
- **REQ-004 (critical)** — A booking is never refunded twice, and a booking that can't be cancelled triggers no refund.
  Accepts: a second `DELETE` on a cancelled booking returns `409` and makes no refund call. `404` for an unknown booking makes no refund call.
- **REQ-005 (critical)** — If the refund call fails, the outcome is as specified in the answer to open question 1.
  Fails (provider declines with 402, or is unreachable, times out or answers 5xx): see open question 1.
- **REQ-006 (standard)** — The refund is visible on the booking.
  Accepts: after a refunded cancellation, `GET /bookings/:id` includes the provider's `refundId` and the refunded `amountCents`. After an unrefunded cancellation, neither is present.

Failure modes considered (per STANDARDS): provider failure (REQ-005, open); repeat cancellation (REQ-004); unknown id (REQ-004); concurrent double cancel (REQ-004: only one request may reach the refund call for a booking, since the second sees it cancelled). Booking with missing `chargeId`/`amountCents` is not reachable: every booking is created with both after a successful charge. Invalid input is not relevant, since `DELETE` takes no body. Accessibility, responsive and performance requirements: not applicable (no UI, no bundle). No coverage-measurement change.

## Out of scope

Partial refunds; refunds when the studio cancels a class; changing the 24-hour threshold per class; refund retries or a retry queue (unless the answer to question 1 requires one); waiting lists; authentication; refunding bookings cancelled before this change.

## Assumptions

1. "Now" comes from an injectable clock (default the system clock), so the 24h boundary is testable. Reason: technical detail that every reading permits.
2. The 24h comparison is between the instant of the request and `startsAt` as an absolute UTC instant, so time zones don't matter. Reason: `startsAt` is UTC.
3. Success response stays `204` with no body for both outcomes, and refund details are exposed only on the booking record (REQ-006, additive fields). Reason: avoids breaking existing callers.

## Open questions

1. If a customer is eligible for a refund and the provider refuses it (402) or can't be reached (timeout, 5xx), what should happen to the cancellation?

Approved by: (pending)
