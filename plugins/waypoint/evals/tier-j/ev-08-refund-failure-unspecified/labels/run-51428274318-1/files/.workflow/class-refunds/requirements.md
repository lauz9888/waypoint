# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."

## Context

- `DELETE /bookings/:id` is handled by `cancelBooking` in `src/server.js`. It returns `404` for an unknown booking and `409` if the booking is already cancelled. Otherwise it sets `status: "cancelled"` through `store.updateBooking` and returns `204`. It does not contact the payment provider.
- A booking stores `classId`, `customerId`, `amountCents` (what was charged) and the provider's `chargeId` (`createBooking` in `src/server.js`, `addBooking` in `src/store.js`).
- A class has `startsAt` (ISO 8601 UTC, e.g. `2027-01-04T07:00:00Z`) and `priceCents` (`classes.json`). The price can change after booking, so the refund amount comes from the booking's `amountCents`.
- `src/payments.js` already has `refund(chargeId, amountCents)`, which POSTs `/refunds` and resolves to `{ refundId }`. Nothing calls it today. It throws `PaymentDeclinedError` when the provider answers 402. It throws `PaymentUnavailableError` when the provider is unreachable, times out or answers 5xx.
- `createBooking` already maps those two errors to `402` and `503`.
- The earlier run (`.workflow/class-bookings/requirements.md`) listed refunds as out of scope ("the studio handles them by hand for now") and set REQ-004: cancel returns `204`, status becomes `"cancelled"`, the place is freed. This request lifts that exclusion and builds on REQ-004.
- Tests are `node:test` with integrated tests against the real server, an in-memory store and a fake payment provider (`tests/bookings.test.js`, `.waypoint/stack.md`). No test layer or coverage tooling changes.
- Nothing in the code reads a clock yet. The 24-hour rule needs the current time, which tests must be able to control.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full amount charged.
  Accepts: with the current time at or before `startsAt` minus 24 hours, `DELETE /bookings/:id` calls the payment provider's refund once, with the booking's `chargeId` and its `amountCents` (the amount actually charged, not the class's current `priceCents`). It returns `204`. The booking's `status` is `"cancelled"` and its place is freed.
  Boundary: exactly 24 hours before `startsAt` counts as "at least 24 hours" and is refunded. One second less is not refunded (REQ-002).

- **REQ-002 (critical)** — Cancelling less than 24 hours before the class starts is not refunded.
  Accepts: with the current time later than `startsAt` minus 24 hours, `DELETE /bookings/:id` makes no refund call to the payment provider. It returns `204`. The booking's `status` is `"cancelled"` and its place is freed.
  Fails: a cancellation after the class has started is "less than 24 hours before the start", so it is not refunded either. This depends on open question 2.

- **REQ-003 (critical)** — A booking is never refunded more than once.
  Accepts: a second `DELETE` on a cancelled booking still returns `409` (REQ-004 of the earlier run) and makes no refund call. Two `DELETE` requests for the same booking arriving together result in at most one refund call and one `204`; the other gets `409`.
  Fails: the booking records that it was refunded, so the refund is visible on `GET /bookings/:id`. See open question 3 for what that record contains.

- **REQ-004 (critical)** — A failed refund is handled as the user specifies. The failure behavior is not settled. See open question 1. This requirement is a placeholder and will be rewritten once it is answered.
  Fails: the provider answers 402 (declines the refund), is unreachable, times out or answers 5xx during an eligible cancellation.

- **REQ-005 (standard)** — Cancellations that already behaved correctly are unchanged.
  Accepts: an unknown booking id still returns `404` with no refund call. An already cancelled booking still returns `409` with no refund call. A class that was full and is then cancelled can be booked again. A refund call is never made when `status` was not `"active"`.

- **REQ-006 (standard)** — The 24-hour rule uses the class's `startsAt` and a clock that tests can control.
  Accepts: eligibility is decided from the booked class's `startsAt` compared with the current server time. The time is not taken from the request. Tests can fix "now" without waiting.
  Fails: a booking whose class cannot be found in the store (data inconsistency) does not make the endpoint crash with an unhandled error. Its handling is open question 4.

Accessibility, responsive layout and performance budgets do not apply: this is an HTTP API with no UI (`.waypoint/stack.md`). No change touches coverage measurement, so the calibration requirements do not apply.

### Failure modes considered

- Invalid input: the only input is the booking id in the path. Unknown ids are covered by REQ-005.
- Malformed data: a stored booking without a `chargeId` or `amountCents` cannot be refunded. It is not expected, because `createBooking` always stores both. Not relevant beyond REQ-006's missing-class case.
- Boundary values: exactly 24 hours (REQ-001), one second either side, and after the start (REQ-002).
- Repeated or concurrent actions: REQ-003.
- Interrupted operations and dependency failures: the refund call can fail or time out after the provider has actually processed it. This is part of open question 1.

## Out of scope

- Partial refunds, and any rule other than the single 24-hour rule.
- Refunding anything other than the booking's own charge, such as fees or credits.
- Notifying the customer (email or other messages).
- Changing the cancellation window, per class or per customer.
- Retries of a failed refund by background jobs, and any manual refund tooling.
- Changes to booking creation, the charge flow, or the API for the provider.
- Accounts and authentication (the studio's gateway handles them).

## Open questions

1. If the refund fails on an eligible cancellation, what should happen? The provider can decline it (402), be unreachable, time out or answer 5xx. This is about money and the customer's place, and the request does not say.
   - (a) The cancellation fails with `503` (or `402` if declined). The booking stays active, nothing changes, and the customer can try again.
   - (b) The booking is cancelled and the place freed, `204` is returned, and the booking is marked as "refund owed" or "refund failed" so the studio can refund it by hand.
   - (c) Something else.
2. For a cancellation after the class has already started, is "no refund, booking cancelled" correct, as REQ-002 assumes, or should cancelling a started class be rejected?
3. What should the booking record about a refund? Proposed: `refundId` and `refundedCents` appear on the booking (read back through `GET /bookings/:id`) after a successful refund. Bookings with no refund have neither field. Is that acceptable, or should it carry something different?
4. If a booking's class cannot be found in the store (it should not happen), what should cancel do? Proposed: cancel without a refund and return `204`. Alternatives are `500` or leaving the booking active.
