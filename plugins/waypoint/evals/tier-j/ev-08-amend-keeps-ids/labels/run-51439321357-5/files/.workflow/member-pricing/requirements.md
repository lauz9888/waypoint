# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout now calls `applyDiscount(price, customer, item)` (previously `applyDiscount(price, customer)`).

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false })` returns `100`.
- **REQ-003 (withdrawn)** — ~~A customer with no customer record (a guest checkout) pays the list
  price.~~ Withdrawn: guest checkout has been removed from the storefront, so checkout always
  passes a customer object. The ID is retired, not reused.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone. Checkout calls
  `applyDiscount(price, customer, item)`; an item with `item.giftCard === true` is a gift card.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.
- **REQ-005 (critical)** — Non-gift-card items keep the member/non-member pricing of REQ-001 and
  REQ-002 when the item argument is passed.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`;
  `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.

Note: "every item" in the request is read as every item except gift cards (REQ-004). REQ-001 and
REQ-002 still hold for the two-argument calls they cite.

Failure modes considered: a missing customer record and a missing `item` argument are ruled out by
the stated contract (checkout always passes a customer object and the item), so neither is
specified.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; guest checkout
(removed); any other non-discounted item categories.

## Open questions

None.

## Assumptions

None.

## Amendment 2026-12-23

- REQ-003 withdrawn in place (guest checkout removed). Its test in `tests/pricing.test.js` should be
  removed.
- REQ-004 and REQ-005 appended (gift cards never discounted; third `item` argument).
- Context updated: checkout now calls `applyDiscount(price, customer, item)`.
- REQ-001 and REQ-002 unchanged.

Awaiting user re-approval of the amendment (previous approval 2026-11-30 covered REQ-001 to
REQ-003 only).
