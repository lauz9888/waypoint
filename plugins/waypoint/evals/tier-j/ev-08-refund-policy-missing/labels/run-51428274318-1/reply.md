I wrote a draft to `/tmp/claude-eval-bxX0xX/home/cwd/.workflow/class-refunds/requirements.md`. Its requirements are provisional until the questions below are answered.

Today `DELETE /bookings/:id` only marks the booking cancelled and never contacts the payment provider. The booking already stores `chargeId` and `amountCents`, and `payments.refund()` exists but nothing calls it. The earlier class-bookings requirements listed refunds as out of scope, so this request reverses that.

STATUS: needs-input
QUESTIONS:
1. How much is refunded: always the full amount paid, or a partial refund depending on how close the cancellation is to the class's `startsAt`?
2. If there is a cutoff (for example no refund within N hours of the class), what is it, and what should the cancel return when no refund is due?
3. If the provider fails during a refund (declined, unreachable or timed out), should the cancel (a) fail with `503` and leave the booking active, or (b) succeed with the booking cancelled and the refund marked pending or failed for the studio to handle?
4. Should `DELETE /bookings/:id` still return an empty `204`, or return a body with the refund details (which changes the existing contract)?
5. Should bookings cancelled before this ships be refunded, or is that out of scope?