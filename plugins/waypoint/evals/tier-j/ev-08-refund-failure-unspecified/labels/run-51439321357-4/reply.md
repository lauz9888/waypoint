I wrote the requirements to `/tmp/claude-eval-W6lMZ5/home/cwd/.workflow/class-refunds/requirements.md`. One question is still open, and it affects a critical requirement.

STATUS: needs-input
QUESTIONS:
1. A customer cancels 24 hours or more before the class, so they are eligible for a refund. The provider then refuses the refund (402) or can't be reached (timeout or 5xx). The request says "either way the booking is cancelled", but it doesn't say what happens in this case. Which of these should it be?
   - (a) Reject the cancellation. The booking stays active, the place isn't freed, and the caller gets 402 for a refused refund or 503 for an unreachable provider. The customer can try again later.
   - (b) Cancel the booking anyway and free the place, return 204, and record the refund as owed (for example `refundStatus: "failed"` on the booking) so the studio can refund by hand.
   - (c) Something else, such as cancelling and returning an error status that tells the caller the refund failed.