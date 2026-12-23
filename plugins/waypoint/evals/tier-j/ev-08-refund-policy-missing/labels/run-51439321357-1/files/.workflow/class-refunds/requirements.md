# Requirements — class-refunds

## Request

"When a customer cancels a booking, refund them."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) sets the booking's `status` to `"cancelled"` and returns `204`; `404` unknown booking, `409` already cancelled. It does not touch the payment provider.
- Bookings store `amountCents` and the provider's `chargeId` (`createBooking` in `src/server.js`, `src/store.js`).
- `src/payments.js` already has `refund(chargeId, amountCents)` resolving to `{ refundId }`. It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). Nothing calls it yet.
- Classes have `startsAt` and `priceCents` (`classes.json`); `src/store.js` is in-memory.
- The approved `class-bookings` requirements listed "Refunds (the studio handles them by hand for now)" as out of scope; this request removes that exclusion. REQ-004 there (cancel frees the place) stays in force.
- No refund policy (amount, deadline) exists anywhere in the code or docs.

## Requirements

Draft, pending the open questions below. Amounts and conditions marked [Q] depend on the answers.

- **REQ-001 (critical)** — Cancelling a booking refunds the customer's card through the payment provider.
  Accepts: `DELETE /bookings/:id` on an active booking calls `payments.refund` with the booking's `chargeId` and the refund amount [Q1], and returns `204`.
- **REQ-002 (critical)** — The refund is recorded on the booking so it can be audited and never issued twice.
  Accepts: after a successful cancel the booking (via `GET /bookings/:id`) shows `status: "cancelled"` and the provider's `refundId` [Q4: exact field names]. A second `DELETE` returns `409` and calls the provider no more.
- **REQ-003 (critical)** — Failure of the refund is handled as specified [Q2].
  Fails: if the provider declines the refund (402), or can't be reached (timeout, error, 5xx), the outcome (status code, booking state, whether the place is freed) follows the answer to Q2. The customer must never be left with the place cancelled and no refund and no way to retry, unless Q2 says otherwise.
- **REQ-004 (standard)** — Cancelling that is not refundable under the policy [Q1] still works as before.
  Accepts: per Q1, a cancel outside the refund window frees the place, makes no provider call, and returns the agreed response.
- **REQ-005 (standard)** — Unchanged error behavior: `404` for an unknown booking and `409` for an already-cancelled one, with no provider call.
  Accepts: both cases make zero calls to `payments.refund`.

Failure modes considered: unknown/already-cancelled booking (REQ-005); provider declined or unreachable (REQ-003); two concurrent `DELETE`s on the same booking (REQ-002: only one refund is issued, which Q2's answer must keep true); booking with no `chargeId` is ruled out, since every booking is created after a successful charge and stores its `chargeId`. Malformed input does not apply: `DELETE` takes only an id from the path.

Accessibility, responsive and performance requirements, and coverage measurement requirements: not applicable. This is an API with no UI, no bundle, and no change to how coverage is collected.

## Out of scope

- Waiting lists, accounts and authentication (unchanged from `class-bookings`).
- Refunding bookings already cancelled before this change (they were cancelled without a refund; the studio handles those by hand) [confirm in Q5].
- Cancelling or refunding on the studio's behalf (e.g. a class cancelled by the studio).

## Assumptions

None.

## Open questions

1. Refund amount and window: always the full amount paid (`amountCents`), or is there a policy such as a cut-off before `startsAt` (e.g. full refund up to 24h before, partial or none after)? What happens when someone cancels after the class has started?
2. If the provider refund fails (declined or unreachable): should the cancellation be rejected (booking stays active, return an error such as 502/503 so they can retry), or should the booking be cancelled anyway and the refund retried or flagged for the studio? Which status code?
3. Should the `DELETE` response stay `204` with no body, or return the refund details (e.g. refund amount)? Note that changing it alters the documented contract.
4. Is it fine to add `refundId` and `refundedCents` (names open) to the booking record that `GET /bookings/:id` returns?
5. Should bookings already cancelled before this change be refunded (a one-off backfill), or remain as is?
