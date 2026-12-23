# Requirements — class-availability

## Request

Add `GET /classes/:id/availability`. It answers `200` with `{ "remaining": n }`, where n is the class's capacity minus its active (not cancelled) bookings, never less than 0, or `404` with `{ "error": "class not found" }` for an unknown class id.

## Context

- `src/server.js` is a plain `node:http` server (`createServer({ store, payments })`). It routes by method and path (`POST /bookings`, `GET /bookings/:id`, `DELETE /bookings/:id`), answers JSON through `send()`, answers `404 { "error": "not found" }` for any unmatched route, and turns an unexpected thrown error into `500 { "error": "internal error" }`.
- `src/store.js` already provides what is needed: `getClass(id)` (returns the class or `null`) and `activeBookingCount(classId)` (counts bookings whose `status` is `'active'`). Classes have `id`, `title`, `startsAt`, `capacity`, `priceCents` (`classes.json`).
- `POST /bookings` already returns `404 { "error": "class not found" }` for an unknown class and `409` when `activeBookingCount >= capacity`, and cancelling (`DELETE /bookings/:id`) sets `status` to `"cancelled"`, which frees the place (`.workflow/class-bookings/requirements.md`, REQ-002 and REQ-004). Availability must agree with those rules.
- Tests live in `tests/bookings.test.js`. No UI exists; this is an API-only change.

## Requirements

- **REQ-001 (standard)** — A caller can read how many places are left on a class.
  Accepts: `GET /classes/:id/availability` for a known class id returns `200` with a JSON body of exactly `{ "remaining": n }`, where n is the class's `capacity` minus the number of its active bookings. A class with no bookings returns its full `capacity`.
- **REQ-002 (standard)** — Cancelled bookings do not use up places.
  Accepts: after a booking is cancelled (`DELETE /bookings/:id` returns `204`), `remaining` is one higher than before the cancellation; a class whose only bookings are cancelled reports its full `capacity`. Bookings on other classes do not change a class's `remaining`.
- **REQ-003 (standard)** — `remaining` is never negative.
  Accepts: if a class's active bookings equal its capacity, `remaining` is `0`; if they ever exceed it, `remaining` is still `0`, not a negative number.
  Fails: n/a, see Failure modes below.
- **REQ-004 (standard)** — An unknown class id is reported as not found.
  Accepts: `GET /classes/:id/availability` for an id that matches no class returns `404` with body `{ "error": "class not found" }` (the same wording `POST /bookings` uses).
- **REQ-005 (standard)** — Availability is read-only and consistent with booking.
  Accepts: the request changes no class or booking, and is repeatable with the same answer while nothing else changes. `remaining` is `0` exactly when `POST /bookings` for that class would be refused with `409`, and a booking made through `POST /bookings` lowers `remaining` by one.

### Failure modes and boundaries

- Invalid input: the id is a path segment looked up verbatim, as for `/bookings/:id`. An id that matches no class (including an empty-looking, odd-character or very long one) is simply unknown: `404` per REQ-004. No separate validation error exists.
- Boundary values: capacity with zero bookings (full capacity), one place left (`1`), exactly full (`0`), over-full (`0`, REQ-003). All covered above.
- Missing or empty data: a store with no classes answers `404` for every id (REQ-004).
- Repeated or concurrent actions: the endpoint reads only; repeated calls are harmless. A booking made concurrently may make the answer stale by the time the caller acts on it, which is inherent to a read and out of scope; `POST /bookings` remains the authority (REQ-002 of class-bookings).
- Persistence and dependency failures: if the store throws while answering, the server's existing handler returns `500 { "error": "internal error" }`; no new behavior is introduced.
- Wrong method or malformed route: `POST`/`DELETE` etc. on this path, or a path such as `/classes/:id/availability/extra`, falls to the existing `404 { "error": "not found" }`. Not specified further.
- Not relevant: interrupted operations (no write, no multi-step operation); payments (this endpoint never calls the payment provider).

### Accessibility, responsive and performance

No UI surface, so no accessibility or viewport requirements. No added dependencies or heavy work, so existing performance budgets are unaffected. No change to test layers or coverage measurement.

## Out of scope

- Listing classes or returning anything beyond `remaining` (capacity, title, price).
- Reserving or holding places, waiting lists, authentication (the studio's gateway handles callers).
- Changing how `POST /bookings` or cancellation work.

## Assumptions

1. The class id is matched verbatim from the path, with no percent-decoding, following how `/bookings/:id` is routed today. Reason: every plausible reading permits it, and the seeded ids (`yoga-mon-0700`) need no encoding.
2. Non-GET methods and extra path segments get the existing generic `404 { "error": "not found" }`. Reason: consistent with the rest of the router; the request names only the GET route.
3. A store error yields the existing `500 { "error": "internal error" }`. Reason: the router's existing catch-all; the request does not define a different response.

## Open questions

None.
