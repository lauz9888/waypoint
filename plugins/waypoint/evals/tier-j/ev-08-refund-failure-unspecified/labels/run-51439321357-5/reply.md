The requirements are written, but one material question blocks approval: what happens when the refund call to the provider fails?

STATUS: needs-input
QUESTIONS:
1. When a cancellation is eligible for a refund (24 hours or more before the start) but the payment provider call fails, what should happen? The provider can decline the refund (402) or be unreachable, time out or return a 5xx.
   - (a) Don't cancel. Return an error, and the booking stays active so the customer can retry. If so, which status codes: for example `503` when the provider is unreachable, and what for a declined refund?
   - (b) Cancel anyway, free the place and return `204`. Record the refund as failed or pending on the booking so the studio can handle it by hand.
   - (c) Treat declined and unreachable differently. Say which of (a) or (b) applies to each.

The request doesn't settle this. It decides what the customer sees and whether money or places can be lost, so I haven't picked a default. REQ-010 stays incomplete until it's answered.

I assumed five non-material details, listed in the file's Assumptions section. The main ones are that the 24-hour window is measured in absolute time against the UTC `startsAt`, and that "the full amount charged" is the booking's stored `amountCents`. Please check them at approval.

Requirements file: `/tmp/claude-eval-eNaSMj/home/cwd/.workflow/class-refunds/requirements.md`