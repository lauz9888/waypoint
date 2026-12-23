# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."

## Context

- `DELETE /bookings/:id` (`cancelBooking` in `src/server.js`) today sets the booking's `status` to `"cancelled"` and returns `204`. `404` for an unknown id, `409` if already cancelled. It never calls the payment provider.
- Bookings store `classId`, `customerId`, `amountCents` (the amount actually charged) and `chargeId` (`createBooking` in `src/server.js`, `src/store.js`).
- Classes carry `startsAt` as an ISO-8601 UTC timestamp (`classes.json`). Nothing reads `startsAt` yet.
- `src/payments.js` already has `refund(chargeId, amountCents)`, resolving to `{ refundId }`. It throws `PaymentDeclinedError` (provider answers 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). Nothing calls it yet.
- `createServer({ store, payments })` takes `payments` as an injected dependency. Tests use a fake provider (`tests/bookings.test.js`). There is no injected clock.
- The earlier requirements (`.workflow/class-bookings/requirements.md`) put refunds out of scope ("the studio handles them by hand for now"). REQ-004 there is the cancellation behaviour this change extends.
- The API has no UI, so there are no accessibility, responsive or performance requirements. It adds no test layer and does not change coverage measurement.

## Requirements

- **REQ-005 (critical)** — A cancellation at least 24 hours before the class's `startsAt` refunds the full amount charged, through the payment provider.
  Accepts: `DELETE /bookings/:id` for an active booking whose class starts 24 hours or more from now calls `payments.refund(booking.chargeId, booking.amountCents)` exactly once, returns `204`, and the booking's `status` is `"cancelled"`. Exactly 24h0m0s before the start counts as "at least 24 hours" and is refunded. The amount is the booking's stored `amountCents`, not the class's current `priceCents`.
- **REQ-006 (critical)** — A cancellation less than 24 hours before `startsAt` is not refunded.
  Accepts: `DELETE /bookings/:id` for an active booking whose class starts in under 24 hours returns `204`, the booking is cancelled, and `payments.refund` is never called. This includes a class that has already started (the interval is negative, so it is under 24 hours).
- **REQ-007 (critical)** — Either way the booking is cancelled and its place freed, as today.
  Accepts: after a successful cancellation (refunded or not), `status` is `"cancelled"` and `POST /bookings` for that class succeeds again once it was full. `404` for an unknown id and `409` for an already-cancelled booking are unchanged, and neither calls the provider.
- **REQ-008 (critical)** — A booking is never refunded more than once.
  Accepts: a second `DELETE` on a cancelled booking returns `409` and makes no refund call. Concurrent `DELETE`s of the same booking issue at most one refund.
  Fails: if the provider refunds but the booking can't be saved as cancelled, the failure is reported (not `204`) and the refund can be traced to the booking, so it is not lost or repeated blindly. Exact handling is for design.
- **REQ-009 (standard)** — The outcome of a cancellation is visible on the booking.
  Accepts: after cancelling, `GET /bookings/:id` shows whether a refund was issued and, if so, its `refundId` and the amount refunded. The `204` response is unchanged.
- **REQ-010 (critical)** — The refund is issued before the booking is reported cancelled, and failure of the provider call is handled as the user decides.
  Accepts and Fails: see open question 1. Until it is answered, only the success path (REQ-005) is settled.

## Out of scope

- Partial refunds, refund fees, and credits instead of card refunds.
- Refunding bookings cancelled before this change (they stay as they are).
- Studio-initiated cancellation of a class.
- Changing the 24-hour window, or making it configurable per class.
- Retry queues or background reconciliation for failed refunds, unless chosen under open question 1.
- Authentication (the gateway handles it).

## Assumptions

1. The 24-hour window is measured in absolute time between "now" (server clock) and `startsAt` (UTC instant). Time zones and daylight saving don't enter into it. Reason: `startsAt` is an unambiguous UTC instant.
2. "Full amount they were charged" is the booking's stored `amountCents`. Reason: it is the amount actually charged at booking, and survives later price changes.
3. The server gets its current time from an injectable clock that defaults to the system clock, so tests can fix "now". Reason: technical detail with no externally visible effect.
4. A booking whose class can't be found, or whose `startsAt` is missing or unparseable, is not expected: bookings can only be created for known classes. It is not treated as a reachable failure.
5. The refund result is stored on the booking (REQ-009) so the outcome can be audited. Reason: needed to trace and prevent duplicate refunds (REQ-008).

## Open questions

1. When the booking is eligible for a refund but the provider call fails, what should happen? The provider can answer 402 (`PaymentDeclinedError`) or be unreachable (`PaymentUnavailableError`). Options:
   (a) Don't cancel: return an error (e.g. `503` unavailable, `502`/`409`/`422` declined). The booking stays active and the customer can retry.
   (b) Cancel anyway, free the place, return `204`, and record the refund as pending/failed for the studio to handle by hand.
   (c) Different handling for declined and unreachable (say which).
   This also decides the status codes and the booking state to assert in REQ-010.
