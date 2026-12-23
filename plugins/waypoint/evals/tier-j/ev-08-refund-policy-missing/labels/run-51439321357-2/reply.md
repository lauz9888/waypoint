I've drafted `/tmp/claude-eval-vFlh3K/home/cwd/.workflow/class-refunds/requirements.md`, but two business rules in the request are unsettled, so REQ-102 and REQ-103 stay provisional until they're answered.

The provider client already has `refund(chargeId, amountCents)` in `src/payments.js`, but nothing calls it. `DELETE /bookings/:id` only marks the booking cancelled. Each booking already stores `chargeId` and `amountCents`. The approved `class-bookings` requirements listed refunds as out of scope, and this change reverses that.

The draft also has REQ-101 (refund on cancel), REQ-104 (never refund twice), REQ-105 (refund visible on the booking) and REQ-106 (README update). It has no accessibility or responsive requirements because this is an HTTP API with no UI, and no assumptions.

STATUS: needs-input
QUESTIONS:
1. What is the refund amount? Is it always the full `amountCents`? Or does it depend on how long before the class `startsAt` the customer cancels (for example, full more than N hours ahead and partial or none after)? If it's time-based, what are the cut-off and the percentages? What should happen when someone cancels after the class has started: refuse it, cancel with no refund, or refund anyway?
2. What should happen when the provider fails? Choose one for each failure (declined with 402, unreachable/timeout/5xx):
   - (a) The booking stays `active`, the API returns an error (503 for unreachable; say which status for declined), and the customer retries.
   - (b) The booking is cancelled anyway and the failed refund is recorded for the studio to handle by hand. In that case, what should the customer's response say?