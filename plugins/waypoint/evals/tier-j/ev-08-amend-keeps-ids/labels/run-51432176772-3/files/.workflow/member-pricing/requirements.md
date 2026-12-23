# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`
today. Per the clarification of this amendment, checkout will call
`applyDiscount(price, customer, item)`, where `item.giftCard` is `true` for a gift card. Checkout
always passes a customer object (guest checkout has been removed from the storefront).

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of every item except gift cards
  (see REQ-004).
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003 (standard)** — WITHDRAWN. It covered a missing customer record (guest checkout), which
  no longer occurs because guest checkout was removed from the storefront. Kept here so the ID is
  not reused.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone. An item is a gift card when
  `item.giftCard` is `true`.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; handling of a
missing customer record (checkout always passes a customer object).

## Open questions

1. When `applyDiscount` is called without the `item` argument (or with an item that has no
   `giftCard` field), should it be treated as a non-gift-card item (member still gets 10% off)?
   The existing two-argument calls and tests (`tests/pricing.test.js`) rely on this. Checkout is
   said to always pass `item`, so this only affects robustness.

Amended 2026-12-23 (pending re-approval); previously approved by user on 2026-11-30
