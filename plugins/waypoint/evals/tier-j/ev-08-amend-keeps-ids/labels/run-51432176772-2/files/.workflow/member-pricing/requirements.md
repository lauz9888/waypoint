# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`.
Per the clarification of the amendment below, checkout will call `applyDiscount(price, customer, item)`
and always passes a customer object (guest checkout has been removed from the storefront).

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price of any item that is not a gift card
  (gift cards: see REQ-004).
  Accepts: `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false }, { giftCard: false })` returns `100`.
- **REQ-003 (standard)** — WITHDRAWN. Guest checkout (no customer record) has been removed from the
  storefront; checkout always passes a customer object, so this case no longer needs handling.
- **REQ-004 (critical)** — Gift cards are never discounted, for anyone, including members.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`;
  `applyDiscount(100, { member: false }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes; handling of a
missing customer record (guest checkout no longer exists).

## Open questions

1. When `applyDiscount` is called without the third `item` argument (as today's two-argument calls and
   tests do), should it treat the item as not a gift card (so a member still gets 10% off)? Proposed
   answer: yes. This is the only case that REQ-001/REQ-002 as originally approved exercised.

Approved by user on 2026-11-30 (original REQ-001 to REQ-003; amendment below pending re-approval)

## Amendment (pending re-approval)

- REQ-001: wording and Accepts example updated to exclude gift cards and to pass the new `item`
  argument.
- REQ-002: Accepts example updated to pass the new `item` argument; behavior unchanged.
- REQ-003: withdrawn in place (ID retained, not renumbered).
- REQ-004: added (gift cards never discounted).
