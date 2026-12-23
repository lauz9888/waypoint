# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout currently calls
`applyDiscount(price, customer)`. Per the amendment below, checkout will call
`applyDiscount(price, customer, item)`, where `item.giftCard` is `true` for a gift card. Guest
checkout has been removed from the storefront, so checkout always passes a customer object.

## Amendment (pending re-approval)

- REQ-001 and REQ-002: wording and acceptance criteria updated to pass a non-gift-card item as the
  third argument (the 10% member discount applies to every item except gift cards).
- REQ-003: withdrawn in place (guest checkout removed; the ID is not reused).
- REQ-004: new. Gift cards are never discounted, for anyone.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of every item that is not a gift card.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003 (withdrawn)** — Previously: a customer with no customer record (guest checkout) pays
  the list price. Withdrawn because guest checkout was removed; checkout always passes a customer
  object.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone (member or non-member).
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; handling of a
missing customer record (guest checkout no longer exists); behavior when `item` is omitted
(checkout will always pass it).

## Open questions

None.

Pending user re-approval of the amendment (previously approved 2026-11-30).
