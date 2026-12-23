# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `src/server.js` `cancelBooking`: `DELETE /bookings/:id` returns `404` for an unknown booking, `409` if
  `status` is already `"cancelled"`, otherwise sets `status: "cancelled"` through `store.updateBooking` and
  answers `204`. It never touches the payment provider and doesn't look at the class.
- Bookings (`src/store.js`) hold `id`, `status`, `classId`, `customerId`, `amountCents` (what was charged) and
  `chargeId` (the provider's charge). Active bookings are counted by `status === 'active'`, so cancelling frees the place.
- Classes (`classes.json`, via `store.getClass`) have `startsAt` (ISO 8601 UTC), `capacity`, `priceCents`.
- `src/payments.js` already has `refund(chargeId, amountCents)` posting to `/refunds`, resolving to `{ refundId }`.
  It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, other non-2xx).
  A 2xx with an unparseable body makes `res.json()` throw a `SyntaxError`, which is neither.
- `createBooking` already maps provider errors to responses; nothing in the app calls `refund` yet.
- The earlier run (`.workflow/class-bookings/requirements.md`) put refunds out of scope ("the studio handles them
  by hand"). This change supersedes that for cancellations. Its REQ-004 (`204`, status `"cancelled"`, place freed,
  `404`, `409`) still holds except that the success status can now be `202` (REQ-005).
- No UI: this is an HTTP API only, so no accessibility, responsive or performance requirements apply.

## Requirements

- **REQ-001 (critical)** — A cancellation made at least 24 hours before the class's `startsAt` is refunded in full.
  Accepts: with `startsAt` exactly 24h after the current time, and with it more than 24h after, `DELETE
  /bookings/:id` calls the provider's refund once with the booking's `chargeId` and its `amountCents` (the full
  amount charged, not the class's current price), through `payments.refund`.
  Fails: if the booking's `amountCents` is 0 or the booking has no `chargeId`, the request does not state what
  to do; neither can occur today (every booking is created with a charge), so not relevant.
- **REQ-002 (critical)** — A cancellation made less than 24 hours before `startsAt` gets no refund.
  Accepts: with `startsAt` 24h minus 1 ms (and any shorter time, including a class that has already started)
  after the current time, no call is made to the provider, the booking is cancelled, the answer is `204`.
- **REQ-003 (critical)** — Every successful cancellation records how the refund went, in `refundStatus` on the booking.
  Accepts: after a refund the provider accepted, `refundStatus` is `"refunded"`; after a cancellation with no
  refund due, `"none"`; after a failed refund, `"failed"` (REQ-005). `GET /bookings/:id` returns the stored value.
  Active bookings carry no `refundStatus` (see Assumptions).
- **REQ-004 (critical)** — Whatever happens to the refund, the booking ends up cancelled and its place is freed.
  Accepts: after any outcome in REQ-001, 002 and 005, `status` is `"cancelled"` and the class's active-booking
  count is one lower, so a full class can be booked again.
- **REQ-005 (critical)** — A refund that fails still cancels the booking, but is reported as `202` with `refundStatus: "failed"`.
  Accepts: when the refund call (a) is declined (`PaymentDeclinedError`), (b) can't reach the provider or fails
  (`PaymentUnavailableError`), or (c) returns anything else unexpected (any other thrown error, a 2xx body that
  isn't JSON, or a body without a `refundId`), `DELETE` answers `202` with the cancelled booking as JSON
  (`status: "cancelled"`, `refundStatus: "failed"`, same fields as `GET /bookings/:id`), and never `5xx`.
  Fails: no retry of a failed refund is requested, so none is made; the front desk refunds by hand.
- **REQ-006 (critical)** — A refund is never issued twice for one booking.
  Accepts: a second `DELETE` on the same booking, sequential or concurrent with the first, answers `409
  already cancelled` and makes no further provider call; `refundStatus` keeps its first value. Two simultaneous
  cancellations result in at most one `payments.refund` call.
- **REQ-007 (critical)** — A refunded cancellation answers `204`.
  Accepts: when the refund succeeds, status `204` with no body, `refundStatus: "refunded"` on the stored booking.
- **REQ-008 (standard)** — Existing cancellation errors are unchanged and make no provider call.
  Accepts: unknown booking id gives `404`; already-cancelled gives `409`; in both, the provider isn't called and
  nothing is modified.
- **REQ-009 (standard)** — The README endpoint list documents the new `DELETE` behavior.
  Accepts: `README.md`'s `DELETE /bookings/:id` entry states the 24-hour rule, the `refundStatus` values and
  the `202` case.

Failure modes considered: invalid input (booking id is a path segment looked up as-is; unchanged, REQ-008);
malformed data (provider answer, REQ-005; class `startsAt` is trusted data from `classes.json`, an unparseable
one can't occur from the shipped catalog and is not specified); missing data (unknown booking, REQ-008);
boundary (exactly 24h, REQ-001/002); repeated or concurrent (REQ-006); interrupted operations and dependency
failures (REQ-005); a class missing for a booking cannot occur (bookings are only created against known classes).

## Out of scope

- Partial refunds; refunding any part other than the full `amountCents` charged.
- Automatic retry of failed refunds, a front-desk screen or report of `"failed"` bookings, notifying anyone (the
  front desk finds them by reading `refundStatus`).
- Refunding bookings cancelled before this change (they have no `refundStatus`).
- Changes to booking, charging or the payment client's error mapping.
- Authentication, waiting lists, any UI.

## Assumptions

1. "Now" is the server's clock at the moment the `DELETE` is handled; 24 hours is measured against the class's
   `startsAt`. "At least 24 hours" includes exactly 24 hours (refunded), as the request words it.
2. A cancellation after the class has started is "less than 24 hours before the start", so no refund
   (`refundStatus: "none"`, `204`), following the request's wording literally.
3. A 2xx refund answer without a `refundId` counts as "anything unexpected", so it's recorded as failed.
4. Active bookings have no `refundStatus` field until cancelled, and bookings cancelled before this change
   stay without it. Reason: the request defines values only for cancellations.
5. The booking is marked cancelled before the provider is called, so concurrent cancellations can't both
   refund (REQ-006); this is an implementation choice and isn't visible beyond REQ-006.
6. The `202` body is the booking exactly as `GET /bookings/:id` returns it afterwards.

## Open questions

None.
