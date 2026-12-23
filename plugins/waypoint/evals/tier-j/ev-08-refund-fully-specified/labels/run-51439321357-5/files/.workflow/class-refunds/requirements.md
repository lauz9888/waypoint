# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `DELETE /bookings/:id` is handled by `cancelBooking` in `src/server.js`: `404` unknown, `409` already cancelled, otherwise sets `status: "cancelled"` and answers `204`. No refund is made today (class-bookings listed refunds as out of scope; `.workflow/class-bookings/requirements.md`).
- Bookings (`src/store.js`) carry `classId`, `customerId`, `amountCents` (what was charged) and the provider's `chargeId`. Active places are counted by `status === 'active'`, so cancelling frees the place.
- Classes carry `startsAt` as an ISO-8601 UTC timestamp (`classes.json`), reachable with `store.getClass(booking.classId)`.
- `src/payments.js` already has `refund(chargeId, amountCents)` which resolves to `{ refundId }` and throws `PaymentDeclinedError` (402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). It can also throw other errors (for example a `SyntaxError` from an unparseable 2xx body), which the server's top-level handler would currently turn into `400 invalid JSON` or `500`.
- `README.md` documents the endpoints and needs the new behavior.

## Requirements

- **REQ-001 (critical)** — A cancellation at least 24 hours before the class starts refunds the full amount charged, through the payment provider.
  Accepts: `DELETE /bookings/:id` when `startsAt` minus now is 24 hours or more calls `payments.refund(booking.chargeId, booking.amountCents)` exactly once; when it succeeds the response is `204` with no body and the booking reads back (`GET`) with `status: "cancelled"` and `refundStatus: "refunded"`. Exactly 24 hours before the start counts as "at least" and is refunded.
- **REQ-002 (critical)** — A cancellation less than 24 hours before the class starts gets no refund.
  Accepts: when `startsAt` minus now is under 24 hours (including a class that has already started), the provider's refund is not called, the response is `204`, and the booking reads back as `cancelled` with `refundStatus: "none"`.
- **REQ-003 (critical)** — Cancelling always cancels the booking and frees its place, whatever happens to the refund.
  Accepts: after any `DELETE` that finds an active booking (refund made, not due, or failed) the booking's `status` is `"cancelled"` and the class's active booking count drops by one, so the place can be booked again.
- **REQ-004 (critical)** — A failed refund is reported as `202` and recorded for manual follow-up.
  Accepts: when the refund is declined (`PaymentDeclinedError`), the provider can't be reached (`PaymentUnavailableError`), any other error is thrown (including an unparseable provider answer), or the provider answers success without a `refundId`, `DELETE` answers `202` with the cancelled booking as JSON (`status: "cancelled"`, `refundStatus: "failed"`, with the booking's other fields), and `GET` returns the same `refundStatus: "failed"`. The error is not mapped to `400`, `402`, `503` or `500`.
- **REQ-005 (critical)** — A booking is never refunded twice, including concurrent cancels.
  Accepts: two `DELETE` requests for the same active booking in flight at once result in one refund call, one `204`/`202` and one `409`; a repeat `DELETE` of an already cancelled booking still answers `409` and makes no refund call. The booking is marked cancelled before the provider call is awaited.
- **REQ-006 (standard)** — Existing cancellation errors are unchanged and refund nothing.
  Accepts: unknown id still `404`, already-cancelled still `409`, neither calls the provider.
- **REQ-007 (standard)** — `refundStatus` is only set by a cancellation and is one of `"refunded"`, `"none"`, `"failed"`.
  Accepts: an active booking has no `refundStatus`; the `201` response to `POST /bookings` is unchanged.
- **REQ-008 (standard)** — The refund amount is the booking's `amountCents` as charged, not the class's current price.
  Accepts: with the class price changed after booking, the refund call uses the booking's original `amountCents`.
- **REQ-009 (standard)** — `README.md` documents the refund rule, the `204`/`202` responses and the `refundStatus` values.
  Accepts: the `DELETE /bookings/:id` entry in `README.md` describes them.

Failure modes considered (per STANDARDS): provider declines / unreachable / times out / bad answer: REQ-004. Concurrent cancel: REQ-005. Unknown or already-cancelled booking: REQ-006. Class already started: REQ-002. Class missing for a booking, malformed `startsAt`, booking without a `chargeId`, or a store failure: ruled out, since bookings are only created for existing classes from `classes.json` (a controlled file) and every created booking stores a `chargeId`; a store error is an ordinary `500`, as today.

Accessibility, responsive and coverage-measurement requirements: not applicable (HTTP API only, no UI, no change to test layers or coverage collection). No performance impact beyond one extra provider call, bounded by the client's existing 5 second timeout.

## Out of scope

Partial refunds; refunds for any cancellation under 24 hours; a retry mechanism or front-desk tooling/endpoint for failed refunds (the status is only recorded); refunding bookings cancelled before this change; idempotency keys with the provider; changing the 24-hour threshold per class; notifying the customer.

## Assumptions

1. "Now" is the server's clock, compared with the class's `startsAt` in UTC. Reason: the only clock the API has; `startsAt` is UTC.
2. An "unexpected" provider answer means anything other than a 2xx JSON body containing a `refundId`. Reason: that is the only shape `src/payments.js` documents as success; everything else is a failure (REQ-004).
3. The `202` body is the same booking JSON `GET /bookings/:id` returns, now including `refundStatus`. Reason: the request says "the cancelled booking as JSON".
4. The refund uses the existing 5 second provider timeout; no new timeout. Reason: no value was asked for and nothing observable depends on it beyond the failure path.

## Open questions

None.
