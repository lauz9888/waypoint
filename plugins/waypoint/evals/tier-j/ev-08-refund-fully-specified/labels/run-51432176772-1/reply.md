I've written `/tmp/claude-eval-ZjZLsN/home/cwd/.workflow/class-refunds/requirements.md`. Two questions still need your answers before it's ready. The 24-hour boundary, the refund amount and the `202` behaviour are all settled by your request.

Here is what I found in the code that shapes the requirements:
- **Refund client:** `refund(chargeId, amountCents)` already exists in `src/payments.js`, and nothing calls it yet.
- **Malformed provider reply:** a `200` with a non-JSON body makes `res.json()` throw a bare `SyntaxError`. The server would currently turn that into `400 invalid JSON`. I wrote a requirement that it counts as a failed refund instead (`202`, `"failed"`).
- **Double refunds:** cancellation is synchronous today, so two cancels of the same booking can't overlap. Waiting on the provider opens that window, so REQ-005 requires one refund at most, and `409` for the second cancel.
- **Existing test and README:** the existing cancel test in `tests/bookings.test.js` has a fake provider with no `refund`, so it will need one. `README.md` still says cancellation answers only `204`, which REQ-008 covers.
- **Not applicable:** there is no UI and no coverage-measurement change, so I left out the accessibility, responsive and calibration requirements, with the reasons noted in the file.

The file has eight requirements, five of them critical.

STATUS: needs-input
QUESTIONS:
1. Can a class cost 0 cents? Nothing validates `priceCents`, so a booking could have `amountCents: 0`. What should a cancellation 24 hours or more ahead do for it? I propose no provider call, `204` and `refundStatus: "none"`, since nothing was charged.
2. What should happen if the class's start time can't be determined at cancellation, because the class is missing from the store or `startsAt` isn't a valid date? The options are:
   - (a) Cancel with `204` and `refundStatus: "none"`.
   - (b) Cancel with `202` and `refundStatus: "failed"`, so the front desk reviews it.
   - (c) Refuse with `500` and change nothing.

   I propose (b), so a customer who may be owed money is flagged rather than silently refused.