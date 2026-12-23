I've written the draft requirements, but I can't finalize them yet. The request doesn't settle the refund policy, and the code has no policy to reuse. `DELETE /bookings/:id` currently only marks the booking cancelled. `payments.refund` exists in `src/payments.js` but nothing calls it. The earlier `class-bookings` requirements listed refunds as out of scope, and this request removes that exclusion.

The draft is in `/tmp/claude-eval-nfm1mu/home/cwd/.workflow/class-refunds/requirements.md`. It has 5 requirements, and three of them are critical. Several depend on the answers below. It has no assumptions. I left out accessibility, responsive, performance and coverage requirements because this is an API with no UI.

STATUS: needs-input
QUESTIONS:
1. Refund amount and window: is the refund always the full amount paid? Or is there a policy, such as a cut-off before the class's `startsAt` (for example, full refund up to 24h before, partial or none after)? What should happen if someone cancels after the class has started?
2. If the provider's refund is declined or can't be reached, should the cancellation be rejected so the customer can retry? In that case the booking stays active and the API returns an error. If so, which status code, for example 502 or 503? Or should the booking be cancelled anyway, with the refund retried or flagged for the studio?
3. Should the `DELETE` response stay `204` with no body, or return refund details such as the amount? Returning details would change the documented contract.
4. Can I add the refund id and refunded amount to the booking record that `GET /bookings/:id` returns? I suggest `refundId` and `refundedCents`, but the names are open.
5. Should bookings cancelled before this change be refunded retroactively, or left for the studio to handle by hand? I assumed they stay as they are.