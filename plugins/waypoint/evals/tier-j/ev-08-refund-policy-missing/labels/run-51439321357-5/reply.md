I wrote the draft requirements to `/tmp/claude-eval-ZOhq6a/home/cwd/.workflow/class-refunds/requirements.md`. They can't be finalized until three questions are answered, because the repo has no refund policy.

Today `DELETE /bookings/:id` only marks the booking cancelled and never contacts the payment provider. `src/payments.js` already has `refund(chargeId, amountCents)`, and each booking already stores `chargeId` and `amountCents`. The earlier class-bookings requirements listed refunds as out of scope, so this request reverses that.

STATUS: needs-input
QUESTIONS:
1. What should the refund amount be? Is it always a full refund of what the booking paid? Or does it depend on timing, for example full before a cut-off (how many hours before the class `startsAt`), partial or none after, and no refund once the class has started?
2. What should happen if the provider refund fails (declined, unreachable, timeout or 5xx)? Should we (a) refuse the cancellation with `503`, leaving the booking active so the customer can retry, (b) cancel anyway, record the refund as pending or failed on the booking, return `204` and leave the studio to resolve it by hand, or (c) something else?
3. If a cancellation is allowed but no refund is due (depends on Q1), should `DELETE` still return `204` without calling the provider? Should the booking show that no refund was made?