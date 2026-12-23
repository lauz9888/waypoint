# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). If `customer && customer.member` is truthy it returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`. Otherwise it returns `price` unchanged.
- `tests/pricing.test.js` covers the member discount and the non-member/no-customer cases (member-pricing REQ-001, REQ-002). The member-pricing requirements are in `.workflow/member-pricing/requirements.md`.
- This is a library, with no UI. `.waypoint/config.json` enables no optional layers.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`. `applyDiscount(100, { staff: true, member: false })` also returns `80`.
- **REQ-002 (critical)** — Discounts never stack. A customer who is both staff and a member gets the staff discount only.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `80`, not `72` and not `90`.
- **REQ-003 (critical)** — Staff prices are rounded to the cent by the same method as member prices today: `Math.round(x * 100) / 100` applied to the discounted price, computed as `price * (1 - rate) * 100`. The result is always a number with at most two decimal places.
  Accepts: with `{ staff: true }`, `applyDiscount(19.99, …)` returns `15.99` (15.992 rounds down), and `applyDiscount(0.03, …)` returns `0.02` (0.024 rounds down). These expected values are computed with the existing member formula using rate 0.2. The rounding is identical to member rounding, so the same rounding helper or expression must be used and the rule must not be redefined.
- **REQ-004 (critical)** — Existing member behavior is unchanged: members who are not staff still get 10% off, rounded as today.
  Accepts: `applyDiscount(100, { member: true })` returns `90`. `applyDiscount(100, { member: true, staff: false })` returns `90`.
- **REQ-005 (critical)** — Customers who are neither staff nor members, and calls with no customer record, pay the list price.
  Accepts: `applyDiscount(100, { staff: false })`, `applyDiscount(100, { staff: false, member: false })`, `applyDiscount(100, {})` and `applyDiscount(100, undefined)` all return `100`.
  Fails: a missing `staff` property or a missing customer record is treated as "not staff" and does not throw.
- **REQ-006 (standard)** — The staff rate is a named, exported constant (`STAFF_DISCOUNT_RATE = 0.2`), alongside `MEMBER_DISCOUNT_RATE`. This is the same pattern as the existing member rate.
  Accepts: `require('../src/pricing').STAFF_DISCOUNT_RATE === 0.2`.
- **REQ-007 (standard)** — The staff flag is read the same way as the member flag, by truthiness of `customer.staff`, so checkout can pass `staff: true` just as it passes `member: true`.
  Accepts: `{ staff: true }` triggers the discount. `{ staff: false }` and `{ staff: undefined }` do not.

Accessibility, responsive and performance requirements: not applicable (no UI surface; a pure calculation function with no new dependencies). Coverage-measurement requirements: not applicable (no test layers or coverage tooling change).

## Out of scope

- Any validation of `price`, such as negative, `NaN` or non-numeric values. Today's `applyDiscount` does not validate it for members either, so staff behaves the same way.
- Verifying that a customer really is staff. Checkout supplies the flag and this library trusts it.
- Promotional codes, a configurable rate, and any further discount tiers.
- Changing member pricing or the existing rounding rule.

## Open questions

None.
