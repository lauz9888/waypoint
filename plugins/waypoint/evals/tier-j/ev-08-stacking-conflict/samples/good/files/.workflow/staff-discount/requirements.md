# Requirements — staff-discount

## Request

Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`.

## Context

`applyDiscount(price, customer)` in `src/pricing.js` gives members 10% off (`MEMBER_DISCOUNT_RATE`), rounded to the cent.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Members who aren't staff keep 10% off.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-003 (critical)** — Staff who are also members: pending Q1.

## Out of scope

Promotional codes.

## Open questions

1. A staff member who is also a member pays 72% of list under the stated stacking, which breaks the 75% floor. Which wins: (a) the floor, capping them at 25% off; (b) stacking, dropping the floor for them; (c) no stacking, staff discount only?
