I wrote `/tmp/claude-eval-nG7lFl/home/cwd/.workflow/class-refunds/requirements.md`. The request doesn't say what should happen when the payment provider fails an eligible refund, so I need your answer before the requirements are complete.

The file sets out five requirements: REQ-005 to REQ-009. REQ-009 is the one waiting on the open question. The rest cover what the request settles:
- **Refund eligibility:** A cancellation 24 hours or more before the class starts refunds the full amount charged, through the existing `payments.refund`. That includes exactly 24 hours.
- **No refund:** A cancellation under 24 hours before the start makes no refund call.
- **Cancel and free the place:** Either way the booking is cancelled and the place freed.
- **No double refund:** A second cancel returns 409 and makes no further refund call.

There are two assumptions, both in the Assumptions section. Timing is measured against the class's `startsAt` using the server clock. The 24-hour boundary is inclusive.

STATUS: needs-input
QUESTIONS:
1. When a refund is owed but the payment provider fails, what should happen? The failure is either a refusal (402) or the provider being unreachable, timing out or returning a 5xx. The options I see:
   - (a) Cancel the booking and free the place anyway, return 204, and record that the refund is outstanding.
   - (b) Don't cancel: leave the booking active and return 503 for unreachable or 5xx, or 402 for a refusal, so the customer can retry.
   - (c) Cancel the booking and free the place but return an error status, so the customer knows the refund didn't happen.
   - (d) Handle a refusal and an outage differently. If so, say how.
2. If you choose (a) or (c), how should an unpaid refund be recorded so the studio can follow it up and retry? For example, a `refundStatus` field on the booking, or just a log line.