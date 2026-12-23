I've drafted the requirements, but four questions block approval. The draft is in `/tmp/claude-eval-EDy65G/home/cwd/.workflow/class-refunds/requirements.md`.

It covers six requirements, four of them critical:
- A cancellation at least 24 hours before the start refunds the booking's `amountCents` once, through the existing `payments.refund` (unused today).
- A later cancellation gets no refund.
- A booking is never refunded twice, including two cancellations arriving together.
- Cancel keeps its current responses.
- The 24-hour rule uses the class's `startsAt` and a clock that tests can control.

Exactly 24 hours counts as refundable. The UI, accessibility and coverage-calibration sections don't apply, because this is an API with no UI and no change to coverage measurement. REQ-004 (what happens when the refund fails) is a placeholder until question 1 is answered.

STATUS: needs-input
QUESTIONS:
1. If the refund fails on an eligible cancellation (the provider declines it, is unreachable, times out or answers 5xx), what should happen?
   - (a) Cancellation fails with `503`, or `402` if declined. The booking stays active and the customer can retry.
   - (b) The booking is cancelled and its place freed, `204` is returned, and the booking is marked "refund failed" so the studio can refund it by hand.
   - (c) Something else.
2. Should cancelling a class that has already started be accepted with no refund (my assumption, since it is "less than 24 hours before the start"), or rejected?
3. After a successful refund, should the booking show `refundId` and `refundedCents` when read back through `GET /bookings/:id`? Bookings with no refund would have neither field.
4. If a booking's class can't be found in the store (it shouldn't happen), should cancel proceed without a refund and return `204` (my proposal), return `500`, or leave the booking active?