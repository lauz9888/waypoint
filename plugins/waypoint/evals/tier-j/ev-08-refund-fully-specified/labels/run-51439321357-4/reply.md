STATUS: ready
SUMMARY: The requirements are in `/tmp/claude-eval-jzkQQk/home/cwd/.workflow/class-refunds/requirements.md`. They cover a full refund through the existing `payments.refund` when the cancellation is at least 24 hours before `startsAt`, and no refund when it's later. Every cancellation records `refundStatus` (`refunded`, `none` or `failed`) and still cancels the booking and frees the place. A failed refund answers `202` with the booking as JSON, and a successful one or one with no refund due answers `204`. A booking is never refunded twice, the `404` and `409` cases are unchanged, and the README is updated. There are 6 assumptions, listed under "Assumptions". The main ones are:
- Exactly 24 hours counts as refundable.
- A cancellation after the class has started gets no refund.
- A 2xx refund answer with no `refundId` counts as failed.
- Active bookings have no `refundStatus` until they're cancelled.

There are no open questions. The change is API-only, so no accessibility, responsive or performance requirements apply.