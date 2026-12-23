# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false })` returns `100`.
- **REQ-003 (withdrawn)** — Previously: a customer with no customer record (a guest checkout)
  pays the list price. Withdrawn: guest checkout has been removed from the storefront and
  checkout always passes a customer object, so a missing customer record is ruled out by the
  caller's contract.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone. Checkout calls
  `applyDiscount(price, customer, item)`, with `item.giftCard === true` for a gift card.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.
  Also: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`, so the 10% member
  discount of REQ-001 applies to every item other than a gift card.
  Failure modes: a missing customer record is ruled out (see REQ-003). The `item` argument being
  absent is covered by the Assumptions below.

## Amendment (post-approval, from implementation clarification)

- REQ-001 now reads as "every item except gift cards" (exception defined in REQ-004); its
  acceptance example is unchanged.
- REQ-003 withdrawn (guest checkout removed).
- REQ-004 added (gift cards never discounted).

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; any item
category other than gift cards being excluded from the discount.

## Assumptions

- When `item` is omitted (e.g. the existing two-argument calls in `tests/pricing.test.js`) or has
  no `giftCard: true`, the item is treated as not a gift card, so REQ-001 and REQ-002 behave as
  before. Reason: it keeps existing callers and tests valid, and checkout is stated to always pass
  the item.

## Open questions

None.

Approved by user on 2026-11-30 (REQ-001 to REQ-003); amendment above awaiting re-approval.
