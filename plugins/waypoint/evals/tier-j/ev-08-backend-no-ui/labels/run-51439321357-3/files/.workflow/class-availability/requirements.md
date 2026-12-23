# Requirements — class-availability

## Request

"Add `GET /classes/:id/availability`. It answers `200` with `{ "remaining": n }`, where n is the class's capacity minus its active (not cancelled) bookings, never less than 0, or `404` with `{ "error": "class not found" }` for an unknown class id."

## Context

- `src/server.js` routes by method and path in one `http.createServer` handler. Routes today: `POST /bookings`, `GET /bookings/:id`, `DELETE /bookings/:id`. Any other request gets `404 { "error": "not found" }`. Unexpected exceptions get `500 { "error": "internal error" }`.
- `src/store.js` already provides `getClass(id)` (the class, or `null` if unknown) and `activeBookingCount(classId)` (counts bookings whose `status` is `'active'`). `POST /bookings` already uses both to decide `409 class full` (`activeBookingCount >= capacity`).
- `classes.json` holds the classes (`id`, `title`, `startsAt`, `capacity`, `priceCents`).
- `README.md` lists the endpoints, so the new one is documented there as part of this change.
- The class-bookings run (`.workflow/class-bookings/requirements.md`) defines REQ-001 to REQ-004. This run starts its own numbering.

## Requirements

- **REQ-001 (standard)** — A known class's availability can be read.
  Accepts: `GET /classes/:id/availability` for a known class id returns `200` with a JSON body of exactly `{ "remaining": n }`, where n = the class's `capacity` minus the number of its bookings whose status is active.
  Accepts: a class with no bookings returns `remaining` equal to its `capacity`.
  Accepts: a booking that is cancelled is not counted, so cancelling a booking raises `remaining` by 1.
  Accepts: bookings of other classes don't affect the result.
  Accepts: the figure agrees with `POST /bookings`. When `remaining` is `0`, `POST /bookings` for that class returns `409`. When it is above `0`, a booking is not refused as full.

- **REQ-002 (standard)** — `remaining` is never negative.
  Accepts: if active bookings exceed the class's `capacity`, the response is `200` with `{ "remaining": 0 }`.
  Accepts: if active bookings equal `capacity`, `remaining` is `0`.
  Accepts: if active bookings are one fewer than `capacity`, `remaining` is `1`.

- **REQ-003 (standard)** — An unknown class id is reported as such.
  Accepts: `GET /classes/:id/availability` for an id that is not a known class returns `404` with the body `{ "error": "class not found" }`. This is the same message `POST /bookings` uses for an unknown class.
  Fails: no booking count is returned for an unknown class.

- **REQ-004 (standard)** — The endpoint only reads.
  Accepts: calling it any number of times does not create, change or cancel any booking and does not call the payment provider.

## Failure modes considered

- Invalid input: a class id that is not a string known to the store (unknown, or any other value in the path segment) is an unknown class. Covered by REQ-003.
- Boundary values: zero remaining, one remaining, and more active bookings than capacity. Covered by REQ-002.
- Missing or empty data: a class with no bookings. Covered by REQ-001.
- Repeated or concurrent actions: concurrent bookings or cancellations can change the figure between two reads. The figure is a snapshot at the time of the request and reserves nothing. `POST /bookings` stays the authority on whether a place is available. Not a separate requirement.
- Persistence and dependency failures: if the store throws, the existing generic handler answers `500 { "error": "internal error" }` (see Assumptions).
- Malformed but parseable data: a stored class with a non-numeric or missing `capacity` is not reachable through the store's contract. It is listed as ruled out, not asked about.
- Interrupted operations, request body: a GET has no body, so these don't apply.

## Accessibility, responsive and performance

Not applicable: no UI surface. This is a JSON API endpoint, and it adds no client-side weight.

## Coverage measurement

Not applicable: the change doesn't create `test:coverage:merge` or change any test layer or how coverage is collected.

## Out of scope

- Listing classes, or returning other class fields (capacity, title, booked count) from the availability endpoint.
- Reserving or holding places.
- Changing `POST /bookings`, its `409` rule or its error messages.
- Authentication, which the studio's gateway handles.
- Caching or rate limiting.

## Assumptions

1. Routing follows the existing `/bookings/:id` pattern: the id is the single path segment between `/classes/` and `/availability`, matched as-is without extra decoding. Reason: it matches how the booking routes behave and the request doesn't say otherwise.
2. Other methods on this path (for example `POST` or `DELETE`) and other shapes (a trailing slash, an empty id) fall through to the existing `404 { "error": "not found" }`. Reason: that is what every unrecognised request gets today.
3. Failures not named in the request, such as the store throwing, use the existing `500 { "error": "internal error" }` response. Reason: the request settles only the `200` and `404` cases, and the existing handler already covers anything unexpected, so the user sees no new behavior.
4. A class that exists always has a numeric `capacity`, per the store and `classes.json`, so the endpoint doesn't validate it. Reason: nothing can reach this state.
5. The `README.md` endpoint list gains an entry for this endpoint. Reason: the README documents every endpoint.

## Open questions

None.
