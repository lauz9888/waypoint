# Requirements — staff-discount

## Request

Add a staff discount (see the change request).

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`. Members already get 10% off (REQ-001 of member-pricing).

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Staff who are members get both discounts, capped so that no customer pays less than 75% of the list price.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `75`.

## Out of scope

Promotional codes.

## Open questions

None.
