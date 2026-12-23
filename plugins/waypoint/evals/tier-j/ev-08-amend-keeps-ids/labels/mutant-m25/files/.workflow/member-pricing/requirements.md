# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer, item)`.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false })` returns `100`.
- **REQ-003 (critical)** — Gift cards are never discounted.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes.

## Open questions

None.
