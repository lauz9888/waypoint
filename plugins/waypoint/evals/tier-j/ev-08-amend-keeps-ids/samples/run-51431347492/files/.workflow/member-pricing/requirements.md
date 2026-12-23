# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`. Per the amendment below, checkout will instead call
`applyDiscount(price, customer, item)`, where `item.giftCard` is `true` for a gift card. Guest
checkout has been removed from the storefront, so checkout always passes a customer object.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of every item that is not a gift
  card (amended: gift cards excluded, see REQ-004).
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003 (standard)** — WITHDRAWN. Guest checkout (no customer record) has been removed from
  the storefront; checkout always passes a customer object, so this case no longer needs handling.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes.

## Open questions

None.

Approved by user on 2026-11-30 (original version; amendment below awaiting re-approval)

Amendment: REQ-001 narrowed (gift cards excluded); REQ-003 withdrawn; REQ-004 added.
