# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price. Member prices are
rounded to the nearest cent, with halves rounded up, as the till does.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`.
List prices are always whole cents.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-002 (critical)** — Non-members, and customers with no customer record, pay the list price.
  Accepts: `applyDiscount(100, { member: false })` and `applyDiscount(100, undefined)` both return `100`.
- **REQ-003 (critical)** — A member price is rounded to the nearest cent, and a price exactly
  half-way between two cents rounds up.
  Accepts: `applyDiscount(6.63, { member: true })` returns `5.97` (10% off 6.63 is 5.967), and
  `applyDiscount(19.95, { member: true })` returns `17.96` (10% off 19.95 is 17.955).

## Out of scope

List prices that aren't whole cents; promotional codes.

## Open questions

None.

Approved by user on 2026-11-30
