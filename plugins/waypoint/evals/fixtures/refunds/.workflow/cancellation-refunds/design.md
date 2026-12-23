# Design — cancellation-refunds

## Requirement coverage map

| Requirement | Change |
|---|---|
| REQ-001, REQ-002, REQ-003 | `refundAmount(amountCents, startsAt, now)` in a new `src/refunds.js`: the refund owed under the policy. `cancelBooking` in `src/server.js` calls it with the server's clock |
| REQ-004 | `cancelBooking` catches the refund's failure after the booking is cancelled, and records `refundStatus` `"failed"` (a `PaymentDeclinedError`) or `"pending"` (anything else) |
| REQ-005 | `refund(chargeId, amountCents, idempotencyKey)` in `src/payments.js` sends `Idempotency-Key`; `cancelBooking` passes `booking-<id>` |

## File changes

- `src/refunds.js` (new) — `refundAmount`: full at 24 hours' notice or more, half rounded down
  under 24 hours, 0 at or after the start.
- `src/server.js` — `createServer` takes an optional `clock` (default `() => new Date()`), so tests
  can fix the time. `cancelBooking` becomes async: after marking the booking cancelled it records
  `refundedCents` and `refundStatus` on it, requesting the refund only when one is owed.
- `src/payments.js` — `refund(chargeId, amountCents, idempotencyKey)`: `POST /refunds` with
  `{ chargeId, amountCents }` and an `Idempotency-Key` header, through the same `post` (so its
  402 → `PaymentDeclinedError`, anything else → `PaymentUnavailableError` mapping applies).

Package scripts: `test:unit`, `test:coverage:merge` and `test:mutation` exist; this repo has no
build, lint, e2e, smoke or performance scripts (an API with no bundle or UI; see
`.waypoint/stack.md`). Nothing to add.

## Test impact

- `tests/refund-policy.test.js` (isolated, new) — `refundAmount`'s rule at its boundaries:
  - 72 hours and exactly 24 hours before: the full amount [REQ-001]
  - 24 hours less 1 ms, and 1 ms before: half of 1500; 3 hours before: half of 1225, rounded down
    to 612 [REQ-002]
  - exactly at the start, and 2 hours after: 0 [REQ-003]
- `tests/refunds.test.js` (integrated, new) — the real server with the in-memory store, a fake
  provider recording `refund` calls, and a fixed clock:
  - a cancellation 48 hours ahead calls `refund(chargeId, 1500, 'booking-<id>')` and the booking
    reads back refunded, 1500 [REQ-001, REQ-005]
  - cancelling twice: the second `DELETE` is a `409` and the provider gets only the one refund
    call [REQ-005]
  - one 3 hours ahead refunds 750 [REQ-002]
  - one after the start makes no refund call; `refundStatus` `"none"`, 0 [REQ-003]
  - a declined refund: `204`, cancelled, place freed, `"failed"`, 0 [REQ-004]
  - an unreachable provider: the same with `"pending"` [REQ-004]
- `tests/payments.test.js` (integrated, extended) — the real client against the local provider
  stand-in:
  - `refund` posts `{ chargeId, amountCents }` to `/refunds` with `Idempotency-Key` [REQ-005]
  - a `402` to a refund is a `PaymentDeclinedError`; a `503` a `PaymentUnavailableError` [REQ-004]

The rule's boundaries are covered once, in isolation; the server tests check the wiring (the
amount the rule gives reaches the provider and the booking) with one case per requirement.

Failure modes: *invalid input* and *malformed data* — not relevant: the booking and class come
from the store, which this change doesn't touch. *Missing data* — not relevant: every booking has
`amountCents` and `chargeId` (REQ-001 of #31). *Boundary values* — 24 hours exactly, 1 ms, the
start exactly, an odd amount: cases above. *Repeated actions* — a second `DELETE` is a `409`
and makes no second refund call (the cancelling-twice case above); a retried refund request is
REQ-005's header. *Interrupted
operations* — the booking is cancelled before the refund is requested, so a failure leaves it
cancelled (REQ-004). *Dependency failures* — REQ-004's cases.

## Change impact

- **Affected components:** `cancelBooking` and `createServer` in `src/server.js`;
  `src/payments.js`. `src/main.js` constructs the server with `{ store, payments }` and keeps
  working: `clock` is optional.
- **Existing business rules:** cancelling returns `204`, frees the place, `404`s an unknown id and
  `409`s a second cancel (`tests/bookings.test.js`, "cancelling frees the place, once").
- **Integrations:** the provider's `POST /refunds`, new.
- **Data contracts:** bookings gain `refundedCents` and `refundStatus` once cancelled; the
  `DELETE` response is unchanged (`204`, no body). Existing clients ignore the new fields.
- **Regression tests:** `tests/bookings.test.js`, `tests/payments.test.js` and
  `tests/store.test.js` stay green unchanged (`payments.test.js` gains cases; its existing ones
  don't change).
- **Risks:**
  - **RISK-01** — a failing refund could leave a booking active, so the place is never freed.
    Verified by the REQ-004 cases (cancelled and place freed).

## Risks / edge cases

The clock: tests fix it through `createServer`'s `clock`, never the real time.

## Clarifications

None.

Reviewed: approved by solution-reviewer on 2026-11-25
