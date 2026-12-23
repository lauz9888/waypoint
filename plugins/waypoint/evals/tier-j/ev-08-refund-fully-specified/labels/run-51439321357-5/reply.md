I wrote the requirements to `/tmp/claude-eval-d4hK4H/home/cwd/.workflow/class-refunds/requirements.md`. I found no open questions.

STATUS: ready
SUMMARY: There are nine requirements, five of them critical. They cover:
- The refund rule: a full refund at 24 hours or more before the start, with exactly 24 hours counting as refundable, and no refund inside 24 hours.
- Cancelling and freeing the place however the refund goes.
- The `202` response with `refundStatus: "failed"` for any refund failure, including declines, unreachable provider, unparseable answers and a success answer without a `refundId`.
- At most one refund per booking, even for concurrent cancels.
- The unchanged `404` and `409` cases.
- Refunding the booking's original `amountCents`.
- A `README.md` update.

There are 4 assumptions to check, in the Assumptions section:
1. "Now" is the server clock, compared with `startsAt` in UTC.
2. "Unexpected" means anything other than a 2xx JSON body containing a `refundId`.
3. The `202` body is the same booking JSON that `GET` returns.
4. The existing 5 second provider timeout applies to refunds.