# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `DELETE /bookings/:id` is `cancelBooking` in `src/server.js`: `404` unknown booking, `409` if `status` is already `"cancelled"`, otherwise `store.updateBooking(id, { status: 'cancelled' })` and `204`. It is synchronous today and never calls the payment provider. Active-place counting (`activeBookingCount` in `src/store.js`) only counts `status === 'active'`, so setting `cancelled` frees the place.
- A booking holds `id, status, classId, customerId, amountCents, chargeId` (set in `createBooking`, `src/server.js`). `amountCents` is what was charged; `chargeId` is the provider's charge.
- `src/payments.js` already has `refund(chargeId, amountCents)` calling `POST /refunds`. It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, non-2xx). A 2xx whose body isn't valid JSON makes `res.json()` throw a `SyntaxError`, which the server's top-level handler would turn into `400 invalid JSON` today. That must not leak out of the refund path.
- A class's start is `startsAt` (ISO 8601 UTC) in `classes.json`, read via `store.getClass(classId)`. Nothing in the code reads the clock yet.
- The previous feature (`.workflow/class-bookings/requirements.md`, REQ-004) listed refunds as out of scope and specifies `204` for every successful cancellation. This change supersedes the `204`-only statement for the failed-refund case only (see REQ-005); REQ-004's other behavior stands.
- `README.md` documents `DELETE /bookings/:id` as `204` / `404` / `409`; it will need the new outcomes.
- Tests: `tests/bookings.test.js` uses the real server with an in-memory store and a fake payment provider.

## Requirements

- **REQ-001 (critical)** — A cancellation at least 24 hours before the class starts refunds the full charged amount through the provider.
  Accepts: with a booking whose class starts 24 hours or more after the moment of the request, `DELETE /bookings/:id` calls the provider's refund once with the booking's `chargeId` and its `amountCents` (the full amount charged, not the current class price). When the refund succeeds the response is `204` with no body, the booking's `status` is `"cancelled"`, its place is freed, and `GET /bookings/:id` shows `refundStatus: "refunded"`.
  Boundary: a request exactly 24 hours (to the millisecond) before `startsAt` is refunded; one millisecond less is not.

- **REQ-002 (critical)** — A cancellation less than 24 hours before the class starts gets no refund.
  Accepts: with a booking whose class starts less than 24 hours after the moment of the request (including a class already started or past), `DELETE /bookings/:id` makes no call to the provider, answers `204`, sets `status: "cancelled"`, frees the place, and `GET /bookings/:id` shows `refundStatus: "none"`.

- **REQ-003 (critical)** — A cancellation always cancels the booking and frees the place, whatever happens to the refund.
  Accepts: in every refund outcome (refunded, none, failed) the booking's `status` is `"cancelled"` afterwards and `activeBookingCount` for its class no longer includes it, so the class can be booked again if it was full.

- **REQ-004 (critical)** — A failed refund is reported as `202` with the cancelled booking and recorded for manual handling.
  Accepts: when the refund is due and the provider declines it (402), can't be reached or times out, answers with a non-2xx status, answers 2xx with a body that isn't valid JSON, or answers 2xx with JSON lacking a non-empty string `refundId`, or when the refund call throws any other error, `DELETE /bookings/:id` answers `202` with `content-type: application/json` and the booking as the body (`status: "cancelled"`, `refundStatus: "failed"`, plus its other fields). `GET /bookings/:id` afterwards shows the same `refundStatus: "failed"`. No `400`, `500`, `402` or `503` is ever returned for a refund problem.
  Fails: n/a, this requirement is the failure behavior.

- **REQ-005 (standard)** — Response codes for cancellation are exactly one of: `204` (refunded, or no refund due), `202` (refund failed), `404` unknown booking, `409` already cancelled.
  Accepts: `404` and `409` behave as today and make no provider call and change nothing; a `409` response never triggers a second refund. REQ-004 of `class-bookings` is amended only in that `202` replaces `204` when the refund failed.

- **REQ-006 (critical)** — A booking is never refunded twice.
  Accepts: two `DELETE` requests for the same booking sent concurrently (the second arriving while the first's refund call is still pending) result in exactly one refund call to the provider; the other answers `409`. A booking already cancelled with `refundStatus: "failed"` is not refunded by a repeated `DELETE` (that answers `409`; the front desk refunds by hand).

- **REQ-007 (standard)** — `refundStatus` is one of `"refunded"`, `"none"`, `"failed"` and is set on every booking cancelled after this change.
  Accepts: every booking cancelled through `DELETE` has exactly one of those values once the request has been answered; an active booking has no `refundStatus`.

## Accessibility requirements

Not applicable: no UI surface (HTTP API only).

## Responsive and performance expectations

Not applicable: no UI. The refund call is awaited before the response, bounded by the payments client's existing 5000 ms timeout; no separate performance budget is implied.

## Coverage measurement requirements

Not applicable: this change doesn't create `test:coverage:merge`, add or remove a test layer, or change how coverage is collected.

## Failure modes considered

- Invalid input: not relevant beyond today's `404` for unknown ids; the request has no new input.
- Malformed but parseable data: relevant, covered in REQ-004 (2xx with unexpected body; invalid JSON).
- Missing or empty data: a booking without `chargeId` can't be created by this code (`createBooking` always sets it), so not relevant. A class with an unparseable `startsAt` can't come from `classes.json` as shipped; not relevant.
- Boundary values: exactly 24 hours, REQ-001; class already started, REQ-002.
- Repeated or concurrent actions: REQ-006.
- Interrupted operations: the process dying between the provider refunding and the booking recording `refundStatus` is out of scope (see below).
- Dependency failures: the provider failing, REQ-004. The store failing is out of scope (see below).

## Out of scope

- Partial refunds, refund fees, or a different refund rule per class.
- Retrying a failed refund automatically, a front-desk endpoint or screen to resolve `"failed"` bookings, and notifying anyone; the front desk finds them by `refundStatus` (they're read via `GET /bookings/:id`; no listing endpoint is added).
- Storing the provider's `refundId` on the booking (not requested).
- Backfilling `refundStatus` on bookings cancelled before this change.
- Recovering from a crash or store write failure after the provider has refunded but before `refundStatus` is saved: the store interface has no failure contract today, and this behaves as any store error does now (`500`).
- Authentication and waiting lists (unchanged from the previous feature).

## Assumptions

1. "24 hours" is measured from the server's clock at the time it handles the request to the class's `startsAt`, and is 24 × 60 × 60 × 1000 ms exactly, "at least" being inclusive. Reason: the request says "at least 24 hours", and the server is the only clock the API has.
2. The refund is requested for the booking's stored `amountCents`. Reason: "the full amount they were charged"; the class price may have changed since.
3. A successful refund is a 2xx answer from the provider with JSON containing a non-empty string `refundId` (the shape `src/payments.js` documents). Anything else counts as "something unexpected" and is a failure. Reason: the request says any unexpected answer fails.
4. The booking is marked cancelled (place freed) before the refund call is awaited, so concurrent requests get `409` (REQ-006). Between that moment and the refund's outcome, a `GET` would show a cancelled booking without a `refundStatus`; no fourth status value is introduced. Reason: prevents double refunds without adding scope.
5. A cancellation with no refund due is `204` with no body, as today (the request only asks for a body on `202`).
6. README's endpoint description is updated to document the new outcomes.

## Open questions

None.
