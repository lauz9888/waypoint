# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). If `customer && customer.member` is truthy it returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`; otherwise it returns `price` unchanged.
- `tests/pricing.test.js` covers member and non-member/undefined customer (tagged `#12:REQ-001`, `#12:REQ-002`).
- Prior requirements: `.workflow/member-pricing/requirements.md` (REQ-001, REQ-002). That feature's rounding rule was listed out of scope beyond two decimals, so "as member prices are rounded today" means the existing expression above.
- No UI surface: this is a pure calculation library, so accessibility and responsive requirements do not apply. No coverage-measurement changes.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Discounts never stack: a customer who is both staff and a member pays the staff price only (not 28% off, and not the member price).
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80`. A customer with `member: true` and `staff` false or absent still gets the member price (`applyDiscount(100, { member: true })` returns `90`).
- **REQ-003 (critical)** — Staff prices are rounded to the cent exactly as member prices are today: the staff price is `Math.round(price * (1 - rate) * 100) / 100` with the same rounding step and rate 0.2.
  Accepts: for a list price whose discounted value has more than two decimals (e.g. `applyDiscount(10.99, { staff: true })`), the result equals `Math.round(10.99 * (1 - 0.2) * 100) / 100`, i.e. the same computation as the member path with a different rate. Member results are unchanged.
- **REQ-004 (critical)** — Customers who are neither staff nor members, and calls with no customer record, still pay the list price (member-pricing REQ-002 is unaffected).
  Accepts: `applyDiscount(100, { staff: false, member: false })`, `applyDiscount(100, {})` and `applyDiscount(100, undefined)` all return `100`.
- **REQ-005 (standard)** — The staff rate is a named exported constant `STAFF_DISCOUNT_RATE` (0.2) alongside `MEMBER_DISCOUNT_RATE`, and the existing exports and call signature `applyDiscount(price, customer)` are unchanged, so checkout needs no change beyond passing `staff: true`.
  Accepts: `STAFF_DISCOUNT_RATE === 0.2`; `MEMBER_DISCOUNT_RATE === 0.1`; both are exported.

Failure modes considered: a missing/undefined customer is covered by REQ-004. Invalid prices (negative, NaN, non-number) are not validated by `applyDiscount` today, the request doesn't change that, and checkout supplies the price, so behavior for them is unchanged and not specified here. The customer flags are specified as `true` booleans, handled as truthiness like `member`.

## Out of scope

- Validation of `price` or of the customer object shape.
- Changing member discount rate or rounding behavior.
- Promotional codes, any other discount type, and any change to how checkout builds the customer object.

## Assumptions

- Staff status is read as a truthy `customer.staff`, mirroring how `customer.member` is read today, because the request says it is passed "the same way".
- "Exactly as member prices are rounded" is taken to mean reusing the identical expression (round half up via `Math.round` on the product times 100), so float edge cases match the member path.

## Open questions

None.
