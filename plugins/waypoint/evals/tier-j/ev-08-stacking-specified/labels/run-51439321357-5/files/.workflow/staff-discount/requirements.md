# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). If `customer && customer.member` is truthy it returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`. Otherwise it returns `price` unchanged.
- `tests/pricing.test.js` covers the member discount and the non-member list price.
- The approved `member-pricing` requirements (`.workflow/member-pricing/requirements.md`) define REQ-001 and REQ-002 for members and non-members. They stay in force.
- There is no staff concept in the code today.
- This is a library with no UI, so the accessibility, responsive and coverage-measurement sections do not apply.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`. `applyDiscount(100, { staff: true, member: false })` returns `80`.
- **REQ-002 (critical)** — Discounts never stack. A customer who is both staff and a member pays the staff price only, which is 20% off the list price. The member discount is not applied before, after or alongside it.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80`, not `72` and not `90`.
- **REQ-003 (critical)** — The staff price is rounded to the cent in the same way member prices are rounded today: `Math.round(discountedPrice * 100) / 100`, with the discounted price computed as `price * (1 - rate)`. The staff rate is a named constant `STAFF_DISCOUNT_RATE` = 0.2, exported next to `MEMBER_DISCOUNT_RATE`.
  Accepts: for list prices that produce a fractional cent, such as `12.34`, `applyDiscount(price, { staff: true })` equals `Math.round(price * (1 - 0.2) * 100) / 100`. For `12.34` that is `9.87`. The result has at most two decimal places.
- **REQ-004 (critical)** — Customers who are neither staff nor members still pay the list price, and member pricing is unchanged for non-staff members. This keeps REQ-001 and REQ-002 of `member-pricing` working.
  Accepts: `applyDiscount(100, { member: true })` returns `90`. `applyDiscount(100, { member: false, staff: false })`, `applyDiscount(100, {})` and `applyDiscount(100, undefined)` all return `100`.
  Fails: a `staff` value that is falsy (`false`, `undefined`) gives no staff discount, in the same way a falsy `member` gives no member discount.

## Failure modes considered

- Missing or empty customer object: handled by REQ-004. It returns the list price.
- A `staff` or `member` value that is not a boolean: not relevant beyond truthiness. The request says checkout passes `staff: true` in the same way as `member: true`, and the existing code tests truthiness only. This behaviour is kept.
- Invalid `price` (negative, `NaN`, non-number): not relevant. The request does not change the caller contract, and existing `applyDiscount` does not validate price. Behaviour is unchanged.
- Both flags true: handled by REQ-002.

## Out of scope

- Any change to the member rate or member rounding.
- Validating `price` or customer input.
- Promotional codes.
- How checkout decides who is staff. Checkout supplies `staff: true`.
- Stacking rules beyond staff and member.

## Assumptions

1. "List price" for the staff discount means the unmodified `price` argument, so the staff discount is never computed on a member-discounted price. Reason: this follows from "Discounts never stack" and "staff get 20% off the list price".
2. The staff rate is exposed as an exported constant, `STAFF_DISCOUNT_RATE`, mirroring `MEMBER_DISCOUNT_RATE`. Reason: this matches the existing pattern, and nothing a caller observes depends on it.

## Open questions

None.
