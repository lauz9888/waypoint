# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

`src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). A member (`customer.member` truthy) pays `price * 0.9`, rounded to two decimals; everyone else, including a missing customer, pays the list price. Tests are in `tests/pricing.test.js` (`node:test`). Existing requirements are in `.workflow/member-pricing/requirements.md` (REQ-001, REQ-002; those IDs belong to that feature). The library has no UI, so there are no accessibility or responsive requirements.

## Requirements

Requirements REQ-003 to REQ-005 are firm. REQ-006 (staff plus member) and REQ-007 (the floor) depend on open question 1, so their acceptance criteria are not final.

- **REQ-003 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`; `applyDiscount(100, { staff: true, member: false })` returns `80`.
- **REQ-004 (critical)** — Customers who are neither staff nor members still pay the list price, and members who are not staff still get 10% off (unchanged behavior).
  Accepts: `applyDiscount(100, { staff: false })`, `applyDiscount(100, { member: false, staff: false })` and `applyDiscount(100, undefined)` return `100`; `applyDiscount(100, { member: true })` returns `90`.
- **REQ-005 (standard)** — The staff rate is a named exported constant `STAFF_DISCOUNT_RATE` (0.2), alongside `MEMBER_DISCOUNT_RATE`.
  Accepts: `STAFF_DISCOUNT_RATE === 0.2`.
- **REQ-006 (critical)** — Staff who are also members get both discounts applied one after the other, which is 72% of the list price (0.8 x 0.9). **Conflicts with REQ-007; see open question 1.**
  Accepts: pending the answer to question 1.
- **REQ-007 (critical)** — No customer pays less than 75% of the list price. **Conflicts with REQ-006; see open question 1.**
  Accepts: pending the answer to question 1.

Failure and boundary conditions considered:
- Missing or absent customer (`undefined`, `null`): pays the list price (covered by REQ-004).
- `staff` or `member` missing, `false` or otherwise falsy: treated as not staff or not a member, as `member` is today.
- Price of 0: returns 0. A negative or non-numeric price is ruled out as a caller contract matter (existing behavior does not validate it), so it is not a requirement.
- Rounding: the result is rounded to two decimals as today. Whether rounding applies after each discount or only once at the end is open question 2.

## Out of scope

Validation of price or customer shape; promotional codes; rounding rules beyond two decimals; any change to how checkout builds the customer object.

## Assumptions

- A truthy `staff` value counts as staff, matching how `member` is treated today. Reason: the request says checkout passes `staff: true` "the same way" as `member: true`.
- Staff alone (REQ-003) and member alone are always at or above 75%, so the floor only matters for the combination. Reason: 80% and 90% both exceed 75%.

## Open questions

1. The request contradicts itself for staff who are also members. It says they "pay 72% of the list price", and it also says "no customer may ever pay less than 75%". Which rule wins? (a) The floor wins: staff and members pay 75% (`applyDiscount(100, { staff: true, member: true })` returns `75`). (b) The stacked 72% wins for that combination, and the 75% floor applies only to other cases, of which there are none today. (c) Something else, such as the staff and member discounts being capped or combined differently.
2. For the stacked case, should rounding happen once on the final price, or after each discount? The two can differ by a cent on some prices (for example 0.05 and 33.33). Only needed if the stacked discount is applied without the floor.
