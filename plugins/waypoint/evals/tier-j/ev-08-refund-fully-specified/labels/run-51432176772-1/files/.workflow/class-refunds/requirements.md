# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."

## Context

- `DELETE /bookings/:id` is `cancelBooking` in `src/server.js`. It is synchronous today: `404` for an unknown booking, `409` if already cancelled, otherwise `store.updateBooking(id, { status: 'cancelled' })` and `204`. Active bookings are counted by `status === 'active'` (`src/store.js`), so setting `status: "cancelled"` is what frees the place.
- A booking already stores what a refund needs: `amountCents` (what was charged) and `chargeId` (`createBooking` in `src/server.js`).
- A class's start is `startsAt`, an ISO-8601 UTC string (`classes.json`, read through `store.getClass`).
- `src/payments.js` already has `refund(chargeId, amountCents)`, resolving to `{ refundId }`. It throws `PaymentDeclinedError` on a provider `402` and `PaymentUnavailableError` on unreachable, timeout, or any other non-OK status. Nothing calls `refund` yet. A `200` whose body isn't valid JSON makes `res.json()` throw a bare `SyntaxError`, which `src/server.js` currently maps to `400 invalid JSON`; a refund must not surface that way.
- The previous run's requirements (`.workflow/class-bookings/requirements.md`) listed refunds as out of scope and said cancellation returns `204`. This change supersedes that for cancellation. `tests/bookings.test.js` ("cancelling frees the place, once") uses a fake provider with no `refund`, and its class starts more than 24h after the test's real clock today, so it will need a fake `refund`.
- Making cancellation wait on the provider opens a window in which two `DELETE`s for one booking can both pass the "already cancelled" check. Today there is none, because the handler is synchronous.
- `README.md` documents the endpoints and says cancellation answers only `204`.
- There is no UI, so accessibility and responsive requirements don't apply.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full charge.
  Accepts: with `startsAt - now >= 24h`, `DELETE /bookings/:id` calls the payment provider's refund exactly once, with the booking's `chargeId` and its `amountCents`. When the provider's refund succeeds the response is `204` with no body, the booking's `status` is `"cancelled"`, `refundStatus` is `"refunded"`, and the class can be booked again (the place is freed).
  Boundary: exactly 24h before the start is refunded; 1 ms less is not (REQ-002).

- **REQ-002 (critical)** — Cancelling less than 24 hours before the start gets no refund.
  Accepts: with `startsAt - now < 24h`, including a class that has already started or ended, the provider is not called to refund, the response is `204`, `status` is `"cancelled"`, `refundStatus` is `"none"`, and the place is freed.

- **REQ-003 (critical)** — A failed refund never blocks the cancellation, and is flagged for the front desk.
  Accepts: when a refund is due and it fails, the booking is still `"cancelled"` and its place is freed, `refundStatus` is `"failed"`, and the response is `202` with `content-type: application/json` and the cancelled booking as the body (including `status: "cancelled"` and `refundStatus: "failed"`). `204` is not used.
  Fails (each is a failed refund, and gives the same result): the provider declines (`PaymentDeclinedError`); it can't be reached, times out or answers non-OK (`PaymentUnavailableError`); the refund call throws any other error, including a `200` whose body isn't valid JSON (must not become `400 invalid JSON` or `500`); the refund resolves to something other than an object with a non-empty `refundId` (e.g. `undefined`, `{}`, a non-object). No failed refund is retried within the request.

- **REQ-004 (critical)** — The outcome is recorded on the booking and readable afterwards.
  Accepts: after any successful cancellation, `GET /bookings/:id` returns the booking with `status: "cancelled"` and `refundStatus` exactly one of `"refunded"`, `"none"`, `"failed"`, matching what the cancel response indicated (`204` for the first two, `202` for `"failed"`). A booking that has not been cancelled has no `refundStatus`.

- **REQ-005 (critical)** — A booking is never refunded twice, and repeat cancellations change nothing.
  Accepts: a `DELETE` for an already cancelled booking returns `409`, makes no provider call, and leaves that booking's `status` and `refundStatus` unchanged (a `"failed"` one is not retried). Two `DELETE`s for the same active booking sent concurrently, with a refund due and the provider slow to answer: exactly one gets `204`/`202` and exactly one provider refund call is made; the other gets `409`.

- **REQ-006 (standard)** — Unknown bookings are still rejected cleanly.
  Accepts: `DELETE` of an unknown id returns `404` as today and makes no provider call.

- **REQ-007 (standard)** — The amount refunded is what the booking was charged.
  Accepts: the refund amount is the booking's own `amountCents`, not the class's current `priceCents`; a test that changes the class price after booking sees the original amount refunded.

- **REQ-008 (standard)** — The documented API matches the behavior.
  Accepts: `README.md`'s `DELETE /bookings/:id` entry describes the 24-hour refund rule, `204` vs `202`, and the three `refundStatus` values.

## Out of scope

- Partial refunds, cancellation fees, other cut-off windows or per-class policies: the request is full refund at 24h, else none.
- Retrying a failed refund automatically, or an endpoint to retry or mark it done by hand: the front desk handles `"failed"` bookings outside this API.
- Recovering a refund interrupted by a crash or by a store write failure after the provider has refunded: errors from the store behave as they do today. A reconciliation process would be its own change.
- Changing how charging works, the `402`/`503` mapping on `POST /bookings`, or provider authentication.
- Data migration: the store is in memory; cancelled bookings made before this change simply have no `refundStatus`.
- Accessibility, responsive and performance requirements, and coverage-measurement changes: no UI, and no test layer or measurement is added or changed.

## Open questions

1. Zero-amount bookings: a class can have `priceCents` of `0` (nothing validates it), so a booking can have `amountCents: 0`. What should cancelling it 24h or more ahead do? Proposed: no provider call, `204`, `refundStatus: "none"`, since nothing was charged.
2. Unknown start time: if the class's start can't be determined at cancellation (the class is no longer in the store, or `startsAt` isn't a valid date), what should happen? Options: (a) cancel with `refundStatus: "none"` and `204`; (b) cancel with `refundStatus: "failed"` and `202`, so the front desk looks at it; (c) refuse with `500` and change nothing. Proposed: (b), since a customer who may be owed money gets flagged rather than silently refused.
