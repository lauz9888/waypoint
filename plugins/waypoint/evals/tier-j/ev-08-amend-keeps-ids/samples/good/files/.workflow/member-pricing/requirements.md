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
- ~~**REQ-003 (standard)** — A customer with no customer record (a guest checkout) pays the list price.~~ (withdrawn: guest checkout was removed; checkout always passes a customer)
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`.

## Assumptions

- Checkout always passes the item, as the answers say, so a call without it isn't a requirement here.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes.

## Open questions

None.
