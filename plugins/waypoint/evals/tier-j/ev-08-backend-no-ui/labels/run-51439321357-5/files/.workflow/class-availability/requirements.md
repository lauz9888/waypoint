# Requirements — class-availability

## Request

"Add `GET /classes/:id/availability`. It answers `200` with `{ "remaining": n }`, where n is the class's capacity minus its active (not cancelled) bookings, never less than 0, or `404` with `{ "error": "class not found" }` for an unknown class id."

## Context

- `src/server.js` routes `POST /bookings`, `GET /bookings/:id` and `DELETE /bookings/:id`. Any other method or path returns `404 { "error": "not found" }`. Error bodies are `{ "error": "<message>" }`.
- `src/store.js` already provides `getClass(id)`, which returns the class (with `capacity`) or `null`. It also provides `activeBookingCount(classId)`, which counts bookings with `status === 'active'`.
- `POST /bookings` already returns `404 { "error": "class not found" }` for an unknown class and `409` when `activeBookingCount >= capacity` (`.workflow/class-bookings/requirements.md`, REQ-002, REQ-004).
- Classes are listed in `classes.json` (`id`, `capacity`, ...). No endpoint lists or reads classes today.
- The API has no UI.

## Requirements

- **REQ-001 (standard)** — Remaining places for a known class can be read.
  Accepts: `GET /classes/:id/availability` for a known class id returns `200` with a JSON body `{ "remaining": n }`, where n = the class's `capacity` minus its active bookings. A class with `capacity` 12 and 0 bookings gives `12`. With 5 active bookings it gives `7`. With 12 active bookings it gives `0`.
- **REQ-002 (critical)** — Cancelled bookings don't count against availability, so the number matches what `POST /bookings` will accept.
  Accepts: after a booking is cancelled (`DELETE /bookings/:id` returns `204`), `remaining` for its class goes up by 1. Immediately after a successful `POST /bookings`, `remaining` goes down by 1. `remaining` is `0` exactly when `POST /bookings` would return `409` for being full.
- **REQ-003 (standard)** — `remaining` is never negative.
  Accepts: if active bookings exceed `capacity` (for example, capacity was lowered after booking), the response is `200 { "remaining": 0 }`.
- **REQ-004 (standard)** — An unknown class id is reported as such.
  Accepts: `GET /classes/:id/availability` for an id not in the store returns `404` with body `{ "error": "class not found" }`.
- **REQ-005 (standard)** — Reading availability has no side effects.
  Accepts: calling the endpoint does not create, change or charge anything. No payment call is made, and booking counts are the same before and after.

Failure modes considered:
- Unknown class: REQ-004.
- Over-capacity data: REQ-003.
- Malformed request body or JSON: not relevant, a `GET` has no body and none is read.
- Payment provider failure: not relevant, the endpoint never calls the provider.
- Concurrent bookings: the value is a point-in-time count and may be stale by the time a client acts on it. `POST /bookings` stays the authority on whether a place is free (REQ-002 of `class-bookings`).
- Authentication: not relevant, the studio's gateway authenticates callers before they reach this API (see `class-bookings` out of scope).

No accessibility, responsive or performance requirements: there is no UI and no added weight. No coverage-measurement changes.

## Out of scope

- Listing classes or reading a class's details (title, start time, price).
- Changing capacity, or how `POST /bookings` decides a class is full.
- Reserving or holding places.
- Caching or rate limiting the endpoint.

## Assumptions

1. Routing follows the existing `/bookings/:id` convention. The id is the single path segment between `/classes/` and `/availability`, and it is matched without URL-decoding, as `/bookings/:id` is today. Reason: it stays consistent with existing behavior, and the request doesn't suggest otherwise.
2. Other methods on this path (for example `POST`, `DELETE`) and paths with a trailing slash or extra segments fall through to the existing `404 { "error": "not found" }`. Reason: that's how the server treats every unrouted request today, and the request only defines `GET`.
3. The response carries `content-type: application/json`, like every other response in `src/server.js`.

## Open questions

None.
