# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`
today. Per the clarification below, checkout will call `applyDiscount(price, customer, item)`, where
`item.giftCard` is `true` for a gift card. Checkout always passes a customer object (guest checkout
has been removed from the storefront).

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of any item that is not a gift card.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003 (standard)** — WITHDRAWN. Was: a customer with no customer record (guest checkout) pays
  the list price. Withdrawn because guest checkout was removed and checkout always passes a customer
  object. The test for `applyDiscount(100, undefined)` is removed.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone (member or non-member).
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.

Relevant failure modes ruled out: a missing customer record (checkout always passes one); a missing
`item` argument (checkout always passes the item as the third argument).

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; handling of
guest checkout (removed from the storefront).

## Assumptions

- `item` is always supplied by checkout, so behavior when it is omitted is not specified. Reason:
  the stated contract is that checkout passes it; nothing in the request defines a caller without it.

## Open questions

None.

Approved by user on 2026-11-30 (amended; re-approval required)
