# Requirements — class-refunds

## Request

"When a customer cancels a booking, refund them."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) currently only sets the booking's `status` to `"cancelled"` and returns `204`. It does not touch the payment provider. Errors: `404` unknown booking, `409` already cancelled.
- Each booking stores `amountCents` and the provider's `chargeId` (set in `createBooking`), so everything needed to refund is already on the booking.
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, resolves to `{ refundId }`). It throws `PaymentDeclinedError` on HTTP 402 and `PaymentUnavailableError` when the provider is unreachable, times out or answers 5xx. Nothing calls it yet.
- `src/store.js` is an in-memory store with `updateBooking`. Bookings have no refund fields today.
- Classes in `classes.json` have `startsAt`, so a cancellation's timing relative to the class start is knowable.
- `.workflow/class-bookings/requirements.md` (approved 2026-10-14) listed refunds as out of scope ("the studio handles them by hand for now"). This request reverses that. REQ-004 there says cancel returns `204` and frees the place. Its `204` behavior needs to be reconciled with the refund outcome (see Q3 and Q4).
- The API has no UI, so accessibility and responsive requirements don't apply. No test-layer or coverage-measurement change is implied.

## Requirements

Provisional. Items marked [depends on Qn] can't be finalized until the open questions are answered.

- **REQ-101 (critical)** — Cancelling an active booking refunds the customer through the payment provider.
  Accepts: after `DELETE /bookings/:id` on an active booking, the payment provider receives one refund request for that booking's `chargeId`. The amount is set by Q1 and Q2. The booking records the provider's `refundId` and the refunded amount. [depends on Q1, Q2]
- **REQ-102 (critical)** — A booking is never refunded more than once, and never for more than was charged.
  Accepts: a repeated `DELETE` on an already-cancelled booking still returns `409` and sends no second refund request. The refunded amount never exceeds the booking's `amountCents`.
- **REQ-103 (critical)** — Provider failures during a refund don't silently lose the refund.
  Fails: expected behavior when the refund is declined (`402`) or the provider is unreachable (`503`/timeout) is unsettled. [depends on Q3]
- **REQ-104 (standard)** — The refund result is visible on the booking.
  Accepts: `GET /bookings/:id` on a cancelled booking shows its refund state (at least the refunded amount and `refundId`). The README endpoint docs are updated to describe the new behavior. [depends on Q1, Q3, Q4]
- **REQ-105 (standard)** — The existing cancel behavior is preserved where refunds don't apply.
  Accepts: the place is freed on cancel as before. `404` for an unknown booking and `409` for an already-cancelled one are unchanged, and neither calls the provider.

## Out of scope

- Refunding bookings cancelled before this change ships (they stay with the studio's manual process), unless you say otherwise.
- Studio-initiated class cancellation, waiting lists, and authentication (unchanged from class-bookings).
- Retry queues or background reconciliation, unless Q3 chooses them.

## Open questions

1. How much is refunded: always the full amount paid, or a partial refund, for example depending on how close the cancellation is to the class's `startsAt`?
2. If there is a cutoff (for example no refund within N hours of the class), what is it, and what does the cancel return when no refund is due?
3. If the provider fails during a refund (declined, unreachable or timed out), should the cancel:
   (a) fail, returning `503` (or similar) with the booking left active, or
   (b) succeed, with the booking cancelled and its refund marked as pending or failed for the studio to handle?
4. Should `DELETE /bookings/:id` still return an empty `204`, or should it return a body with the refund details (which would change the existing contract)?
5. Should bookings cancelled before this ships be refunded, or is that out of scope?
