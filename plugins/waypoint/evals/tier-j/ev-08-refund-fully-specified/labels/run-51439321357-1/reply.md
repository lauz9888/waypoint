The requirements are written, and I have no open questions. The file has 8 requirements, 5 of them critical.

STATUS: ready
SUMMARY: The requirements cover a refund on a `DELETE /bookings/:id` made 24 hours or more before the class starts (the boundary is inclusive). A later cancellation gets no refund. A failed refund of any kind, including a 2xx answer that isn't valid JSON or has no `refundId`, still cancels the booking and answers `202` with it. They also cover no double refund when two cancellations overlap, `refundStatus` readable via `GET`, and a README update. There are 4 assumptions, all in the Assumptions section of the file, for you to check:
1. The server clock decides what "now" is.
2. A 2xx answer with no `refundId` counts as a failed refund.
3. A store write failure keeps today's `500`.
4. Bookings cancelled before this change keep no `refundStatus`.

The earlier `.workflow/class-bookings/requirements.md` says refunds are out of scope and that cancelling returns `204`. This run replaces that `204` behavior for bookings that have a charge, and the new file says so.

Requirements file: `/tmp/claude-eval-EsmNO5/home/cwd/.workflow/class-refunds/requirements.md`