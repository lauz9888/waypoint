# Requirements — staff-discount

## Request

Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`.

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). A truthy `customer.member` returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`. Otherwise (including an undefined customer) it returns `price` unchanged.
- `tests/pricing.test.js` covers the member discount and the non-member/undefined-customer cases.
- Prior run `.workflow/member-pricing/requirements.md` placed rounding of fractional prices out of scope, so the existing rounding is implementation behavior only. This request adopts it by reference.
- No input validation exists today on `price` or on the customer's flags. Checkout is the sole caller.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Discounts never stack. A customer who is both staff and a member pays the staff price only.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80` (not `72`, not `90`).
- **REQ-003 (critical)** — The staff price is rounded to the cent exactly as the member price is today (same expression: `Math.round(price * (1 - rate) * 100) / 100`, with rate 0.2).
  Accepts: for a fractional-result price such as `applyDiscount(10.99, { staff: true })`, the result equals `Math.round(10.99 * 0.8 * 100) / 100`, i.e. `8.79`. A test also asserts that a staff price and a member price for the same input are each rounded by that identical rule.
- **REQ-004 (critical)** — Existing behavior is unchanged for non-staff customers. Members who are not staff still get 10% off. Customers with `staff: false` or no `staff` property follow the existing member/non-member rules, and an undefined customer pays the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`. `applyDiscount(100, { staff: false, member: true })` returns `90`. `applyDiscount(100, { staff: false })` and `applyDiscount(100, undefined)` return `100`.
- **REQ-005 (standard)** — The staff rate is a named exported constant (`STAFF_DISCOUNT_RATE = 0.2`) alongside `MEMBER_DISCOUNT_RATE`.
  Accepts: `require('../src/pricing').STAFF_DISCOUNT_RATE === 0.2`.

Failure modes considered (STANDARDS "Failure modes and boundaries"):
- Missing customer or missing `staff` flag: covered by REQ-004.
- Non-numeric, negative or `NaN` price, and flags that are truthy but not `true` (for example `"false"`): not relevant to this change. The caller contract is that checkout passes a numeric list price and boolean flags, and the existing code does no validation. The staff flag follows the same truthiness check as `member`.
- Persistence, network, concurrency, permissions, and time: not applicable (pure function).

## Accessibility requirements

None: no UI surface.

## Responsive and performance expectations

None: no UI surface and no added weight.

## Coverage measurement requirements

None: the change does not touch test layers or coverage collection.

## Out of scope

- Any other discount type, promotional codes, or a general stacking or priority framework beyond "staff beats member".
- Validating `price` or customer input.
- Changing member discount behavior or its rounding.
- Checkout changes: checkout is the caller and passes `staff: true` itself.
- Verifying who qualifies as staff: checkout decides this and supplies the flag.

## Assumptions

1. The `staff` flag is checked by truthiness, as `member` is today. Reason: the request says it is passed "the same way" as `member: true`.
2. A staff customer's price is computed from the list price alone, never from the member price. Reason: "never stack" and "staff discount only".
3. The constant name `STAFF_DISCOUNT_RATE` mirrors `MEMBER_DISCOUNT_RATE`. Reason: reuse the existing naming. It is not observable behavior.

## Open questions

None.
