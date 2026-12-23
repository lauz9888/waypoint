I wrote the requirements file, but two refund rules the request doesn't give need your answers before it's ready.

The code already has what a refund needs. `payments.refund(chargeId, amountCents)` exists in `src/payments.js`, and each booking stores `chargeId` and `amountCents`. `DELETE /bookings/:id` in `src/server.js` only marks the booking cancelled and never calls the provider. The earlier `class-bookings` requirements listed refunds as out of scope ("handled by hand for now"), so this request reverses that.

The file has five requirements, REQ-101 to REQ-105:
- **REQ-101:** cancelling an active booking sends one refund to the provider.
- **REQ-102:** a booking is never refunded twice.
- **REQ-103:** the outcome when the refund fails.
- **REQ-104:** the refund is recorded on the booking.
- **REQ-105:** the existing `404` and `409` outcomes are unchanged.

REQ-101 and REQ-103 stay incomplete until the answers below are in. I made no assumptions. I left out accessibility, responsive and coverage-measurement requirements because this is an HTTP API with no UI and no change to test layers.

Files: `/tmp/claude-eval-mk5mzo/home/cwd/.workflow/class-refunds/requirements.md`

STATUS: needs-input
QUESTIONS:
1. How much is refunded? (a) The full amount charged, always. (b) Full only if the class is more than some notice period away, otherwise partial or none; if so, what period and what amount after the cut-off? Also, can a booking for a class that has already started be cancelled and refunded?
2. If the refund fails (provider down or refusing), what happens to the cancellation? (a) Refuse the cancel: return `503` (or `402` for a refusal), keep the booking active, and the customer retries. (b) Cancel anyway, mark the booking "refund pending" for the studio to handle by hand, and return `204`. (c) Something else.