I wrote the requirements to `/tmp/claude-eval-94PVIf/home/cwd/.workflow/class-availability/requirements.md`. I didn't run any code.

STATUS: ready
SUMMARY: There are 5 requirements for `GET /classes/:id/availability`, built on the existing `store.getClass` and `store.activeBookingCount`.
- **Remaining places:** it returns `200 { "remaining": capacity - active bookings }`.
- **Cancelled bookings:** they don't count against availability, and `remaining` is 0 exactly when `POST /bookings` would return 409.
- **Never negative:** an over-booked class returns 0, not a negative number.
- **Unknown class:** it returns `404 { "error": "class not found" }`.
- **No side effects:** the endpoint doesn't charge or change anything.

There is no UI, so there are no accessibility or responsive requirements. There are 3 assumptions, all under "Assumptions". They are the id matching convention, the fall-through `404 { "error": "not found" }` for other methods and paths, and the JSON content-type. There are no open questions.