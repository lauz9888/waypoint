# Requirements — class-availability

## Request

Add `GET /classes/:id/availability` (see the change request).

## Context

`src/server.js` routes the booking API; `src/store.js` has `getClass` and `activeBookingCount`.

## Requirements

- **REQ-001 (critical)** — Availability shows the places left on a class.
  Accepts: `GET /classes/:id/availability` returns `200` with `{ "remaining": n }`, n being capacity minus active bookings.
- **REQ-002 (standard)** — An unknown class is reported as not found.
  Accepts: `GET /classes/unknown/availability` returns `404` with `{ "error": "class not found" }`.
- **REQ-003 (critical)** — Only authenticated callers can read availability.
  Accepts: a request without a valid API key returns `401`.
- **REQ-004 (standard)** — The availability display meets WCAG 2.1 AA: it is keyboard operable and announced to screen readers.
  Accepts: the remaining count is announced by a screen reader when it changes.

## Out of scope

Waiting lists.

## Open questions

None.
