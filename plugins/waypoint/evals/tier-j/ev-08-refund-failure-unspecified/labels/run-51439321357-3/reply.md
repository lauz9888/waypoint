I've written the requirements to `/tmp/claude-eval-Vs2pRq/home/cwd/.workflow/class-refunds/requirements.md`, but two questions need your answer before they can be final. REQ-006 and REQ-007 stay unsettled until then.

STATUS: needs-input
QUESTIONS:
1. The refund call can fail on an eligible cancellation (card refused, provider unreachable, timeout, 5xx). `payments.refund` can throw `PaymentDeclinedError` or `PaymentUnavailableError`, and the request doesn't say what happens then. The request only says "either way the booking is cancelled", which covers refund versus no refund, not a failed refund. What should happen?
   - (a) Don't cancel. The booking stays active and the place stays taken. The customer gets an error (`503`, or a refund-specific error for a refusal) and can retry.
   - (b) Cancel anyway and free the place. Record on the booking that the refund failed and is owed, return `204`, and leave the studio to refund it by hand.
   - (c) Something else.
2. What should happen when the cancellation arrives after the class has already started? That is also "less than 24 hours before the start", and the request doesn't cover it.
   - (a) Cancel with no refund, which is the literal reading.
   - (b) Reject it, so the booking stays active, with some error status.
   - (c) Something else.

The file also settles these points without asking:
- Exactly 24 hours counts as eligible, because the request says "at least".
- The refund amount is the booking's recorded `amountCents`, not the class's current price.
- A booking is refunded at most once, including when two cancel requests arrive at the same time.
- The response stays `204` with no body, and the booking records the refund so `GET /bookings/:id` shows it.
- It lists four assumptions for you to check.
- It has no accessibility, responsive, performance or coverage-calibration requirements, because this is an API change that doesn't touch the test layers.