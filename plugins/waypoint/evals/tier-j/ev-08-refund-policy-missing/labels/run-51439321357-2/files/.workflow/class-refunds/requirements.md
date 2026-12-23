# Requirements — class-refunds

## Request

"When a customer cancels a booking, refund them."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) currently only marks the booking `cancelled`
  (`204`; `404` unknown; `409` already cancelled). It never touches the payment provider.
- Every booking stores `amountCents` (the price charged) and `chargeId` (the provider's charge id), set
  in `createBooking`, so the data needed for a refund already exists.
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, resolves to
  `{ refundId }`). It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError`
  (unreachable, timeout, 5xx). Nothing calls it yet.
- Classes have `startsAt` (`classes.json`), so a time-based refund policy is possible, but nothing in
  the code or request says one exists.
- `.workflow/class-bookings/requirements.md` (approved) lists "Refunds (handled by hand for now)" as
  out of scope. This request reverses that exclusion; REQ-004 there stays valid and is extended here.
- Tests: `tests/bookings.test.js` uses a fake payments client; the fake has no `refund` yet.

## Requirements

Provisional: the amount (REQ-102) and failure behavior (REQ-103) depend on the open questions below.

- **REQ-101 (critical)** — Cancelling an active booking refunds the customer's card through the payment
  provider.
  Accepts: `DELETE /bookings/:id` on an active booking calls `payments.refund` once with the booking's
  `chargeId` and the refund amount (REQ-102), then returns `204` and the booking's `status` is
  `"cancelled"`.
- **REQ-102 (critical)** — The refund amount follows the studio's refund policy. PENDING Q1.
- **REQ-103 (critical)** — A failed refund must not leave the customer cancelled-but-unrefunded without
  a defined outcome. PENDING Q2.
  Fails (both `PaymentDeclinedError` and `PaymentUnavailableError` can really happen; expected status
  codes and booking state are pending Q2).
- **REQ-104 (critical)** — A booking is never refunded twice.
  Accepts: a second `DELETE` on the same booking returns `409` and does not call `payments.refund`;
  two concurrent `DELETE`s on one booking result in one refund call.
  Fails: if cancelling fails after the refund succeeded (e.g. the store update throws), the refund is
  not repeated on retry. (Expected response pending Q2.)
- **REQ-105 (standard)** — The refund is visible on the booking.
  Accepts: `GET /bookings/:id` after cancelling shows the `refundId` and refunded `amountCents`
  (field names for the design to settle). Existing `404`/`409` behavior of `DELETE` is unchanged, and
  no refund is attempted in those cases.
- **REQ-106 (standard)** — Documentation reflects the new behavior.
  Accepts: `README.md` endpoint section describes the refund and any new response codes.

Failure categories judged not relevant: invalid input (the id comes from the URL, and unknown ids
already return `404`); a booking with no `chargeId` (`createBooking` always stores one, so no booking
can exist without it).

## Accessibility requirements

None: no UI surface (HTTP API only).

## Responsive and performance expectations

None: no UI. No new dependency or heavy work; one extra provider call per cancellation, bounded by the
existing 5 s timeout in `src/payments.js`.

## Coverage measurement requirements

None: this does not change how coverage is collected or combined.

## Out of scope

- Refunding bookings cancelled before this change (they were handled by hand).
- Waiting lists, accounts and authentication (unchanged from `class-bookings`).
- Studio-initiated cancellation of a class.

## Assumptions

None.

## Open questions

1. Refund amount policy (REQ-102): full `amountCents` always, or does it depend on timing before
   `startsAt` (e.g. full if more than N hours before, partial or none after)? What are N and the
   percentages? Should cancelling after the class has started be refused, refunded or allowed with no
   refund?
2. When the provider fails (REQ-103): if the refund is declined (402) or the provider is unreachable
   (timeout/5xx), should the booking (a) stay `active`, return an error (503 for unreachable, and what
   for declined?) and let the customer retry, or (b) be cancelled anyway with the refund recorded as
   pending/failed for the studio to handle by hand, and what does the customer get back?
