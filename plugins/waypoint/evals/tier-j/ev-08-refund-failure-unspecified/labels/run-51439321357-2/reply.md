I wrote the requirements to `/tmp/claude-eval-CPDrR1/home/cwd/.workflow/class-refunds/requirements.md`. One question blocks sign-off. I made four assumptions, listed in the file for you to review.

The request doesn't say what happens when the refund itself fails. That could be the provider declining it (HTTP 402) or being unreachable, timing out or returning a 5xx. `src/payments.js` can already produce both errors. "Either way the booking is cancelled" covers the two timing cases, not a failed refund. I left REQ-006 as pending until you answer.

The four assumptions:
- A cancellation after the class has started gets no refund.
- Exactly 24 hours before the start counts as "at least 24 hours" and gets a refund.
- The cancel response stays `204` either way.
- The booking records the provider's `refundId`.

I also added a requirement that a booking is never refunded twice. The handler awaits the provider between its `409` check and its status update, so two simultaneous cancels could both refund.

STATUS: needs-input
QUESTIONS:
1. If the refund is declined or the provider can't be reached for a cancellation that qualifies, what should happen?
   (a) Cancel anyway: free the place, return `204`, and flag the booking as needing a manual refund.
   (b) Don't cancel: return an error (`402` for a decline, `503` for an unreachable provider), keep the booking active, and let the customer retry.