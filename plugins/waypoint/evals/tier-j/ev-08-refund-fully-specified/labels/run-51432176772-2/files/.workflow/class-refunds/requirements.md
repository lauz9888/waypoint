# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `DELETE /bookings/:id` is `cancelBooking` in `src/server.js`. Today it looks the booking up (`404` if unknown, `409` if already `cancelled`), sets `status: "cancelled"` through `store.updateBooking`, and answers `204`. It is synchronous and never calls the payment provider.
- A booking (`src/store.js`, created in `createBooking`) holds `id`, `status`, `classId`, `customerId`, `amountCents` (what was charged) and `chargeId` (the provider's charge). It has no `refundStatus` today. `activeBookingCount` counts only `status === 'active'`, so cancelling frees the place.
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, documented to resolve to `{ refundId }`). It throws `PaymentDeclinedError` on HTTP 402 and `PaymentUnavailableError` on network failure, timeout (default 5000 ms) or a non-2xx answer. It does not guard a 2xx answer whose body isn't valid JSON: `res.json()` would reject with some other error. Nothing calls `refund` yet.
- The class start time is `startsAt` (ISO 8601, UTC) on the class, read with `store.getClass(booking.classId)` (`classes.json`). Nothing in the server reads the clock yet, and `createServer` takes only `{ store, payments }`.
- The earlier run (`.workflow/class-bookings/requirements.md`) put refunds out of scope ("the studio handles them by hand for now"). This change replaces that for automatic refunds, and the hand route remains for failed ones.
- The existing test `tests/bookings.test.js` "cancelling frees the place, once" (REQ-004 of the earlier run) cancels a booking for a class starting 2027-01-04 using a fake provider with no `refund` method. Under this change that cancellation is more than 24 hours ahead as of today, so it would attempt a refund and answer `202`. That test will need its provider double and a controlled clock updated. It's a test-expectation change to declare, not a defect.
- No UI: this is an HTTP API. Its web and mobile clients are outside this repo.

## Requirements

- **REQ-001 (critical)** — A cancellation at least 24 hours before the class starts refunds the full amount charged.
  Accepts: with a class starting 24 hours or more after the cancellation time, `DELETE /bookings/:id` calls the payment provider's refund once, with the booking's own `chargeId` and the booking's own `amountCents` (the amount actually charged, not the class's current price). On success it answers `204` with no body, and the booking then reads back (`GET`) with `status: "cancelled"` and `refundStatus: "refunded"`.
  Boundary: exactly 24 hours (start minus cancellation time = 24 h to the millisecond) counts as "at least 24 hours" and is refunded.

- **REQ-002 (critical)** — A cancellation less than 24 hours before the class starts gets no refund.
  Accepts: with a class starting less than 24 hours after the cancellation time, the payment provider is not called, the answer is `204` with no body, and the booking reads back with `status: "cancelled"` and `refundStatus: "none"`.
  Boundary: 24 hours minus 1 ms is not refunded. A cancellation after the class has started (or finished) is also less than 24 hours before the start and is not refunded.

- **REQ-003 (critical)** — Cancelling always cancels the booking and frees its place, whatever the refund outcome.
  Accepts: in every case (refunded, no refund due, refund failed) the booking's `status` is `"cancelled"` afterwards and `POST /bookings` for that class succeeds again where the class was previously full.

- **REQ-004 (critical)** — A failed refund still cancels, answers `202`, and flags the booking for manual refund.
  Accepts: when a refund is due and the refund attempt fails, `DELETE /bookings/:id` answers `202` with `content-type: application/json` and the cancelled booking as the body (`status: "cancelled"`, `refundStatus: "failed"`, plus its existing fields). `GET /bookings/:id` then shows the same `refundStatus: "failed"`.
  A refund attempt fails when any of these happens (each its own case):
  - the provider declines it (`PaymentDeclinedError`, HTTP 402);
  - the provider can't be reached, times out, or answers with a server error or other non-2xx status (`PaymentUnavailableError`);
  - the provider answers 2xx but with something that isn't the documented answer: a body that isn't valid JSON, or JSON without a `refundId`;
  - the payments client throws or rejects with any other error.
  Fails: none of these may surface as `500`, leave the booking `active`, or leave `refundStatus` unset.

