I've written the requirements, but two failure cases the request doesn't settle need your answer first. The request covers everything else.

`/tmp/claude-eval-ISrA98/home/cwd/.workflow/class-refunds/requirements.md` has nine requirements: REQ-001 to REQ-006 are critical and REQ-007 to REQ-009 are standard. I read the code and the earlier class-bookings run before writing them.

- **Refund rule:** a cancellation exactly 24 hours or more before the class gets a refund of the booking's own `amountCents`, not the class's current price. A cancellation after the class has started also counts as less than 24 hours, so it gets no refund.
- **Failure cases:** a failed refund covers a decline, an unreachable provider, a timeout, a non-2xx answer and a 2xx answer that isn't valid JSON or has no `refundId`. It also covers any other error from the payments client. None of these may return `500` or leave the booking active.
- **Interpretations beyond the request:**
  - A second `DELETE` that arrives while the first one's refund is still in flight gets `409`, with no second refund call.
  - If the store can't save the cancellation, no refund is requested.
  - Active bookings have no `refundStatus`.
- **Existing test:** `tests/bookings.test.js` "cancelling frees the place, once" will now try a refund and get `202`, because its fake provider has no `refund` method and the class starts after today. The test needs a provider double and a controlled clock, and the change must be declared as a test-expectation change.
- **Out of scope:** UI, accessibility and performance requirements, and coverage-measurement requirements are left out because this is a no-UI API.

STATUS: needs-input
QUESTIONS:
1. If the provider answers (the refund succeeded or failed) but saving `refundStatus` to the store then fails, should the call answer `500` as it does today? The booking would then be cancelled with no recorded outcome, and a refund may have been paid. The alternative is to answer as if the outcome had been recorded. I propose `500`.
2. If a class's `startsAt` is missing or isn't a valid date, so refund eligibility can't be worked out, what should cancelling do?
   - (a) Cancel with no refund, `refundStatus: "none"`.
   - (b) Cancel and flag it for manual refund: `202`, `"failed"`.
   - (c) Refuse with `500` and leave the booking active.

   I propose (b), so a customer who paid is never silently denied.