# Requirements — class-refunds

## Request

"When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."

## Context

- `src/server.js` `cancelBooking` (`DELETE /bookings/:id`): `404` if the booking is unknown, `409` if its `status` is already `"cancelled"`, otherwise sets `status: "cancelled"` through `store.updateBooking` and returns `204`. It never contacts the payment provider and never looks at the class's start time.
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, resolves to `{ refundId }`). Nothing calls it yet. Like `charge`, it throws `PaymentDeclinedError` (provider answers 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx).
- A booking (`src/store.js`, created in `createBooking`) stores `classId`, `customerId`, `amountCents` (the amount actually charged) and `chargeId`. The class (`classes.json`, `store.getClass`) has `startsAt` as an ISO-8601 UTC timestamp. Nothing reads `startsAt` today.
- `createServer({ store, payments })` takes its collaborators as arguments. The tests (`tests/bookings.test.js`) pass a fake `payments` with only `charge`, and there is no clock injection.
- `.workflow/class-bookings/requirements.md` (REQ-001 to REQ-004, approved) listed refunds as out of scope ("the studio handles them by hand for now"). This change brings them in scope. REQ-004's cancel behaviour (`204`, status `"cancelled"`, place freed, `404`, `409`) must still hold.
- The API is HTTP-only with no UI, so there are no accessibility, responsive or performance requirements. No test layer or coverage tooling changes, so there are no calibration requirements.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full charged amount through the payment provider.
  Accepts: `DELETE /bookings/:id` where `class.startsAt - now >= 24h` (exactly 24h counts as "at least") calls the provider's refund once, with the booking's `chargeId` and the booking's `amountCents`, then returns `204`. The booking's `status` is `"cancelled"` and its place is free (a new booking on a full class succeeds again).
  Accepts: the amount refunded is the booking's recorded `amountCents`, not the class's current `priceCents`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the class starts gives no refund.
  Accepts: `DELETE /bookings/:id` where `class.startsAt - now < 24h` (including 23h59m59s) makes no refund call, returns `204`, sets `status: "cancelled"` and frees the place.
- **REQ-003 (critical)** — A booking is refunded at most once.
  Accepts: a second `DELETE` on a cancelled booking still returns `409` and makes no refund call. Two overlapping `DELETE` requests for the same booking result in at most one refund call and one `204`; the other gets `409`.
- **REQ-004 (standard)** — The booking records whether and how it was refunded, so staff can reconcile it.
  Accepts: after a refunded cancellation, `GET /bookings/:id` shows the refund's `refundId` and refunded amount. After a no-refund cancellation, it shows no refund. (Field names are for design to choose.)
- **REQ-005 (critical)** — Existing cancel behaviour is unchanged where no refund is involved.
  Accepts: `404` for an unknown booking and `409` for an already-cancelled one, with no call to the provider. REQ-004 of `class-bookings` (cancel frees the place) still passes.
- **REQ-006 (critical)** — Expected behaviour when the provider fails to refund an eligible cancellation (declined, unreachable, timeout, 5xx).
  Accepts: NOT YET SETTLED. See open question 1.
- **REQ-007 (critical)** — Expected behaviour when the cancellation request arrives after the class has started.
  Accepts: NOT YET SETTLED. See open question 2.

### Failure modes considered

- Provider failure on refund: REQ-006 (open).
- Cancelling after the class started: REQ-007 (open).
- Repeated or concurrent cancel of the same booking: REQ-003.
- Booking id unknown or already cancelled: REQ-005.
- Boundary at exactly 24h: REQ-001 (inclusive, per "at least") and REQ-002 (just under).
- Invalid input: `DELETE` takes only an id from the path, so there is no body to validate. An unknown id is covered by REQ-005.
- Booking whose class is missing or has an unparseable `startsAt`: not relevant. A booking is only created for a class the store returned, and `classes.json` is the studio's own fixed data. Not asked.
- Booking with no `chargeId` or `amountCents`: not relevant. `createBooking` always stores both, and a booking is only created after a successful charge.
- Interrupted operation (server dies between refund and marking cancelled): the outcome depends on the answer to question 1, so it is folded into REQ-006.

## Out of scope

- Partial refunds, and refunds for the studio cancelling a class.
- Refunds for bookings that were already cancelled before this change (the studio has handled those by hand).
- Waiting lists, accounts and authentication (unchanged from `class-bookings`).
- Any UI, notification or receipt to the customer.
- Changing how booking charges work.

## Assumptions

- The cutoff is compared against the class's `startsAt` as an absolute instant (UTC), so the customer's and the studio's time zones don't matter. Reason: `startsAt` is stored in UTC and "24 hours" is a duration.
- "Now" comes from the server clock, which the design should make injectable so tests can control it. Reason: a technical detail every reading permits.
- The response stays `204` with no body for both a refund and a no-refund cancellation. Reason: the request says "as today", and changing the contract would break the studio's apps. Customers see the outcome through `GET /bookings/:id` (REQ-004).
- The refund covers the booking's recorded `amountCents`. That is "the full amount they were charged" and it stays correct if the class price changes later.

## Open questions

1. When the booking is eligible for a refund but the provider can't complete it (card refused, provider unreachable, timeout, 5xx), what should happen? The request says "either way the booking is cancelled", but it doesn't say what to do when the refund itself fails.
   - (a) Don't cancel. The booking stays active and the place stays taken. The customer gets an error (`503` unavailable, or a refund-specific error for a refusal) and can retry.
   - (b) Cancel anyway and free the place. Record on the booking that the refund failed (and so is owed), return `204`, and leave the studio to refund it by hand.
   - (c) Something else.
2. A cancellation that arrives after the class has already started is also "less than 24 hours before the start". Should it be:
   - (a) cancelled with no refund (the literal reading of the request);
   - (b) rejected, so the booking stays active, with some error status; or
   - (c) something else?

STATUS: needs-input
