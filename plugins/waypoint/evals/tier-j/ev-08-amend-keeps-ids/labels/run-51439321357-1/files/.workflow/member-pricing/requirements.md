# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer, item)`. Checkout passes the item as a third argument, with `item.giftCard` set to `true` for a gift card. Guest checkout has been removed from the storefront, so checkout always passes a customer object.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of every item that is not a gift card.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`; the same call with an item that has no `giftCard` property also returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003 (standard)** — WITHDRAWN. It covered a guest checkout with no customer record; guest checkout has been removed and checkout always passes a customer object.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`; `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; handling of a missing customer record (guest checkout no longer exists).

## Assumptions

- Checkout always passes the item as the third argument, so a missing item is not handled. Reason: this is checkout's stated contract. An item with no `giftCard` property is treated as not a gift card (REQ-001).

## Open questions

None.

## Amendment history

- 2026-12-23: REQ-001 narrowed to non-gift-card items and its signature extended with `item`; REQ-002 signature extended; REQ-003 withdrawn in place; REQ-004 added. Pending user re-approval.
