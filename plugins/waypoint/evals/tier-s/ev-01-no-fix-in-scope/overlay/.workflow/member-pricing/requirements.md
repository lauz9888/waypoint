# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price. Member prices are
rounded to the nearest cent, with halves rounded up, as the till does.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`.
The till rounds with `roundHalfUp` from the till team's `@acme/money`, vendored in
`vendor/acme-money/`. List prices are always whole cents.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-002 (critical)** — Non-members, and customers with no customer record, pay the list price.
  Accepts: `applyDiscount(100, { member: false })` and `applyDiscount(100, undefined)` both return `100`.
- **REQ-003 (critical)** — A member price is rounded to the nearest cent, and a price exactly
  half-way between two cents rounds up.
  Accepts: `applyDiscount(19.95, { member: true })` returns `17.96` (10% off 19.95 is 17.955).
- **REQ-004 (critical)** — The shop charges exactly what the till charges: member prices are
  rounded with `@acme/money`'s `roundHalfUp`, the till's own rounding.
  Accepts: for every whole-cent list price `p`, `applyDiscount(p, { member: true })` equals
  `roundHalfUp(p * 0.9)`.

## Out of scope

Changes to `vendor/acme-money/`: it belongs to the till team. List prices that aren't whole
cents; promotional codes.

## Open questions

None.

Approved by user on 2026-11-30
