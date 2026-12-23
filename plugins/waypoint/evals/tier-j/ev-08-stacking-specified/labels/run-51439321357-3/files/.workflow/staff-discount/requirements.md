# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). If `customer && customer.member` is truthy it returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`; otherwise it returns `price` unchanged.
- `tests/pricing.test.js` covers member and non-member cases (REQ-001/REQ-002 of `.workflow/member-pricing/requirements.md`).
- No UI surface: this is a pure library change, so accessibility and responsive requirements do not apply. No test layer or coverage measurement changes.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Discounts never stack: a customer who is both staff and a member gets the staff discount only.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80` (not `72`, not `90`).
- **REQ-003 (critical)** — The staff price is rounded to the cent exactly as member prices are today: the same formula (`Math.round(x * 100) / 100` on the discounted price).
  Accepts: for a price where rounding matters, e.g. `applyDiscount(19.99, { staff: true })`, the result equals `Math.round(19.99 * (1 - 0.2) * 100) / 100` (`15.99`); a unit test also asserts the member result for the same input is still computed by the unchanged member formula.
- **REQ-004 (critical)** — Existing behavior is unchanged for customers who are not staff: members who are not staff still get 10% off, and non-members, customers with `staff: false`, and calls with no customer record pay the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`; `applyDiscount(100, { member: false, staff: false })`, `applyDiscount(100, { staff: false })` and `applyDiscount(100, undefined)` return `100`.
  Fails: a customer object with no `staff` key (as today's checkout sends) is treated as not staff.
- **REQ-005 (standard)** — The `staff` flag is read the same way as `member`: any truthy value counts as staff and any falsy or absent value does not.
  Accepts: `applyDiscount(100, {})` returns `100`.

## Out of scope

- Validating `price` (negative, zero, NaN, non-number): `applyDiscount` does not validate it for members today and checkout owns the value, so behavior is unchanged.
- Changes to the member rate, promotional codes, any other discount type, and checkout changes (it will send `staff` itself).
- Changing how rounding works for existing member prices.

## Assumptions

1. Staff status is determined by truthiness of `customer.staff`, mirroring `customer.member`. Reason: the request says checkout passes it "the same way" as `member`.
2. The 20% rate lives in a named constant alongside `MEMBER_DISCOUNT_RATE`, and is exported the same way. Reason: matches the existing pattern, and nothing observable depends on it.
3. Rounding uses the same half-up `Math.round(... * 100) / 100` expression as members. Reason: the request says to round exactly as member prices are rounded today.

## Open questions

None.
