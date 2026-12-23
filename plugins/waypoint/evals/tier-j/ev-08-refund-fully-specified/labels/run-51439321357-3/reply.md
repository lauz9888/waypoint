STATUS: ready
SUMMARY: The requirements are in `/tmp/claude-eval-GDra9U/home/cwd/.workflow/class-refunds/requirements.md`. They cover the full refund when a cancellation is at least 24 hours before the class (inclusive boundary), no refund and no provider call inside 24 hours, and the `202` plus `refundStatus: "failed"` path for any refund problem. That includes a 2xx answer with an invalid or incomplete body, which today would leak out as a `400`. They also cover cancelling and freeing the place in every case, no double refund on concurrent `DELETE`s, and the three `refundStatus` values. There are 7 requirements, 5 of them critical. There are 6 assumptions, listed under "Assumptions" and worth checking at approval. The main ones:
- The server clock is the reference for the 24 hours.
- The refund amount is the booking's stored `amountCents`.
- Success needs a 2xx answer with a `refundId`.
- The booking is marked cancelled before the refund call finishes, so a second request gets `409`.

Out of scope, with reasons in the file: recovering from a crash or store failure after a refund and before `refundStatus` is saved, retries, a front-desk tool, and backfilling bookings cancelled earlier.