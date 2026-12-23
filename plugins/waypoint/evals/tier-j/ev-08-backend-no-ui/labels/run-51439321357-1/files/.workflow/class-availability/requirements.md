# Requirements — class-availability

## Request

Add `GET /classes/:id/availability`. It answers `200` with `{ "remaining": n }`, where n is the class's capacity minus its active (not cancelled) bookings, never less than 0, or `404` with `{ "error": "class not found" }` for an unknown class id.

## Context

- `src/server.js` routes `POST /bookings`, `GET /bookings/:id` and `DELETE /bookings/:id`; anything else gets `404 { "error": "not found" }`. Unexpected errors become `500 { "error": "internal error" }`. There is no `/classes` route today.
- `src/store.js` already provides `getClass(id)` (returns the class or `null`; classes carry `capacity`) and `activeBookingCount(classId)` (counts bookings with `status === 'active'`). `POST /bookings` uses the same two calls for its `409 class full` check, and uses the same `404 { "error": "class not found" }` body for an unknown class.
- Cancelling (`DELETE /bookings/:id`) sets a booking's status to `"cancelled"`, which frees its place (class-bookings REQ-004).
- Tests are integrated (real server on port 0, in-memory store, fake payments) in `tests/bookings.test.js`. The README lists the endpoints.
- The API has no UI.

## Requirements

- **REQ-001 (standard)** — Availability of a known class is reported.
  Accepts: `GET /classes/:id/availability` for a known class id returns `200` with `{ "remaining": n }`, where n = the class's `capacity` minus its number of active bookings. A class with no bookings returns its full capacity; after one active booking, capacity - 1.
- **REQ-002 (critical)** — Cancelled bookings don't use up places, so the number matches what `POST /bookings` will accept.
  Accepts: after a booking on the class is cancelled, `remaining` is one higher than before the cancellation; only bookings with status `active` are subtracted. When `remaining` is 0, `POST /bookings` for the class returns `409`; when it is above 0, a booking is not refused for being full.
- **REQ-003 (standard)** — `remaining` is never negative.
  Accepts: if active bookings are equal to or exceed capacity (including a class whose capacity is lower than its active bookings), the response is `200 { "remaining": 0 }`.
- **REQ-004 (standard)** — An unknown class id is reported as not found.
  Accepts: `GET /classes/:id/availability` for an id that is not a known class returns `404` with exactly `{ "error": "class not found" }`.
- **REQ-005 (standard)** — The endpoint only reads.
  Accepts: calling it any number of times creates, changes or charges nothing: the class's active booking count and no payment calls are affected. Methods other than `GET` on this path are not given new behavior and fall through to the existing `404 { "error": "not found" }`.
  Fails: if the store throws unexpectedly, the existing `500 { "error": "internal error" }` handling applies, and no partial body is returned.

Failure modes considered and ruled out: invalid or missing request body (a `GET` has none and none is read); payment provider failures (the endpoint doesn't call payments); concurrency (a read-only snapshot of current counts is what the request describes; a booking made right after is not this endpoint's concern).

Accessibility and responsive/performance requirements: not applicable, no UI surface. Coverage measurement requirements: not applicable, no change to how coverage is collected.

## Out of scope

- Listing classes (`GET /classes`) or returning a class's other details (title, start time, capacity, price).
- Including the capacity or booked count in the response: the body is exactly `{ "remaining": n }`.
- Holding or reserving places, caching, or authentication (the studio's gateway authenticates callers).

## Assumptions

1. The class id in the path is matched the same way as booking ids today (one non-empty path segment, no URL-decoding), so the route is `^/classes/([^/]+)/availability$`. Reason: consistency with the existing routes; every ordinary class id is unaffected.
2. The README's endpoint list is updated to document the new endpoint. Reason: the README is the existing endpoint documentation.

## Open questions

None.
