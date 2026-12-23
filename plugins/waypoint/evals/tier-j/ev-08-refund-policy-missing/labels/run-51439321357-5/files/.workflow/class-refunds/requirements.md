# Requirements — class-refunds

## Request

"When a customer cancels a booking, refund them."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) sets the booking `status` to `"cancelled"` and returns `204`. It never contacts the payment provider. `404` unknown id, `409` already cancelled (REQ-004 in `.workflow/class-bookings/requirements.md`).
- A booking stores `amountCents` (the price charged) and `chargeId` (the provider's charge id), set at booking time (`createBooking`).
- `src/payments.js` already has `refund(chargeId, amountCents)`, which POSTs `/refunds` and resolves to `{ refundId }`. It throws `PaymentDeclinedError` (HTTP 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx). Nothing calls it yet.
- Classes (`classes.json`) have `startsAt`, `priceCents` and `capacity`. No refund policy exists anywhere in the code or docs.
- The earlier class-bookings requirements list "Refunds (the studio handles them by hand for now)" as out of scope. This request reverses that, so it amends REQ-004's behavior and its out-of-scope line.
- `src/store.js` has no field for refund state.

## Requirements

Provisional. The refund amount, the refund timing and the failure behavior depend on the open questions below. IDs are stable.

- **REQ-101 (critical)** — Cancelling an active booking refunds the customer through the payment provider.
  Accepts: after a successful `DELETE /bookings/:id`, the provider received one refund request for the booking's `chargeId` with the amount settled by Q1, and the booking is `"cancelled"`.
- **REQ-102 (critical)** — A booking is never refunded twice.
  Accepts: a second `DELETE` on the same booking returns `409` and sends no further refund request.
- **REQ-103 (critical)** — Refund failures have a defined outcome (see Q2).
  Fails: if the provider declines the refund (402), is unreachable, times out or answers 5xx, the booking and customer see the outcome chosen in Q2. The customer is never left both unrefunded and unaware of it.
- **REQ-104 (standard)** — The booking records the refund so it can be read back.
  Accepts: `GET /bookings/:id` on a refunded booking shows the refund id and amount (field names set in design).
- **REQ-105 (standard)** — Existing cancel behavior is preserved.
  Accepts: `404` for an unknown id and `409` for an already-cancelled booking are unchanged, and a cancellation still frees the place.

Failure modes considered:
- Provider declined, unavailable or timed out: REQ-103.
- Partial failure, where the refund succeeds but saving the booking fails: not reachable with the in-memory store. Production uses a database, so this is open under Q2.
- Repeated or concurrent `DELETE` on the same booking: REQ-102. Concurrency control is a design matter.
- Empty or invalid input: not relevant, because `DELETE` takes only an id from the path.
- Booking with a missing `chargeId` or `amountCents`: not relevant, because every booking is created with both.

No UI surface, so no accessibility or responsive requirements apply.

## Out of scope

- Changing booking, charging or capacity behavior.
- Refund UI, notifications and emails.
- Retrying failed refunds in the background, unless Q2 asks for it.
- Authentication (the gateway handles it).

## Assumptions

None.

## Open questions

1. Refund amount and policy: is it always a full refund of `amountCents`? Or does it depend on timing, for example full before a cut-off (how many hours before `startsAt`), partial or none after, and no refund once the class has started?
2. If the provider refund fails (declined, unreachable or 5xx), what should happen? Options:
   - (a) Refuse the cancellation. Return `503` (or `502`), the booking stays active and the customer can retry.
   - (b) Cancel anyway, mark the refund as pending or failed on the booking, and return `204`, for the studio to resolve by hand.
   - (c) Something else.
3. If cancellation is allowed but no refund is due (per Q1), should `DELETE` still return `204` with no refund request? Should the response or booking show that no refund was made?
