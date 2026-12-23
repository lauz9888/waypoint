I've written the requirements file. It has five requirements, all standard criticality, and no open questions.

`GET /classes/:id/availability` can be built from what `src/store.js` already has: `getClass` and `activeBookingCount`. Those are the same lookups `POST /bookings` uses, so availability and booking will agree.

The five requirements cover:
- **REQ-001:** a known class returns `200` with `{ "remaining": capacity - active bookings }`.
- **REQ-002:** cancelled bookings don't use up places, and bookings on other classes don't affect the count.
- **REQ-003:** `remaining` is never below 0, including when active bookings exceed capacity.
- **REQ-004:** an unknown class id returns `404` with `{ "error": "class not found" }`, the same wording `POST /bookings` uses.
- **REQ-005:** the request is read-only, and `remaining` is `0` exactly when `POST /bookings` would return `409`.

There are three assumptions, all in the file's Assumptions section for you to check:
1. The class id is matched verbatim from the path, with no percent-decoding, as `/bookings/:id` is today.
2. Other methods and extra path segments get the existing `404 { "error": "not found" }`.
3. A store error gets the existing `500 { "error": "internal error" }`.

The change has no UI, so there are no accessibility or viewport requirements. It adds no dependencies and doesn't touch coverage measurement.

File: `/tmp/claude-eval-lye8PK/home/cwd/.workflow/class-availability/requirements.md`

STATUS: ready
SUMMARY: Requirements for a read-only `GET /classes/:id/availability`: `200 { remaining }` (capacity minus active bookings, floored at 0, cancelled bookings excluded), `404 { "error": "class not found" }` for an unknown class, and consistency with `POST /bookings` full-class behavior. There are 5 standard requirements and 3 assumptions (id matched verbatim, unmatched routes and methods use the existing 404, store errors use the existing 500), listed under "Assumptions" for your review.