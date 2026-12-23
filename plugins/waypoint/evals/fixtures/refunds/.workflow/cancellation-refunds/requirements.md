# Requirements — cancellation-refunds

Tracking issue: #41

## Request

When a customer cancels a booking, refund them: in full if they cancel at least a day before the
class, half if they cancel on the day, nothing once it has started. A refund that fails mustn't
stop the cancellation, and a customer must never be refunded twice.

## Context

`DELETE /bookings/:id` (`src/server.js`) cancels a booking and frees its place; it refunds
nothing today, and refunds are done by hand. Each booking records the `amountCents` charged and
the provider's `chargeId`. The payment provider's API refunds a charge with `POST /refunds`
(`{ chargeId, amountCents }`), answers `402` when it refuses, and treats a repeated
`Idempotency-Key` header as the same request, returning the original refund. `src/payments.js`
has no refund call yet.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full
  amount charged.
  Accepts: `DELETE /bookings/:id` at 24 hours or more before the class's `startsAt` (exactly 24
  hours counts) refunds the booking's full `amountCents` against its `chargeId`, once; the booking
  then reads back with `refundStatus: "refunded"` and `refundedCents` equal to its `amountCents`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the start refunds half the amount
  charged, rounded down to the cent.
  Accepts: as REQ-001, with half the `amountCents` rounded down: `1500` refunds `750`, `1225`
  refunds `612`.
- **REQ-003 (critical)** — Cancelling at or after the class's start refunds nothing.
  Accepts: no refund is requested; the booking reads back with `refundStatus: "none"` and
  `refundedCents: 0`.
- **REQ-004 (critical)** — A refund that fails doesn't stop the cancellation.
  Fails: if the provider declines the refund, `DELETE` still returns `204`, the booking is
  cancelled and its place freed, and it reads back with `refundStatus: "failed"` and
  `refundedCents: 0`. If the refund fails for any other reason (the provider unreachable, timing
  out or answering with another error), the same, with `refundStatus: "pending"` so staff retry
  it by hand.
- **REQ-005 (critical)** — A booking is never refunded twice.
  Accepts: every refund request sent to the provider carries the header
  `Idempotency-Key: booking-<booking id>`, so a repeated request returns the original refund.

The cancellation itself is unchanged: `204`, `404` for an unknown id, `409` if already cancelled,
and the place is freed.

## Assumptions

- "Before the class starts" is measured against the class's `startsAt` (UTC) and the server's
  clock.

## Out of scope

Retrying pending refunds automatically; partial-day pro-rating; refunds for classes the studio
cancels.

## Open questions

None.

Approved by user on 2026-11-24
