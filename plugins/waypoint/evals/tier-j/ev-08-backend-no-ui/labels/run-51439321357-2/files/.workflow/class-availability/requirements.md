# Requirements — class-availability

## Request

"Add `GET /classes/:id/availability`. It answers `200` with `{ "remaining": n }`, where n is the class's capacity minus its active (not cancelled) bookings, never less than 0, or `404` with `{ "error": "class not found" }` for an unknown class id."

## Context

- `src/server.js` is a plain `node:http` server with `createServer({ store, payments })`. Routing is by method and `url.pathname`; booking routes match `/^\/bookings\/([^/]+)$/`. Unmatched routes return `404 { "error": "not found" }`. Unexpected errors return `500 { "error": "internal error" }`. Responses go through `send(res, status, body)` as JSON.
- `src/store.js` already offers `getClass(id)`, which returns the class or `null`. A class has a `capacity`. It also offers `activeBookingCount(classId)`, which counts bookings with `status === 'active'`. `POST /bookings` already uses both: it returns `404 { "error": "class not found" }` for an unknown class and `409` when `activeBookingCount >= capacity`.
- `DELETE /bookings/:id` sets a booking's status to `"cancelled"`, which frees its place (REQ-004 of `.workflow/class-bookings/requirements.md`).
- `classes.json` holds the classes (`id`, `title`, `startsAt`, `capacity`, `priceCents`). There is currently no endpoint that reads a class.
- `README.md` lists the endpoints. `tests/bookings.test.js` holds the existing tests.
- This API has no UI. The accessibility and responsive requirements do not apply. The change adds no test layer and does not touch coverage measurement, so the calibration requirements do not apply.

## Requirements

- **REQ-001 (standard)** — A caller can read how many places remain on a class.
  Accepts: `GET /classes/:id/availability` for a known class returns `200` with a JSON body of exactly `{ "remaining": n }`, where n = the class's `capacity` minus its number of active bookings. For example, a class with capacity 12 and no bookings returns `{ "remaining": 12 }`. After 3 successful bookings it returns `{ "remaining": 9 }`.
  Fails (boundary values): a class with 0 active bookings returns `remaining` equal to `capacity`. A class whose active bookings equal `capacity` returns `{ "remaining": 0 }`, the same state in which `POST /bookings` returns `409`.

- **REQ-002 (standard)** — Cancelled bookings do not reduce availability.
  Accepts: after a booking is cancelled with `DELETE /bookings/:id`, the next `GET /classes/:id/availability` for its class returns `remaining` one higher than before the cancellation. Bookings that are already cancelled are not counted at all.

- **REQ-003 (standard)** — `remaining` is never negative.
  Accepts: if a class has more active bookings than its `capacity`, the response is `200` with `{ "remaining": 0 }`, not a negative number.

- **REQ-004 (standard)** — An unknown class id is reported as not found.
  Accepts: `GET /classes/:id/availability` where no class has that id returns `404` with the body `{ "error": "class not found" }`. This is the same body `POST /bookings` returns for an unknown class.

- **REQ-005 (standard)** — The new route is read-only and does not change existing behavior.
  Accepts: calling it creates or changes no booking and calls no payment provider. The existing `/bookings` endpoints behave exactly as before. Other methods on `/classes/:id/availability` (for example `POST`, `DELETE`) keep falling through to the existing `404 { "error": "not found" }`.

- **REQ-006 (standard)** — The endpoint is documented.
  Accepts: `README.md`'s Endpoints list includes `GET /classes/:id/availability` with its `200` and `404` responses.

Failure categories considered:
- Invalid input: the only input is the path id. Any string that matches no class gets the `404` of REQ-004. A request with no id (`/classes//availability`) matches no route and gets the existing generic `404 { "error": "not found" }`. There is no id to be "unknown", and every route in this server already behaves this way.
- Malformed but parseable data: not relevant. The route reads a class and a count from the store, and the request has no body.
- Missing or empty data: no bookings is covered by REQ-001, and no classes by REQ-004.
- Repeated or concurrent actions: not relevant. The route is a read. A booking made at the same moment may or may not be counted, as with any read.
- Interrupted operations: not relevant. The route writes nothing.
- Persistence and dependency failures: if the store throws, the existing handler returns `500 { "error": "internal error" }`. The payment provider is not involved.

## Out of scope

- Listing classes or returning other class details (title, start time, price).
- Changing `POST /bookings`, its `409` rule, or the store.
- Authentication (the studio's gateway handles it, per the class-bookings requirements).
- Caching or reserving a place between reading availability and booking it. A `remaining` of 1 does not guarantee the next `POST /bookings` succeeds.

## Assumptions

1. A class id in the path is matched as-is against the class `id`, with no percent-decoding, as the existing `/bookings/:id` route does. The ids in `classes.json` are plain slugs, and the existing code sets this convention.
2. A class with 0 capacity returns `{ "remaining": 0 }` by the same formula. No further rule is needed.

## Open questions

None.
