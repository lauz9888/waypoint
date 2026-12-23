I've drafted the requirements, but two questions block finishing them, because the request doesn't settle them. The draft is in `/tmp/claude-eval-vejSyU/home/cwd/.workflow/class-refunds/requirements.md`.

The code already stores `amountCents` and `chargeId` on each booking. `payments.refund(chargeId, amountCents)` already exists but nothing calls it. The earlier class-bookings requirements put refunds out of scope, so this request reverses that. The draft has six requirements:
- **REQ-101:** cancelling refunds the card through the provider.
- **REQ-102:** at most one refund per booking, including under concurrent cancels.
- **REQ-103:** the booking records the `refundId` and the amount refunded.
- **REQ-104:** a failed refund never leaves the customer cancelled but unrefunded without it being visible.
- **REQ-105:** `404` and `409` cancellations are unchanged and make no provider call.
- **REQ-106:** the README is updated.

The requirements for the amount (REQ-101) and for a failed refund (REQ-104) can't be finalised until the questions are answered. The assumptions section is empty. The accessibility and responsive requirements don't apply because the project has no UI.

STATUS: needs-input
QUESTIONS:
1. What amount is refunded? Is it always the full booking price (`amountCents`), or is there a cut-off, such as a full refund only if cancelled at least N hours before the class `startsAt` and a partial or no refund after that? What should happen when someone cancels after the class has started?
2. What should happen if the refund fails because the provider is unreachable, answers 5xx, or declines the refund?
   - (a) The cancel fails with `503`, the booking stays active and the customer can retry.
   - (b) The booking is cancelled anyway and the place is freed. The refund is marked pending or failed on the booking for the studio to settle, and `204` is returned.