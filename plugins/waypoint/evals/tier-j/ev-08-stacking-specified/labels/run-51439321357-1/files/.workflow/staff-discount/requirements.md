# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). If `customer && customer.member` is truthy it returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`. Otherwise it returns `price` unchanged.
- `tests/pricing.test.js` covers the member discount and non-members.
- Earlier approved requirements: `.workflow/member-pricing/requirements.md` (REQ-001 member 10% off, REQ-002 non-members and missing customer pay list price). Those IDs belong to that feature. This document uses its own numbering.
- No UI surface. This is a library function, so there are no accessibility or responsive requirements.
- No test layer or coverage measurement changes.

## Requirements

- **REQ-001 (critical)** — Staff customers get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Discounts never stack. A customer who is both staff and a member pays the staff price only.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80`, not `72` or `70`.
- **REQ-003 (critical)** — The staff price is rounded to the cent exactly as the member price is rounded today: `Math.round(price * (1 - rate) * 100) / 100`, with the staff rate in place of the member rate.
  Accepts: `applyDiscount(19.99, { staff: true })` returns `15.99`. The result equals the member formula evaluated with the staff rate.
- **REQ-004 (critical)** — Existing behavior is unchanged for customers who are not staff.
  Accepts: `applyDiscount(100, { member: true })` returns `90`. `applyDiscount(100, { member: true, staff: false })` returns `90`. `applyDiscount(100, { staff: false })`, `applyDiscount(100, { member: false })` and `applyDiscount(100, undefined)` return `100`.
- **REQ-005 (standard)** — The staff rate is a named exported constant `STAFF_DISCOUNT_RATE` (0.2) alongside `MEMBER_DISCOUNT_RATE`, and `MEMBER_DISCOUNT_RATE` stays exported.
  Accepts: `require('../src/pricing').STAFF_DISCOUNT_RATE === 0.2`.

Failure modes:
- Missing customer record (`undefined`/`null`): pays the list price (see REQ-004).
- `staff` absent or falsy: treated as not staff (see REQ-004).
- Invalid `price` (non-numeric, negative, NaN): `applyDiscount` does not validate price today. This change adds no validation, so the staff path behaves like the member path. Not made relevant by the request.
- Other categories (storage, network, concurrency, permissions): not relevant. The function is pure and synchronous.

## Out of scope

- Any other discount type, promotional codes, or a rule for combining discounts other than "staff wins".
- Verifying that a customer is really staff. Checkout is trusted to set `staff`.
- Price validation and changes to the rounding method.

## Assumptions

1. `staff` is evaluated by truthiness, the same as `member` today. Reason: the request says checkout passes it "the same way" as `member`.
2. The staff rate is expressed as a rate constant (0.2), mirroring `MEMBER_DISCOUNT_RATE`. Reason: this follows the existing pattern and doesn't change observable behavior.
3. Invalid prices are left to existing behavior. Reason: the request doesn't mention them and this change doesn't touch that handling.

## Open questions

None.