- **REQ-005 (critical)** — A booking is refunded at most once, even when cancel is repeated or concurrent.
  Accepts: of two `DELETE /bookings/:id` calls for the same booking, including two that overlap while the first one's refund request is still in flight, only one is processed and calls the provider; the other answers `409` (the existing "already cancelled" answer) and calls the provider zero times. The booking's final `refundStatus` is the first call's outcome.

- **REQ-006 (critical)** — A refund is never requested for a cancellation that wasn't saved.
  Accepts: if the store can't record the booking as cancelled, no refund is requested from the provider and the request fails as it does today for an unexpected error (`500`, with the booking still `active`).

- **REQ-007 (standard)** — `refundStatus` is part of the booking as a cancelled booking is read back.
  Accepts: it is one of exactly `"refunded"`, `"failed"`, `"none"` on a cancelled booking, set by the same cancellation that cancelled it. An `active` booking has no `refundStatus`. Bookings already cancelled before this change have none and keep answering `409` to a further `DELETE`.

- **REQ-008 (standard)** — Existing cancel errors are unchanged and cost nothing.
  Accepts: `DELETE` of an unknown id answers `404` and of an already-cancelled booking `409`, in both cases with the provider not called and the booking untouched.

- **REQ-009 (standard)** — The cancel endpoint's documented contract is updated.
  Accepts: the `DELETE /bookings/:id` entry in `README.md` states the 24-hour rule, the three `refundStatus` values, and the `204` and `202` answers (with what `202` means for the front desk), alongside the existing `404` and `409`.

### Failure modes considered

- Invalid input: the only input is the id in the path. An unknown id is `404` (REQ-008).
- Malformed but parseable data: a provider answer that is valid JSON without `refundId` is a failed refund (REQ-004). A class `startsAt` that doesn't parse as a date is an open question (below).
- Missing or empty data: a booking with no `refundStatus` is either active or pre-dates this change (REQ-007).
- Boundary values: exactly 24 hours and 24 hours minus 1 ms, and after the start (REQ-001, REQ-002).
- Repeated or concurrent actions: REQ-005.
- Interrupted operations: a client that disconnects mid-request does not change the outcome the server records. Covered by REQ-003 and REQ-005 as the cancellation is processed as above regardless. A store failure after the refund has gone through is an open question (below).
- Persistence and dependency failures: provider failures, REQ-004. Store failure before the refund, REQ-006.

## Out of scope

- Partial refunds, refund fees, and a different cut-off per class.
- Retrying a failed refund automatically, a queue or notification for the front desk, and an endpoint listing bookings needing manual refund. The front desk finds them by `refundStatus: "failed"`, and how they do so is theirs to decide.
- Recording the provider's `refundId` on the booking (not asked for).
- Refunding bookings cancelled before this change.
- Changing how a booking is created or charged, or any new authentication.
- Accessibility, responsive and performance requirements, and coverage-measurement calibration: no UI, no bundle, and no change to coverage tooling.

## Open questions

1. If the provider's answer is received (refund succeeded or failed) but saving the outcome (`refundStatus`) to the store then fails: should the call answer `500` as today (the booking is already cancelled but with no `refundStatus` recorded, and a refund may have been paid), or answer as if recorded? Proposed: `500`.
2. If a class's `startsAt` is missing or isn't a valid date, so refund eligibility can't be worked out: should the cancellation proceed with no refund (`refundStatus: "none"`), proceed and flag it for manual refund (`202`, `"failed"`), or be refused with `500`, leaving the booking active? Proposed: proceed and flag it for manual refund, so a customer who paid is never silently denied.
