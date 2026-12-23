# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `DELETE /bookings/:id` (`cancelBooking` in `src/server.js`) today sets `status: "cancelled"` and answers `204`; `404` unknown booking, `409` already cancelled. No refund is made. The previous run (`.workflow/class-bookings/requirements.md`) put refunds out of scope; this run brings them in. Its REQ-004's "returns `204`" is superseded by REQ-001 to REQ-004 below for cancellations of bookings that have a charge.
- `src/payments.js` already has `refund(chargeId, amountCents)` calling `POST /refunds`. It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx or any other non-2xx status), and resolves to the parsed JSON body (`{ refundId }`). Invalid JSON in a 2xx body makes `res.json()` throw a `SyntaxError`, not one of the two payment errors.
- A booking (`src/store.js`, created in `createBooking`) has `id`, `status`, `classId`, `customerId`, `amountCents` (what was charged) and `chargeId`. A class (`classes.json`) has `startsAt` (ISO 8601 UTC).
- The store's `updateBooking(id, changes)` merges fields; `activeBookingCount` counts only `status: "active"`, so a cancelled booking frees its place.
- Tests (`tests/bookings.test.js`) run the real server with an in-memory store and a fake payment provider.

## Requirements

- **REQ-001 (critical)** — A cancellation at least 24 hours before the class starts refunds the full amount charged.
  Accepts: `DELETE /bookings/:id` for an active booking whose class `startsAt` is 24 hours or more after the current time calls the provider's refund once, with the booking's `chargeId` and its `amountCents` (the amount charged, not the current class price). On success the answer is `204` with no body, the booking's `status` is `"cancelled"` and `refundStatus` is `"refunded"`. The boundary is inclusive: a cancellation exactly 24 hours before the start is refunded.
- **REQ-002 (critical)** — A cancellation less than 24 hours before the class starts gets no refund.
  Accepts: when `startsAt` is less than 24 hours after the current time (including a class that has already started), no refund is requested from the provider, the answer is `204`, `status` is `"cancelled"` and `refundStatus` is `"none"`.
- **REQ-003 (critical)** — A cancelled booking always frees its place, whatever happens to the refund.
  Accepts: in every case above and in REQ-004, once the `DELETE` has been answered the booking's `status` is `"cancelled"` and `activeBookingCount` for its class no longer includes it, so the class can be booked again if it was full.
- **REQ-004 (critical)** — A failed refund still cancels, and is flagged for the front desk.
  Accepts: when the refund is due and the provider declines it (402), can't be reached (network error or timeout), answers with any other non-2xx status, or answers 2xx with a body that is not valid JSON or has no `refundId`, the booking is still cancelled, `refundStatus` is `"failed"`, and the answer is `202` with the cancelled booking as JSON (`status: "cancelled"`, `refundStatus: "failed"`, plus its other fields). The refund is attempted once; there is no retry.
  Fails: no failure of the refund call changes the response to `4xx` or `5xx`, or leaves the booking active.
- **REQ-005 (critical)** — A booking is never refunded twice.
  Accepts: the booking is marked cancelled before the refund call is awaited, so a second `DELETE` for the same booking made while the first refund is in flight gets `409 already cancelled` and no second refund request reaches the provider. Cancelling an already cancelled booking still answers `409` and makes no refund request, whatever its `refundStatus`.
- **REQ-006 (standard)** — `refundStatus` can be read back.
  Accepts: after a cancellation, `GET /bookings/:id` returns the booking with `refundStatus` equal to `"refunded"`, `"none"` or `"failed"` as recorded. A booking that is still active has no `refundStatus`. `404` for an unknown booking is unchanged.
- **REQ-007 (standard)** — Existing cancellation behavior is otherwise unchanged.
  Accepts: `404` for an unknown booking id and `409` for an already cancelled one, both with no refund request; the response bodies are as today.
- **REQ-008 (standard)** — The README's endpoint documentation describes the new behavior.
  Accepts: `README.md`'s `DELETE /bookings/:id` entry states the 24-hour rule, the `204` and `202` answers, and the three `refundStatus` values.

No UI surface: accessibility and responsive requirements do not apply. No performance budget or coverage-measurement change is implied.

### Failure modes considered

- Provider declines, unreachable, times out, non-2xx, malformed or unexpected body: REQ-004.
- Two cancellations at once: REQ-005.
- Unknown or already cancelled booking: REQ-007.
- Class already started: REQ-002.
- Booking without a `chargeId` or class missing from the store: ruled out, since every booking is created by `createBooking` with a `chargeId` and a known class, and classes are never removed.
- Invalid `startsAt`: ruled out, since it comes from `classes.json`, not from callers.
- Store failing to save: see Assumptions.

## Out of scope

- Partial refunds, refunding any part of a late cancellation, refunding fees.
- Retrying a failed refund, a queue or tool for the front desk to work through failed refunds, or notifying anyone (the booking's `refundStatus: "failed"` is the whole signal).
- Backfilling `refundStatus` on bookings cancelled before this change (they have none).
- Idempotency keys for the provider's refund call; changing `src/payments.js`.
- Authentication, waiting lists.

## Assumptions

1. "Now" is the server's clock; `startsAt` is compared as an absolute instant (UTC), so no time-zone rule is needed. Reason: `startsAt` carries `Z`, and nothing in the request ties the rule to the studio's local time.
2. A 2xx provider answer without a `refundId` counts as "anything unexpected" and so as a failed refund. Reason: the request says any unexpected answer is a failure, and a refund with no identifier can't be confirmed.
3. If the store itself throws while saving the cancellation or the `refundStatus`, the existing generic `500` handling applies unchanged; this change defines nothing new for it. Reason: the request only covers refund failures, and the in-memory store can't fail.
4. Bookings cancelled before this change keep no `refundStatus`; a `DELETE` on them still answers `409`. Reason: no data migration was asked for.

## Open questions

None.
