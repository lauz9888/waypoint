# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `src/server.js` `cancelBooking` handles `DELETE /bookings/:id`: `404` unknown id, `409` if already cancelled, otherwise sets `status: "cancelled"` and answers `204`. No refund happens today (the earlier `class-bookings` requirements listed refunds as out of scope).
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, resolves to `{ refundId }`). It throws `PaymentDeclinedError` on HTTP 402 and `PaymentUnavailableError` on unreachable, timeout or 5xx. Other failures can still escape it (e.g. a 2xx with an unparseable body makes `res.json()` reject; a non-402 4xx is `PaymentUnavailableError`).
- Bookings (`src/store.js`) carry `classId`, `customerId`, `amountCents` (what was charged) and `chargeId`. Classes (`classes.json`) carry `startsAt` as an ISO UTC timestamp. The store's `updateBooking` can add fields.
- There is no clock abstraction in the code today; `src/main.js` wires `createServer({ store, payments })`.

## Requirements

- **REQ-001 (critical)** — A cancellation made at least 24 hours before the class's `startsAt` refunds the full charged amount through the payment provider.
  Accepts: `DELETE /bookings/:id` with `startsAt - now >= 24h` (exactly 24h included) calls `payments.refund(booking.chargeId, booking.amountCents)` once; on success it returns `204` with no body, the booking's `status` is `"cancelled"` and `refundStatus` is `"refunded"`.
- **REQ-002 (critical)** — A cancellation made less than 24 hours before `startsAt` gets no refund.
  Accepts: with `startsAt - now < 24h` (including a class that has already started), no refund call is made, the response is `204`, `status` is `"cancelled"` and `refundStatus` is `"none"`.
- **REQ-003 (critical)** — Cancelling always cancels the booking and frees its place, whatever the refund outcome.
  Accepts: after any successful-routing `DELETE` (`204` or `202`), `GET /bookings/:id` shows `status: "cancelled"` and the class can be booked again up to its capacity.
- **REQ-004 (critical)** — A failed refund does not undo the cancellation and is flagged for the front desk.
  Accepts: if `payments.refund` rejects for any reason (`PaymentDeclinedError`, `PaymentUnavailableError`, or any other error), the response is `202` with the cancelled booking as JSON (including `id`, `status: "cancelled"`, `refundStatus: "failed"`, `amountCents`, `chargeId`), and `GET /bookings/:id` afterwards shows `refundStatus: "failed"`.
  Fails: none of these outcomes produces `402`, `503` or `500` from the cancel call.
- **REQ-005 (standard)** — `refundStatus` is visible on the booking.
  Accepts: `GET /bookings/:id` for a cancelled booking returns `refundStatus` as one of `"refunded"`, `"failed"`, `"none"`. The `202` body is the booking as the store holds it after the update.
- **REQ-006 (critical)** — A booking is never refunded twice.
  Accepts: a second `DELETE` of a booking that is cancelled, or whose cancellation is in progress (refund call still pending), returns `409 {error: "already cancelled"}` and makes no refund call. Two concurrent `DELETE`s of the same booking result in at most one `payments.refund` call.
- **REQ-007 (standard)** — Existing cancel behaviour for the error paths is unchanged.
  Accepts: unknown id returns `404`; already-cancelled returns `409`; neither calls the payment provider.
- **REQ-008 (standard)** — Bookings stay unchanged apart from the new field.
  Accepts: active bookings have no `refundStatus` (or it is absent); `POST /bookings` responses are as before.

Failure modes considered: refund provider declines / unreachable / timeout / 5xx / malformed success body (all REQ-004); duplicate or concurrent cancel (REQ-006); unknown or already-cancelled booking (REQ-007). Not relevant: booking whose class is missing from the store (a booking can only be created for an existing class; classes are not removed); a booking with no `chargeId` (every booking is created after a successful charge); invalid request body (`DELETE` takes none).

No UI surface, so no accessibility or responsive requirements. No coverage-measurement changes. No performance concerns implied.

## Out of scope

- Partial refunds or cancellation fees; refunding to anything other than the original charge.
- Retrying failed refunds, a front-desk screen or endpoint to list/resolve `failed` refunds, or any way to change `refundStatus` afterwards (the front desk works from the stored booking).
- Notifying the customer; changing the 24-hour threshold per class.
- Refund idempotency keys with the provider (the provider client sends none today).

## Assumptions

1. "Now" is the server's clock (UTC instant) compared with `startsAt`; the server gets an injectable clock so tests can fix the time. Reason: no clock exists yet and every plausible reading uses current time.
2. Exactly 24 hours before start counts as "at least 24 hours" (refund due), following the request's wording.
3. The refund amount is the booking's recorded `amountCents` (what was charged), not the class's current price, so later price changes don't matter.
4. The booking is marked cancelled before the refund call is awaited (so the place is freed and a concurrent cancel gets `409`); `refundStatus` is written once the refund outcome is known. Reason: needed to satisfy REQ-006; no user-visible difference otherwise.
5. A `202` body is the full booking JSON in the same shape `GET /bookings/:id` returns.
6. A refund that errors after the provider actually processed it (e.g. timeout) is recorded as `failed`; the front desk checks with the provider. Reason: the request defines every failure, including unexpected answers, as `failed`.

## Open questions

None.
