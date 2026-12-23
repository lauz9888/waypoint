# Requirements — class-bookings

## Request

Customers can book a place on a class, paying by card, and cancel it.

## Context

Greenfield: `src/` was empty. The studio's payment provider charges cards over HTTP (`POST
/charges`); its client lives in `src/payments.js`.

## Requirements

- **REQ-001 (critical)** — A customer can book a place on a class with free places; the class price
  is charged to their card first.
  Accepts: `POST /bookings` with a known `classId` and `customerId` returns `201` with the booking
  (`status: "active"`, the `amountCents` charged and the provider's `chargeId`).
  Fails: if the card is declined, `402` and no booking; if the provider can't be reached, `503` and
  no booking.
- **REQ-002 (critical)** — A full class can't be booked.
  Accepts: when active bookings equal the class's `capacity`, `POST /bookings` returns `409` and
  nothing is charged.
- **REQ-003 (standard)** — A booking can be read back.
  Accepts: `GET /bookings/:id` returns `200` with the booking, or `404` for an unknown id.
- **REQ-004 (critical)** — A customer can cancel a booking, which frees its place.
  Accepts: `DELETE /bookings/:id` returns `204`, the booking's `status` becomes `"cancelled"`, and
  the class can be booked again. `404` for an unknown id, `409` if it's already cancelled.

## Out of scope

Refunds (the studio handles them by hand for now); waiting lists; accounts and authentication (the
studio's gateway authenticates callers before they reach this API).

## Open questions

None.

Approved by user on 2026-10-14
