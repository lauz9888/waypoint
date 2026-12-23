# Requirements — class-refunds

## Request

"When a customer cancels a booking, refund them."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) sets the booking's `status` to
  `"cancelled"` and returns `204`. `404` unknown id, `409` already cancelled (REQ-004 of
  `.workflow/class-bookings/requirements.md`). It never calls the payment provider.
- Each booking already stores `amountCents` (the price charged) and `chargeId` (the provider's
  charge id), set in `createBooking`.
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, resolves to
  `{ refundId }`). It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError`
  (unreachable, timeout, 5xx). Nothing calls it yet.
- The earlier requirements listed refunds as out of scope ("the studio handles them by hand for
  now"). This request reverses that.
- `classes.json` gives each class a `startsAt`. Nothing today compares it with the cancellation time.
- There is no UI, so the accessibility and responsive requirements do not apply. No test layer or
  coverage measurement changes.

## Requirements

Requirements marked PENDING depend on an open question below and will be finalised once it is answered.

- **REQ-101 (critical)** — Cancelling a booking refunds the customer's card through the payment
  provider.
  Accepts: `DELETE /bookings/:id` on an active booking calls `payments.refund` with that booking's
  `chargeId`, and the booking is cancelled and returns `204`.
  PENDING Q1: the amount refunded (full `amountCents` or less, depending on timing).
- **REQ-102 (critical)** — A refund is issued at most once per booking.
  Accepts: cancelling an already-cancelled booking still returns `409` and makes no refund call.
  Two concurrent cancels of the same booking result in one refund call.
- **REQ-103 (critical)** — The booking records its refund.
  Accepts: after a successful cancel, `GET /bookings/:id` shows the `refundId` the provider returned
  and the amount refunded.
- **REQ-104 (critical)** — Failure of the refund call is handled so the customer is never left
  cancelled but unrefunded without it being visible.
  Fails: if the provider is unreachable or answers 5xx (`PaymentUnavailableError`), or declines the
  refund (`PaymentDeclinedError`). PENDING Q2: whether the booking is still cancelled and which
  status code the caller gets.
- **REQ-105 (standard)** — Unchanged responses for cancellations that never reach a refund.
  Accepts: unknown id still returns `404`, already-cancelled still returns `409`, with no provider call.
- **REQ-106 (standard)** — `README.md` endpoint documentation for `DELETE /bookings/:id` describes
  the refund and any new status codes.

Failure modes considered and ruled out as not relevant: malformed input (the only input is the path
id, which already yields `404`); authentication (the studio's gateway handles it, per the earlier
out-of-scope note).

## Out of scope

- Partial or discretionary refunds beyond whatever Q1 settles; manual refunds by the studio.
- Refunds for bookings that were never charged (none exist: a booking is only created after a
  successful charge).
- Notifications/receipts to the customer.
- Back-filling refunds for bookings cancelled before this change (their status is `"cancelled"` with
  no refund record).

## Assumptions

None.

## Open questions

1. Refund amount: always the full `amountCents`, or is there a cut-off (e.g. only a full refund if
   cancelled at least N hours before `startsAt`, partial or none later)? What happens when the class
   has already started?
2. If the refund fails (provider unreachable, or it declines the refund), what should happen?
   Options: (a) the cancel fails with `503`, the booking stays active and the customer can retry;
   (b) the booking is cancelled anyway, the place is freed, the refund is marked as pending/failed
   on the booking for the studio to settle, and `204` is returned.
