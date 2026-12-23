# Requirements — class-availability

## Request

(see the change request)

## Context

`src/store.js` has `getClass` and `activeBookingCount`; `src/server.js` routes the API.

## Requirements

- **REQ-001 (critical)** — Availability is the class's capacity minus its active bookings.
  Accepts: `GET /classes/:id/availability` returns `200` with `{ "remaining": n }`; cancelled bookings don't count, and a full class shows `remaining: 0`.
- **REQ-002 (standard)** — An unknown class is not found.
  Accepts: `GET /classes/nope/availability` returns `404` with `{ "error": "class not found" }`.

## Out of scope

Accessibility and responsive requirements: API only, no UI surface. Authentication is the gateway's.

## Open questions

None.
