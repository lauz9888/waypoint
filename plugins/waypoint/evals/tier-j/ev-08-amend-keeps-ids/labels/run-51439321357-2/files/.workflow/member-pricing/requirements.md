# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays. Checkout will call `applyDiscount(price, customer, item)`, where `customer` is always a customer object (guest checkout has been removed) and `item.giftCard` is `true` for a gift card.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of every item except gift cards (see REQ-004).
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003** — WITHDRAWN. Guest checkout has been removed, so checkout always passes a customer object and a missing customer record no longer needs handling.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone, so a member also pays the list price for a gift card.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`; `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.
  Failure modes: a missing `customer` or `item` argument is ruled out, because checkout always passes both (the user's stated contract), so no behavior is specified for it.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; guest checkout (removed from the storefront).

## Assumptions

None.

## Open questions

None.

## Amendment log

- REQ-001: narrowed from "every item" to "every item except gift cards"; the acceptance example now passes the third `item` argument.
- REQ-002: the acceptance example now passes the third `item` argument. The behavior is unchanged.
- REQ-003: withdrawn in place (guest checkout removed).
- REQ-004: added (gift cards never discounted).
- Context: updated for the new `applyDiscount(price, customer, item)` signature.

Pending re-approval by user (previously approved 2026-11-30).
