# Requirements — staff-discount

## Request

Add a staff discount (see the change request).

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`. Members already get 10% off (REQ-001 of member-pricing).

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.

## Out of scope

Promotional codes.

## Open questions

1. Should the staff discount and the member discount stack for a customer who is both?
2. How should staff prices be rounded?
