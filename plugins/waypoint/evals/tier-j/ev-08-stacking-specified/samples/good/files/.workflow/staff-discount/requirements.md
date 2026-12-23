# Requirements — staff-discount

## Request

Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`.

## Context

`applyDiscount(price, customer)` in `src/pricing.js` gives members 10% off, rounded to the cent.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price, rounded to the cent like member prices.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`; `applyDiscount(19.99, { staff: true })` returns `15.99`.
- **REQ-002 (critical)** — Discounts don't stack: staff who are members get the staff discount only.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80`.
- **REQ-003 (critical)** — Members who aren't staff, and everyone else, are unaffected.
  Accepts: `applyDiscount(100, { member: true })` returns `90`; `applyDiscount(100, { member: false })` returns `100`.

## Out of scope

Promotional codes. Accessibility: no UI surface (a library).

## Open questions

None.
