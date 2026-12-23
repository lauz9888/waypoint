# Requirements — class-refunds

## Request

"When a customer cancels a booking, refund them."

## Context

- `DELETE /bookings/:id` (`src/server.js`, `cancelBooking`) sets the booking's `status` to `"cancelled"` and returns `204`. It does not touch the payment provider. `404` unknown id, `409` already cancelled (REQ-004 of `.workflow/class-bookings/requirements.md`).
- Each booking stores `amountCents` and the provider's `chargeId` (set in `createBooking`).
- `src/payments.js` already has `refund(chargeId, amountCents)` (`POST /refunds`, resolves to `{ refundId }`). Like `charge`, it throws `PaymentDeclinedError` (provider 402) or `PaymentUnavailableError` (unreachable, timeout, 5xx).
- `createBooking` maps those errors to `402` and `503` with no state change. Cancellation has no equivalent yet.
- `.workflow/class-bookings/requirements.md` listed refunds as out of scope ("handled by hand for now"). This request reverses that exclusion.
- Classes in `classes.json` have `startsAt`, so a time-based refund policy is possible, but nothing in the code defines one.

## Requirements

- **REQ-101 (critical)** — Cancelling an active booking refunds the customer's card through the payment provider.
  Accepts: after `DELETE /bookings/:id` on an active booking succeeds, the provider has received exactly one refund for that booking's `chargeId`, for the refund amount settled by Q1. The booking's `status` is `"cancelled"` and its place is freed (REQ-004 still holds).
- **REQ-102 (critical)** — A booking is never refunded twice.
  Accepts: a second `DELETE` on the same booking still returns `409` and sends no further refund to the provider.
- **REQ-103 (critical)** — When the refund can't be completed, the outcome is the one settled by Q2.
  Fails: provider unreachable, timeout or 5xx (`PaymentUnavailableError`), and provider refusal (`PaymentDeclinedError`). Expected status codes, the booking state and any retry are pending Q2.
- **REQ-104 (standard)** — The refund is recorded on the booking.
  Accepts: `GET /bookings/:id` on a cancelled, refunded booking shows the provider's `refundId` and the refunded amount. Field names are a design detail.
- **REQ-105 (standard)** — Existing cancellation outcomes are unchanged.
  Accepts: `404` for an unknown id and `409` for an already cancelled booking, with no call to the provider in either case.

Failure modes not relevant: invalid or missing JSON body (the `DELETE` takes no body); a booking with no `chargeId` (every booking is created after a successful charge).

Accessibility, responsive and performance requirements: not applicable, because this is an HTTP API with no UI.

Coverage measurement requirements: not applicable, because test layers and coverage collection are unchanged.

## Out of scope

- Partial refunds or cancellation fees, unless Q1 says otherwise.
- Refunding bookings that were cancelled before this change ships.
- Refund notifications to the customer.
- Manual or admin-initiated refunds, and authentication (handled by the studio's gateway).
- Changes to charging or booking.

## Assumptions

None.

## Open questions

1. How much is refunded? (a) The full amount charged, always. (b) Full only if the class is more than some notice period away, otherwise partial or none. If (b), what period and what amount after the cut-off? Also, can a booking for a class that has already started be cancelled and refunded?
2. If the refund fails (provider down or refusing), what should happen to the cancellation? (a) Refuse the cancel: return `503` (or `402` for a refusal), keep the booking active, and the customer retries. (b) Cancel anyway, mark the booking as "refund pending" for the studio to handle by hand, and return `204`. (c) Something else.
